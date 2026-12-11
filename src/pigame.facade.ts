import type {PuzzleEvent, PuzzleListener, RecordItem} from "./types/history.types"
import {validateCoordinates, validateInteger, validateSize} from "./validate"
import {createGrid, every2D, forEach2D, isGridSquare, map2D, some2D} from "./grid"
import type {HintType, SolverResult} from "./types/solver.types"
import type {GamePuzzleBase, GameSnapshotBase, GameSpec, SolverConfig} from "./types/game.types"
import {bits} from "./bits"

export abstract class GameFacade<Spec extends GameSpec> {
	protected _size = 0
	readonly abstract _minSize: number
	readonly abstract _maxSize: number

	protected _cells: Spec['cell'][][] = []

	protected readonly _maxGuesses = 20
	protected _isSolvable: boolean | null = null

	protected _solution: number[][] = []

	protected _rating: number | null = null

	/** The number of steps that are undone: 0 is the present, and the steps before this number can be redone. */
	#historyId = 0
	/** The greatest number of steps that the history keeps. */
	#historyMaxSize = 300
	/** The steps of the player, the latest first. A step is the list of the changes of one move. */
	#historyStack: RecordItem[][] = []

	/** The functions given to `onChange`. */
	#listeners = new Set<PuzzleListener>()

	/**
	 * The cells of the game, by row then by column. It is the array of the game itself, not a copy:
	 * the cells change when the game changes, and the array is a new one when the whole game is replaced.
	 */
	get grid(): Spec['cell'][][] {
		return this._cells
	}

	/** The number of rows (and of columns) of the grid; 0 while the game is empty. */
	get size(): number {
		return this._size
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

		this.emit({type: 'grid', size: this._size})
		return this
	}

	/** generate puzzle -> grid is already reset */
	protected abstract _generatePuzzle(config: Spec['config']): Spec['puzzle']

	generate(size: number, config?: Partial<Spec['config']>): this {
		this._validateSize(size)

		// Silently (!) get a compatible config
		const validated = this.#validatedConfig(config)

		this.#resetGrid(size)
		this.#loadPuzzle(this._generatePuzzle(validated))

		this.emit({type: 'grid', size: this._size})
		return this
	}

	protected abstract _parseText(text: string): Spec['puzzle']

	parse(text: string): this {
		const puzzle = this._parseText(text)
		this.#loadPuzzle(puzzle)

		this.hasUniqueSolution()

		// Emit the event.
		this.emit({type: 'grid', size: this._size})

		return this
	}

	protected abstract _solveGame(
		puzzle: Spec['puzzle'],
		config: Partial<SolverConfig>
	): SolverResult<Spec['technique']>

	hasUniqueSolution(): boolean {
		const result = this._solveGame(
			this.toPuzzle(),
			{maxGuesses: this._maxGuesses}
		)

		if (result.solution === null || !result.unique) {
			this._isSolvable = false
			this._solution = []
			this._rating = null
			return false
		}

		this._isSolvable = true
		this._solution = result.solution
		this._rating = result.difficultyRating

		return true
	}

