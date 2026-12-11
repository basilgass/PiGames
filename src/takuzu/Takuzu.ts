import type {TakuzuCell, TakuzuConfig, TakuzuDeductionTechnique, TakuzuPuzzle, TakuzuSnapshot} from "./Takuzu.types"
import {createGrid, every2D, forEach2D, getNeighbours, isGridSquare, map2D, some2D} from "../grid"
import {validateCoordinates, validateInteger, validateSize} from "../validate"
import {generatorTakuzuPuzzle} from "./Takuzu.generator"
import {solveTakuzu} from "./Takuzu.solver"
import type {PuzzleEvent, PuzzleListener, RecordItem} from "../types/history.types"
import type {HintType} from "../futoshiki/futoshiki.types"

export class Takuzu {
	/** The number of rows (and of columns) of the grid; 0 while the game is empty. */
	#size = 0
	/** The smallest size of a grid. */
	readonly #minSize = 4
	/** The greatest size of a grid. */
	readonly #maxSize = 20
	#cells: TakuzuCell[][] = []

	#maxAllowedGuesses = 20
	/** True when the puzzle has exactly one solution, `null` while it is not known. */
	#isSolvable: boolean | null = null
	/** The unique solution of the puzzle; empty when it is not known, or when there is no unique solution. */
	#solution: number[][] = []

	#rating: number | null = null

	/** The number of steps that are undone: 0 is the present, and the steps before this number can be redone. */
	#historyId = 0
	/** The greatest number of steps that the history keeps. */
	#historyMaxSize = 300
	/** The steps of the player, the latest first. A step is the list of the changes of one move. */
	#historyStack: RecordItem[][] = []

	/** The functions given to `onChange`. */
	#listeners = new Set<PuzzleListener>()

	/** Creates an empty game, without any grid. */
	constructor() {
		return this
	}

	get grid(): TakuzuCell[][] {
		return this.#cells
	}

	/** The number of rows (and of columns) of the grid; 0 while the game is empty. */
	get size(): number {
		return this.#size
	}

	/**
	 * Replaces the game by an empty grid: no value, no sign. The history is emptied.
	 * Tells the listeners with a `grid` event.
	 *
	 * @param size - the size of the grid, from 3 to 9
	 * @returns this game
	 * @throws RangeError if the size is not valid; the game is not changed
	 */
	emptyGrid(size: number): this {
		this.#resetGrid(size)

		this.#emit({type: 'grid', size: this.#size})
		return this
	}

	/**
	 * Prepares an empty grid, without telling the listeners: the public methods that replace the game
	 * use it, and tell the listeners themselves once the game is complete.
	 * The cache of the solution and the history are emptied.
	 *
	 * @param size - the size of the grid
	 * @throws RangeError if the size is not valid; the game is not changed
	 */
	#validateSize(size: number): number {
		validateSize(size, this.#minSize, this.#maxSize)

		if (size % 2 !== 0) throw new RangeError('Puzzle size must be even')

		return size
	}

	#resetGrid(size: number) {
		this.#size = this.#validateSize(size)