	#resetGrid(size: number) {
		this._size = this._validateSize(size)
		this._cells = createGrid<Spec['cell']>(
			this._size,
			(row, col) =>
				this.#createCell(row, col)
		)
		this._isSolvable = null
		this._solution = []
		this.#historyId = 0
		this.#historyStack = []
		this._rating = null
	}

	protected abstract _createCell(row: number, col: number): Spec['cell']

	#createCell(row: number, col: number): Spec['cell'] {
		validateCoordinates(this._size, row, col)
		return this._createCell(row, col)
	}


	emit(event: PuzzleEvent) {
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


	protected _loadExtraPuzzle(puzzle: Spec['puzzle']): void {
	}

	#loadPuzzle(puzzle: Spec['puzzle']) {
		this.#validatePuzzle(puzzle)
		this.#resetGrid(puzzle.size)

		forEach2D(this._cells, (cell, row, col) => {
			cell.given = puzzle.givens[row][col]
		})

		this._loadExtraPuzzle(puzzle)
	}

	protected _validateSize(size: number): number {
		return validateSize(size, this._minSize, this._maxSize)
	}

	protected abstract _validatePuzzleValue(value: number, size: number): boolean

	protected _validateExtraPuzzle(puzzle: Spec['puzzle']): void {
		// nothing by default
	}

	#isValidValue(value: number | null, size: number): boolean {
		return value === null || (Number.isInteger(value) && this._validatePuzzleValue(value, size))
	}

	#validatePuzzle(puzzle: Spec['puzzle']): Spec['puzzle'] {
		const size = this._validateSize(puzzle.size)

		if (!isGridSquare(puzzle.givens, size)) throw new Error('Puzzle values must be a square grid')

		forEach2D(puzzle.givens, (value, row, col) => {
			if (!this.#isValidValue(value, puzzle.size)) throw new Error(`(${row};${col}): value is not compatible`)
		})

		this._validateExtraPuzzle(puzzle)
		return puzzle
	}

	isValidPuzzle(puzzle: Spec['puzzle']): boolean {
		try {
			this.#validatePuzzle(puzzle)
			return true
		} catch {
			return false
		}
	}

	protected _validateExtraConfig(config: Partial<Spec['config']>): Partial<Spec['config']> {
		return config
	}

	#validatedConfig(config?: Partial<Spec['config']>): Spec['config'] {
		const cfg = {
			maxGuesses: this._maxGuesses,
			minDifficulty: 0,
			maxAttempts: 10,
			trackDeductions: false
		}

		if (config === undefined || config === null) return {
			...cfg,
			...this._validateExtraConfig({})
		}

		if (config.maxGuesses !== undefined) {
			if (typeof config.maxGuesses === 'number' &&
				config.maxGuesses >= 0 &&
				config.maxGuesses <= this._maxGuesses
			) cfg.maxGuesses = config.maxGuesses
			else throw new Error('config.maxGuesses must be non negative')
		}

		cfg.minDifficulty = validateInteger(config?.minDifficulty ?? 0, 0, 6, 'difficulty')

		cfg.maxAttempts = validateInteger(config?.maxAttempts ?? 10, 1, 20, 'attempts')

		if (config.trackDeductions !== undefined) {
			if (typeof config.trackDeductions === 'boolean') cfg.trackDeductions = config.trackDeductions
			else throw new Error('config.trackDeductions must be a boolean')
		}

		const extraConfig = this._validateExtraConfig(config)

		return {...cfg, ...extraConfig}
	}

	isValidConfig(config: Partial<Spec['config']>): boolean {
		try {
			this.#validatedConfig(config)
			return true
		} catch {
			return false
		}
	}

	protected _extraPuzzle(): Omit<Spec['puzzle'], keyof GamePuzzleBase> {
		return {} as Omit<Spec['puzzle'], keyof GamePuzzleBase>
	}

	protected _extraSnapshot(): Omit<Spec['snapshot'], keyof GameSnapshotBase> {
		return {} as Omit<Spec['snapshot'], keyof GameSnapshotBase>
	}

	protected _validateExtraSnapshot(snapshot: Spec['snapshot']): void {
	}

	protected _loadExtraSnapshot(snapshot: Spec['snapshot']): void {
	}

	toPuzzle(withUserValues = false): Spec['puzzle'] {
		return {
			size: this._size,
			givens: map2D(this._cells, cell => {
				return withUserValues ? this.getCellValue(cell) : cell.given
			}),
			...this._extraPuzzle()
		}
	}

	fromPuzzle(puzzle: Spec['puzzle']): this {
		this.#loadPuzzle(puzzle)
		this.emit({type: 'grid', size: this._size})
		return this
	}

	getCellValue(cell: Spec['cell']): number | null {
		return cell.given !== null ? cell.given : cell.userValue
	}

	getDifficulty(): number | null {
		if (this._isSolvable === null) this.hasUniqueSolution()
		if (!this._isSolvable) return null

		return this._rating
	}

	hasContradiction(cell: Spec['cell']): boolean {
		return Object.values(cell.contradiction).some(Boolean)
	}

	isValidSnapshot(snapshot: Spec['snapshot']): boolean {
		try {
			this.#validateSnapshot(snapshot)
			return true
		} catch {
			return false
		}
	}

	#validateSnapshot(snapshot: Spec['snapshot']): Spec['snapshot'] {
		if (typeof snapshot.id !== 'string') throw new Error("Id must be a string")

		this.#validatePuzzle(snapshot.puzzle)

		if (!isGridSquare(snapshot.userValues, snapshot.puzzle.size)) {
			throw new Error(`User value is not a grid square of ${snapshot.puzzle.size}`)
		}

		if (some2D(snapshot.userValues, (value, row, col) => {
			return snapshot.puzzle.givens[row][col] !== null &&
				snapshot.userValues[row][col] !== null
		})) {
			throw new Error(`UserValues cannot be over a given value.`)
		}

		if (some2D(snapshot.userValues, (value) => {
			return !this.#isValidValue(value, snapshot.puzzle.size)
		})) {
			throw new Error(`UserValues are not compatible`)
		}

		// Each user values must be in range 1 - size and as no given value.
		if (!isGridSquare(snapshot.userCandidates, snapshot.puzzle.size)) throw new Error(`User candidates value is not a grid square of ${snapshot.puzzle.size}`)

		forEach2D(snapshot.userCandidates, (candidates, row, col) => {
			if (candidates === 0) return

			if (snapshot.puzzle.givens[row][col] !== null &&
				snapshot.userCandidates[row][col] !== 0) {
				throw new Error(`UserCandidates cannot be over a given value.`)
			}


			if (this.#isValidMask(snapshot.userCandidates[row][col], snapshot.puzzle.size)) return

			throw new Error(`User candidates value (${row}, ${col}) is incorrect`)
		})

		this._validateExtraSnapshot(snapshot)
		return snapshot
	}

	abstract validateUserValues(): Spec['cell'][]

	protected _validateValue(value: number | null): number | null {
		if (!this.#isValidValue(value, this._size)) throw new RangeError(`Invalid value: ${value}`)
		return value
	}

	fromSnapshot(snapshot: Spec['snapshot']): this {
		this.#validateSnapshot(snapshot)

		this.#loadPuzzle(snapshot.puzzle)
		this._loadExtraSnapshot(snapshot)

		forEach2D(snapshot.userValues, (value, row, col) => {
			this._cells[row][col].userValue = value
			this._cells[row][col].userCandidates = snapshot.userCandidates[row][col]
		})

		this.validateUserValues()

		this.emit({type: 'grid', size: this._size})
		return this
	}

	toSnapshot(id = ""): Spec['snapshot'] {
		return {
			id,
			puzzle: this.toPuzzle(),
			userValues: createGrid(this._size, (row, col) => this._cells[row][col].userValue),
			userCandidates: createGrid(this._size, (row, col) => this._cells[row][col].userCandidates),
			...this._extraSnapshot()
		}
	}


	undo(steps = 1): this {
		validateInteger(steps, 1, this.#historyStack.length - this.#historyId, 'history steps')

		const nextHistoryId = this.#historyId + steps
		const historySteps: RecordItem[] = []

		while (this.#historyId < nextHistoryId) {
			const historyStep = this.#historyStack[this.#historyId]
			historyStep.forEach(item => this.#applyRecord(item, item.prevValue))

			this.#historyId++

			// Reverse prevValue and nextValue for undo
			historySteps.push(...historyStep.map(item => {
				const {row, col, prevValue, kind, nextValue} = item
				return {
					row, col, kind, prevValue: nextValue, nextValue: prevValue
				}
			}))
		}

		this.emit({type: 'user', changes: historySteps, source: 'undo'})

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

			historyStep.forEach(item => this.#applyRecord(item, item.nextValue))

			historySteps.push(...historyStep)
		}

		this.emit({type: 'user', changes: historySteps, source: 'redo'})
		return this
	}

	#applyRecord(item: RecordItem, value: number | null) {
		const cell = this._cells[item.row][item.col]
		if (item.kind === 'value') cell.userValue = value
		else (cell as { userCandidates?: number | null }).userCandidates = value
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

	getSolution(): number[][] | null {
		if (this._isSolvable === null) this.hasUniqueSolution()
		if (!this._isSolvable) return null

		return createGrid(this._size, (row, col) => this._solution[row][col])
	}

	onChange(listener: PuzzleListener): () => void {
		this.#listeners.add(listener)

		return () => this.#listeners.delete(listener)
	}

	protected _changed(item: RecordItem[]) {
		const cleanedRecords = item.filter(r => r.prevValue !== r.nextValue)
		if (cleanedRecords.length === 0) return

		this._record(cleanedRecords)
		this.emit({type: 'user', changes: cleanedRecords, source: 'edit'})
	}

	protected _record(item: RecordItem[]): void {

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

	checkUserValues(): Spec['cell'][] | null {
		if (this._isSolvable === null) this.hasUniqueSolution()

		if (!this._isSolvable) return null

		const arr: Spec['cell'][] = []
		forEach2D(this._cells,
			(cell, row, col) => {
				const userValue = this.getCellValue(cell)
				if (userValue !== null && userValue !== this._solution[row][col]) arr.push(cell)
			})

		return arr
	}

	isSolved(): boolean {
		// The solution must already be computed.
		if (this._isSolvable === null) this.hasUniqueSolution()

		if (!this._isSolvable) return false

		return every2D(this._cells, (value, row, col) => this.getCellValue(value) === this._solution[row][col])
	}

	hint(): HintType<Spec['technique']> | null {
		if (this._isSolvable === null) this.hasUniqueSolution()
		if (!this._isSolvable) return null

		// A wrong value comes first
		const wrong = this.checkUserValues()
		if (wrong !== null && wrong.length > 0) {
			const {row, col} = wrong[0]
			return {row, col, kind: 'wrong', value: this._solution[row][col]}
		}

		// Then the next deduction of the logic, on the grid with the player's values
		const {deductions} = this._solveGame(this.toPuzzle(true), {trackDeductions: true})

		for (const {row, col, value, technique} of deductions) {
			if (this.getCellValue(this._cells[row][col]) === null) {
				return {row, col, kind: technique, value}
			}
		}

		return null
	}

	setGiven(row: number, col: number, value: number | null): this {
		validateCoordinates(this._size, row, col)

		// accept 0 to remove the value
		this._validateValue(value)

		this._cells[row][col].given = value

		// Reset the solution grid
		this._isSolvable = null
		this._solution = []
		this._rating = 0

		return this
	}

	/**
	 * Hides the displayed value of a cell. The solution is forgotten; the history is not changed and no event
	 * is emitted.
	 *
	 * @param row - the row of the cell
	 * @param col - the column of the cell
	 * @returns this game
	 * @throws if the coordinates are not valid
	 */
	clearGiven(row: number, col: number): this {
		return this.setGiven(row, col, null)
	}

	setUserValue(row: number, col: number, value: number | null): this {
		validateCoordinates(this._size, row, col)

		this._validateValue(value)

		if (this._cells[row][col].given !== null) throw new Error('Cannot update a given cell value')

		const prevValue = this._cells[row][col].userValue

		this._cells[row][col].userValue = value
		this._changed([{
			row, col,
			prevValue,
			nextValue: value,
			kind: 'value'
		}])

		return this
	}

	protected _toShare(): string {
		const output: string[] = []
		for (let row = 0; row < this._size; row++) {
			const line: string[] = []
			for (let col = 0; col < this._size; col++) {
				const cell = this._cells[row][col]
				line.push(cell.given === null ? '_' : String(cell.given))
			}

			output.push(line.join(''))
		}

		return output.join('\n')
	}

	share(): string {
		return this._toShare()
	}

	/**
	 * Clears the value entered by the player (same as `setUserValue` with `null`).
	 *
	 * @param row - the row of the cell
	 * @param col - the column of the cell
	 * @returns this game
	 * @throws if the coordinates are not valid, or if the cell is a given of the puzzle
	 */
	clearUserValue(row: number, col: number): this {
		this.setUserValue(row, col, null)

		return this
	}

	/**
	 * Tells if the value of a cell is displayed.
	 *
	 * @param row - the row of the cell
	 * @param col - the column of the cell
	 * @returns true if the cell has a displayed value
	 * @throws if the coordinates are not valid
	 */
	isGiven(row: number, col: number): boolean {
		validateCoordinates(this._size, row, col)
		return this._cells[row][col].given !== null
	}


	/**
	 * Gets the cells of a row, from left to right.
	 *
	 * @param row - the row
	 * @returns a copy of the row (the cells are the ones of the game)
	 * @throws if the row is not valid
	 */
	getRow(row: number): Spec['cell'][] {
		validateInteger(row, 0, this._size - 1, 'row')
		return [...this._cells[row]]
	}

	/**
	 * Gets the cells of a column, from top to bottom.
	 *
	 * @param col - the column
	 * @returns the cells of the column (they are the ones of the game)
	 * @throws if the column is not valid
	 */
	getColumn(col: number): Spec['cell'][] {
		validateInteger(col, 0, this._size - 1, 'col')
		return this._cells.map(line => line[col])
	}

	/**
	 * Adds a value to the notes of a cell, or removes it when it is already noted.
	 * The move is kept in the history and the listeners are told.
	 *
	 * @param row - the row of the cell
	 * @param col - the column of the cell
	 * @param value - the value to note, from 1 to the size of the grid
	 * @returns this game
	 * @throws if the coordinates or the value are not valid, or if the cell is a given of the puzzle
	 */
	toggleUserCandidate(row: number, col: number, value: number) {
		validateCoordinates(this._size, row, col)
		this._validateValue(value)

		if (this._cells[row][col].given !== null) throw new Error('Cannot update a given cell value')

		const prevValue = this._cells[row][col].userCandidates
		const nextValue = bits.has(prevValue, value)
			? bits.remove(prevValue, value)
			: bits.add(prevValue, value)

		this._cells[row][col].userCandidates = nextValue
		this._changed([{row, col, prevValue, nextValue, kind: 'candidate'}])


		return this
	}

	setUserCandidates(row: number, col: number, values: number[]): this {
		validateCoordinates(this._size, row, col)
		values.forEach(value => this._validateValue(value))

		if (this._cells[row][col].given !== null) throw new Error('Cannot update a given cell value')

		const prevValue = this._cells[row][col].userCandidates
		const nextValue = bits.fromValues(values)

		this._cells[row][col].userCandidates = nextValue
		this._changed([{row, col, prevValue, nextValue, kind: 'candidate'}])

		return this
	}

	#isValidMask(mask: number, size: number): boolean {
		return bits.validMask(mask, (value) => this._validatePuzzleValue(value, size))
	}

	/**
	 * Removes the notes of every cell. It is one move of the history, and one event; nothing happens when there
	 * is no note.
	 *
	 * @returns this game
	 */
	clearAllUserCandidates(): this {
		const historyStep: RecordItem[] = []
		forEach2D(this._cells, (cell, row, col) => {
			if (cell.userCandidates !== 0) {
				historyStep.push({
					row, col,
					prevValue: cell.userCandidates,
					nextValue: 0,
					kind: 'candidate'
				})
			}

			cell.userCandidates = 0
		})

		this._changed(historyStep)
		return this
	}

	/**
	 * Removes the notes of one cell. The value of the player is not touched. It is one move of the history, and
	 * one event; nothing happens when the cell has no note (a cell of the puzzle never has any).
	 *
	 * @param row - the row of the cell
	 * @param col - the column of the cell
	 * @returns this game
	 * @throws RangeError if the coordinates are not valid
	 */
	clearUserCandidates(row: number, col: number): this {
		validateCoordinates(this._size, row, col)
		if (this._cells[row][col].userCandidates === 0) return this

		return this.setUserCandidates(row, col, [])
	}

	/**
	 * Gets the notes of a cell.
	 *
	 * @param row - the row of the cell
	 * @param col - the column of the cell
	 * @returns the noted values, in increasing order
	 * @throws if the coordinates are not valid
	 */
	getUserCandidates(row: number, col: number): number[] {
		validateCoordinates(this._size, row, col)

		return bits.values(this._cells[row][col].userCandidates)
	}


}