		this.#cells = createGrid<TakuzuCell>(
			this.#size,
			(row, col) =>
				this.#createCell(row, col)
		)
		this.#isSolvable = null
		this.#solution = []
		this.#historyId = 0
		this.#historyStack = []
	}

	/**
	 * Creates a cell, without sign and without contradiction.
	 *
	 * @param row - the row of the cell
	 * @param col - the column of the cell
	 * @param given - the displayed value
	 * @returns the new cell
	 * @throws if the coordinates are not valid
	 */
	#createCell(row: number, col: number, given = null): TakuzuCell {
		validateCoordinates(this.#size, row, col)
		return {
			row, col, given,
			userValue: null,
			userCandidates: null,
			contradiction: {
				value: false,
			}
		}
	}

	/**
	 * Gives an event to every listener. Nothing is done without listener. The changes of a `user` event are
	 * merged (see `#mergeChanges`) and frozen, once for all the listeners, and an event without any net change
	 * is not sent. A listener that throws is reported and does not stop the others.
	 *
	 * @param event - the event
	 */
	#emit(event: PuzzleEvent) {
		// Early escape :
		// - no listeners
		// - a user event whose changes cancel out is not emitted
		if (this.#listeners.size === 0) return
		if (event.type === 'user') {
			const changes = this.#mergeChanges(event.changes)
			if (changes.length === 0) return

			changes.forEach(item => Object.freeze(item))
			Object.freeze(changes)
			event.changes = changes
		}

		[...this.#listeners].forEach(callback => {
			try {
				callback({...event})
			} catch (e) {
				console.error(e)
			}
		})
	}

	/**
	 * Gives the net effect of changes that are listed in the order they were made: one entry per cell and
	 * per kind, from the first value to the last one. The cells that end with their first value are dropped.
	 * The entries are new objects: the ones of the history are not touched.
	 *
	 * @param items - the changes, in the order they were made
	 * @returns the net changes
	 */
	#mergeChanges(items: readonly RecordItem[]): readonly RecordItem[] {
		const changes = new Map<string, RecordItem>()

		for (const item of items) {
			const {row, col, kind} = item
			const key = `${row}-${col}:${kind}`

			const value = changes.get(key)
			if (value) {
				value.nextValue = item.nextValue
			} else {
				changes.set(key, {...item})
			}
		}

		return [...changes.values()].filter(value => value.nextValue !== value.prevValue)
	}

	/**
	 * Replaces the game by a new puzzle with exactly one solution. The history is emptied.
	 * Tells the listeners with a `grid` event, once the puzzle is complete.
	 *
	 * The generation is synchronous. With the default options, a 9x9 grid can take a few seconds: a low
	 * `maxGuesses` (2 for instance) makes it much faster, and the puzzle still has exactly one solution.
	 * `guesses: false` gives a puzzle that the logic alone solves. `minDifficulty` asks for a lowest level (0 to
	 * 6): the generation makes new puzzles until one reaches it, up to a limit of attempts, and keeps the best
	 * one otherwise, so the time is multiplied by the number of attempts. See `FutoshikiConfig`.
	 *
	 * @param size - the size of the grid, from 3 to 9
	 * @param config - the options given to the solver and to the generator (see `FutoshikiConfig`)
	 * @returns this game
	 * @throws RangeError if the size, `minDifficulty` or `maxAttempts` is not valid; the game is not changed
	 */
	generate(size: number, config?: Partial<TakuzuConfig>): this {

		const validated = this.#validatedConfig(config)

		this.#resetGrid(size)
		this.#loadPuzzle(generatorTakuzuPuzzle(this, validated))

		this.#emit({type: 'grid', size: this.#size})
		return this
	}

	#validatedConfig(config?: Partial<TakuzuConfig>): TakuzuConfig {
		const cfg: TakuzuConfig = {
			guesses: true,
			bigHoles: true,
			maxGuesses: 20, // locked with Takuzu.#maxAllowedGuesses = 20
			minDifficulty: 0,
			maxAttempts: 10,
			trackDeductions: false
		}

		if (config === undefined || config === null) return cfg

		if (config.guesses !== undefined) {
			if (typeof config.guesses === 'boolean') cfg.guesses = config.guesses
			else throw new Error('config.guesses must be a boolean')
		}

		if (config.maxGuesses !== undefined) {
			if (typeof config.maxGuesses === 'number' && config.maxGuesses >= 0) cfg.maxGuesses = config.maxGuesses
			else throw new Error('config._maxGuesses must be non negative')
		}

		cfg.minDifficulty = validateInteger(config?.minDifficulty ?? 0, 0, 6, 'difficulty')

		cfg.maxAttempts = validateInteger(config?.maxAttempts ?? 10, 1, 20, 'attempts')

		if (config.trackDeductions !== undefined) {
			if (typeof config.trackDeductions === 'boolean') cfg.trackDeductions = config.trackDeductions
			else throw new Error('config.trackDeductions must be a boolean')
		}

		return cfg
	}

	toPuzzle(withUserValues = false): TakuzuPuzzle {
		return {
			size: this.#size,
			givens: map2D(this.#cells, cell => {
				return withUserValues ? this.getCellValue(cell) : cell.given
			})
		}
	}

	fromPuzzle(puzzle: TakuzuPuzzle): this {
		this.#loadPuzzle(puzzle)
		this.#emit({type: 'grid', size: this.#size})
		return this
	}

	#loadPuzzle(puzzle: TakuzuPuzzle) {
		const validated = this.#validatePuzzle(puzzle)
		if (validated !== true) throw new Error(`The puzzle data is not correct: ${validated}`)

		this.#resetGrid(puzzle.size)

		forEach2D(this.#cells, (cell, row, col) => {
			cell.given = puzzle.givens[row][col]
		})
	}

	#validatePuzzle(puzzle: TakuzuPuzzle): true | string {
		try {
			const size = this.#validateSize(puzzle.size)

			if (!isGridSquare(puzzle.givens, size)) throw new Error('Puzzle values must be a square grid')

			forEach2D(puzzle.givens, (value) => {
				if (value !== null && value !== 0 && value !== 1) throw new Error('A value is either null, 0 or 1.')
			})
		} catch (e) {
			return e instanceof Error ? e.message : String(e)
		}

		return true
	}

	getCellValue(cell: TakuzuCell): number | null {
		return cell.given !== null ? cell.given : cell.userValue
	}

	parse(text: string): this {
		const lines = text.split(/\r?\n/)

		const lineCount = lines.length

		if (lineCount % 2 === 1) throw new Error("There must be an even number of lines.")

		lines.forEach((line, i) => {
			if (line.length > lineCount) throw new Error(`Line ${i + 1} must have at most ${lineCount} characters.`)
		})

		const grid = lines.map(line => line.padEnd(lineCount).split(''))
		const size = grid.length

		const validatedGrid = map2D(grid, (value, row, col) => {
			if (value === '0' || value === 'o' || value === 'O') return 0
			if (value === '1' || value === 'x' || value === 'X') return 1
			if (value === '_' || value === ' ') return null

			throw new Error(`( ${row} ; ${col} ) : A value is either 0 or 1 or 'x' or 'o' or 'O' or ' ' or '_'`)
		})

		this.#resetGrid(size)
		forEach2D(validatedGrid, (value, row, col) => {
			this.#cells[row][col].given = value
		})

		this.hasUniqueSolution()

		// Emit the event.
		this.#emit({type: 'grid', size: this.#size})

		return this
	}

	hasUniqueSolution(): boolean {
		const result = solveTakuzu(this.toPuzzle(), {maxGuesses: this.#maxAllowedGuesses})

		if (result.solution === null || !result.unique) {
			this.#isSolvable = false
			this.#solution = []
			this.#rating = null
			return false
		}

		this.#isSolvable = true
		this.#solution = result.solution
		this.#rating = result.difficultyRating

		return true
	}

	onChange(listener: PuzzleListener): () => void {
		this.#listeners.add(listener)

		return () => this.#listeners.delete(listener)
	}

	setGiven(row: number, col: number, value: number | null): this {
		validateCoordinates(this.#size, row, col)

		// accept 0 to remove the value
		this.#validateValue(value)

		this.#cells[row][col].given = value

		// Reset the solution grid
		this.#isSolvable = null
		this.#solution = []

		return this
	}

	setUserValue(row: number, col: number, value: number | null): this {
		validateCoordinates(this.#size, row, col)
		this.#validateValue(value)

		if (this.#cells[row][col].given !== null) throw new Error('Cannot update a given cell value')

		const prevValue = this.#cells[row][col].userValue

		this.#cells[row][col].userValue = value
		this.#changed([{
			row, col,
			prevValue,
			nextValue: value,
			kind: 'value'
		}])

		return this
	}

	setUserCandidate(row: number, col: number, value: number | null): this {
		validateCoordinates(this.#size, row, col)
		this.#validateValue(value)

		if (this.#cells[row][col].given !== null) throw new Error('Cannot update a given cell value')

		const prevValue = this.#cells[row][col].userCandidates

		this.#cells[row][col].userCandidates = value
		this.#changed([{
			row, col,
			prevValue,
			nextValue: value,
			kind: 'candidate'
		}])

		return this
	}

	#validateValue(value: number | null): number | null {
		if (value !== null && value !== 0 && value !== 1) throw new Error('A value must be null, 0 or 1')

		return value
	}

	#changed(item: RecordItem[]) {
		const cleanedRecords = item.filter(r => r.prevValue !== r.nextValue)
		if (cleanedRecords.length === 0) return

		this.#record(cleanedRecords)
		this.#emit({type: 'user', changes: cleanedRecords, source: 'edit'})
	}

	#record(item: RecordItem[]): void {

		// Keep the older steps: the steps that were cancelled are dropped.
		if (this.#historyId > 0
		) {
			this.#historyStack = this.#historyStack.splice(this.#historyId)
		}
		this.#historyId = 0

		this.#historyStack.unshift(item)

		// History limit size
		if (this.#historyStack.length > this.#historyMaxSize) {
			this.#historyStack = this.#historyStack.slice(0, this.#historyMaxSize)
		}
	}

	validateSnapshot(snapshot: TakuzuSnapshot): true | string {
		try {
			if (typeof snapshot.id !== 'string') throw new Error("Id must be a string")

			const validated = this.#validatePuzzle(snapshot.puzzle)
			if (validated !== true) return validated

			const size = snapshot.puzzle.size
			if (!isGridSquare(snapshot.userValues, size)) return `User value is not a grid square of ${size}`

			if (some2D(snapshot.userValues, (value, row, col) => {
				return snapshot.puzzle.givens[row][col] !== null &&
					snapshot.userValues[row][col] !== null
			})) {
				throw new Error(`UserValues cannot be over a given value.`)
			}

			if (some2D(snapshot.userValues, (value) => {
				return value !== null && value !== 0 && value !== 1
			})) {
				throw new Error(`UserValues must be 0, 1  or null`)
			}

		} catch (e) {
			return e instanceof Error ? e.message : String(e)
		}
		return true
	}

	validateUserValues(): TakuzuCell[] {
		// Rules to check
		// count of 0 or 1 < this.#size/2
		// not three same neighbour
		// not two lines the same (takuzue.solver.ts, #toResolved()
		forEach2D(this.#cells, cell => cell.contradiction.value = false)

		// Check for neigbours
		forEach2D(this.#cells, (cell, row, col) => {
			const ref = this.getCellValue(cell)
			if (ref === null) return

			const rights = getNeighbours(this.#cells, row, col, 'right')
			if (rights.length >= 2) {
				const right1 = this.getCellValue(rights[0])
				const right2 = this.getCellValue(rights[1])

				if (right1 !== null && right2 !== null && ref === right1 && ref === right2) {
					this.#cells[row][col].contradiction.value = true
					rights[0].contradiction.value = true
					rights[1].contradiction.value = true
				}
			}

			const bottoms = getNeighbours(this.#cells, row, col, 'bottom')
			if (bottoms.length >= 2) {
				const bottom1 = this.getCellValue(bottoms[0])
				const bottom2 = this.getCellValue(bottoms[1])

				if (bottom1 !== null && bottom2 !== null && ref === bottom1 && ref === bottom2) {
					this.#cells[row][col].contradiction.value = true
					bottoms[0].contradiction.value = true
					bottoms[1].contradiction.value = true
				}
			}
		})

		// check the counting
		for (let i = 0; i < this.#size; i++) {

			// Check the rows
			const rows0 = this.#cells[i].filter(cell => this.getCellValue(cell) === 0)
			if (rows0.length > this.#size / 2) {
				rows0.forEach(cell => cell.contradiction.value = true)
			}

			const rows1 = this.#cells[i].filter(cell => this.getCellValue(cell) === 1)
			if (rows1.length > this.#size / 2) {
				rows1.forEach(cell => cell.contradiction.value = true)
			}

			// check the cols
			const cols0 = this.#cells.map(line => line[i]).filter(cell => this.getCellValue(cell) === 0)
			if (cols0.length > this.#size / 2) {
				cols0.forEach(cell => cell.contradiction.value = true)
			}

			const cols1 = this.#cells.map(line => line[i]).filter(cell => this.getCellValue(cell) === 1)
			if (cols1.length > this.#size / 2) {
				cols1.forEach(cell => cell.contradiction.value = true)
			}

		}

		// COPY PASTE FROM takuzu.solver.ts
		// Two rows must not be the same.
		const rowString = (row: number) => {
			return this.#cells[row].map(cell => this.getCellValue(cell)).join('')
		}
		const colString = (col: number) => {
			return this.#cells.map(line => this.getCellValue(line[col])).join('')
		}
		for (let row = 0; row < this.#size; row++) {
			for (let nextRow = row + 1; nextRow < this.#size; nextRow++) {
				const row1 = rowString(row)
				const row2 = rowString(nextRow)
				if (row1.length === this.#size && row1 === row2) {
					// The two rows has contradictions -> mark them all.
					this.#cells[row].forEach(cell => cell.contradiction.value = true)
					this.#cells[nextRow].forEach(cell => cell.contradiction.value = true)
				}
			}
		}

		// Two cols must not be the same.
		for (let col = 0; col < this.#size; col++) {
			for (let nextCol = col + 1; nextCol < this.#size; nextCol++) {
				const col1 = colString(col)
				const col2 = colString(nextCol)
				if (col1.length === this.#size && col1 === col2) {
					// The two cols has contradictions -> mark them all.
					this.#cells.forEach(line => {
						line[col].contradiction.value = true
						line[nextCol].contradiction.value = true
					})
				}
			}
		}

		// Collect the cells.
		const cells: TakuzuCell[] = []
		forEach2D(this.#cells, (cell) => {
			if (this.hasContradiction(cell)) {
				cells.push(cell)
			}
		})

		return cells
	}

	hasContradiction(cell: TakuzuCell): boolean {
		return cell.contradiction.value
	}

	fromSnapshot(snapshot: TakuzuSnapshot): this {
		const validated = this.validateSnapshot(snapshot)
		if (validated !== true) throw new Error(validated)

		this.#loadPuzzle(snapshot.puzzle)

		forEach2D(snapshot.userValues, (value, row, col) => {
			this.#cells[row][col].userValue = value
		})

		this.validateUserValues()

		this.#emit({type: 'grid', size: this.#size})
		return this
	}

	toSnapshot(id = ""): TakuzuSnapshot {
		return {
			id,
			puzzle: this.toPuzzle(),
			userValues: createGrid(this.#size, (row, col) => this.#cells[row][col].userValue),
		}
	}

	checkUserValues(): TakuzuCell[] | null {
		if (this.#isSolvable === null) this.hasUniqueSolution()

		if (!this.#isSolvable) return null

		const arr: TakuzuCell[] = []
		forEach2D(this.#cells,
			(cell, row, col) => {
				const userValue = this.getCellValue(cell)
				if (userValue !== null && userValue !== this.#solution[row][col]) arr.push(cell)
			})

		return arr
	}

	getDifficulty(): number | null {
		if (this.#isSolvable === null) this.hasUniqueSolution()
		if (!this.#isSolvable) return null

		return this.#rating
	}


	undo(steps = 1): this {
		validateInteger(steps, 1, this.#historyStack.length - this.#historyId, 'history steps')

		const nextHistoryId = this.#historyId + steps
		const historySteps: RecordItem[] = []

		while (this.#historyId < nextHistoryId) {
			const historyStep = this.#historyStack[this.#historyId]
			historyStep.forEach(item => {
				const {row, col, kind} = item
				const prevValue = item.prevValue

				if (kind === 'value') {
					this.#cells[row][col].userValue = prevValue
				} else if (kind === 'candidate') {
					this.#cells[row][col].userCandidates = prevValue
				}
			})

			this.#historyId++

			// Reverse prevValue and nextValue for undo
			historySteps.push(...historyStep.map(item => {
				const {row, col, prevValue, kind, nextValue} = item
				return {
					row, col, kind, prevValue: nextValue, nextValue: prevValue
				}
			}))
		}

		this.#emit({type: 'user', changes: historySteps, source: 'undo'})

		return this
	}

	/**
	 * Does again the moves that `undo` has cancelled. Tells the listeners once (`user` event, source `redo`),
	 * with the net change. The contradictions are not computed again.
	 *
	 * @param steps - the number of moves to do again; from 1 to what `canRedo` allows
	 * @returns this game
	 * @throws RangeError if there is nothing to do again, or not so many moves
	 */
	redo(steps = 1): this {
		validateInteger(steps, 1, this.#historyId, 'history steps')

		const prevHistoryId = this.#historyId - steps
		const historySteps: RecordItem[] = []

		while (this.#historyId > prevHistoryId) {
			this.#historyId--

			const historyStep = this.#historyStack[this.#historyId]

			historyStep.forEach(item => {
				const {row, col, kind} = item
				const nextValue = item.nextValue === null ? 0 : item.nextValue

				if (kind === 'value') {
					this.#cells[row][col].userValue = nextValue
				} else if (kind === 'candidate') {
					this.#cells[row][col].userCandidates = nextValue
				}

			})

			historySteps.push(...historyStep)
		}

		this.#emit({type: 'user', changes: historySteps, source: 'redo'})
		return this
	}

	/**
	 * Tells if there is a move to cancel.
	 *
	 * @returns true if `undo` can be called
	 */
	canUndo(): boolean {
		return this.#historyId < this.#historyStack.length
	}

	/**
	 * Tells if there is a cancelled move to do again.
	 *
	 * @returns true if `redo` can be called
	 */
	canRedo(): boolean {
		return this.#historyId > 0
	}

	isSolved(): boolean {
		// The solution must already be computed.
		if (this.#isSolvable === null) this.hasUniqueSolution()

		if (!this.#isSolvable) return false

		return every2D(this.#cells, (value, row, col) => this.getCellValue(value) === this.#solution[row][col])
	}

	getSolution(): number[][] | null {
		if (this.#isSolvable === null) this.hasUniqueSolution()
		if (!this.#isSolvable) return null

		return createGrid(this.#size, (row, col) => this.#solution[row][col])
	}

	hint(): HintType<TakuzuDeductionTechnique> | null {
		if (this.#isSolvable === null) this.hasUniqueSolution()
		if (!this.#isSolvable) return null

		// Find a wrong cell
		const cells = this.checkUserValues()
		if (cells !== null && cells.length > 0) {
			const {row, col} = cells[0]
			return {
				row,
				col,
				kind: 'wrong',
				value: this.#solution[row][col]
			}
		}

		// Next deductions
		const deductions = solveTakuzu(this.toPuzzle(true), {trackDeductions: true}).deductions

		for (const {row, col, value, technique: kind} of deductions) {
			if (this.getCellValue(this.#cells[row][col]) === null) {
				return {
					row, col, kind, value
				}
			}
		}

		return null
	}

	clearAllUserCandidates(): this {
		const historyStep: RecordItem[] = []
		forEach2D(this.#cells, (cell, row, col) => {
			if (cell.userCandidates !== null) {
				historyStep.push({
					row, col,
					prevValue: cell.userCandidates,
					nextValue: null,
					kind: 'candidate'
				})
			}

			cell.userCandidates = null
		})

		this.#changed(historyStep)
		return this
	}
}