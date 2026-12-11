import type {TakuzuConfig, TakuzuDeductionTechnique, TakuzuPuzzle} from "./Takuzu.types"
import {createGrid, forEach2D, getAdjacentCells, getNeighbours, type GridCellAdjacent} from "../grid"
import type {CellDirection, RowCol, RowColValue} from "../types/game.types"
import {UnsolvableError} from "../pigame.errors"
import type {SolverDeduction, SolverResult} from "../types/solver.types"


/**
 * Takuzu solver, with logic and backtracking.
 *
 * The search is complete unless the options say otherwise: the answer says whether the puzzle has exactly one
 * solution, and `unique` is never true when the search stopped early (`maxGuesses` is 0, or reached).
 *
 * @param puzzle - the puzzle to solve; it is never modified
 * @param config - the options of the search (see `TakuzuConfig`): `bigHoles`, `maxGuesses`, `trackDeductions`
 * @returns the answer of the solver: a solution, its uniqueness, where the puzzle is ambiguous, and the number
 * of guesses that the search needed (the level is 0 without guess, then the number of guesses up to 5)
 */
export function solveTakuzu(puzzle: TakuzuPuzzle, config?: Partial<TakuzuConfig>): SolverResult<TakuzuDeductionTechnique> {
	return new TakuzuSearch(puzzle, config).run()
}

/** The state of a grid after the logic has been applied as far as it goes. */
interface GridValidation {
	/**
	 * - `resolved`: every cell has a value and every rule is respected
	 * - `ambiguous`: stuck, a guess is needed
	 * - `contradiction`: the grid cannot be solved
	 * - `unresolved`: stuck, and guesses are disabled
	 */
	result: 'resolved' | 'ambiguous' | 'contradiction' | 'unresolved',
	/** The ambiguous cells (`ambiguous`), or the cell of the contradiction (`contradiction`). */
	cause: RowColValue[]
}


/**
 * One search of the solutions of a Takuzu puzzle.
 *
 * The logic fills what the rules force (`single`, `remaining`, `hole`), as long as something changes. When stuck,
 * a cell is guessed (first with 0, then with 1) and the grid before the guess is kept on a stack to be tried again
 * (backtracking). The search stops at the second solution, or when `maxGuesses` is reached.
 *
 * With the option `trackDeductions`, the cells found by the logic are recorded, until the first guess.
 */
class TakuzuSearch {
	/** The number of rows (and of columns). */
	#size: number
	/** The displayed values of the puzzle (null when hidden). */
	#grid: (number | null)[][]

	/** value to test */
	#candidates: (number | null)[][]

	/** The grids to try after a guess: the grid before the guess, with the cell and its remaining values. */
	#gridStack: { row: number, col: number, grid: (number | null)[][] }[] = []

	/** The counters of the current grid, and of the search. */
	#counter: {
		/** The number of cells that have a single value in the current grid. */
		'singles': number,
		/** The number of guesses of the search. */
		'guesses': number,

		row0Count: number[],
		row1Count: number[],
		col0Count: number[],
		col1Count: number[]
	}

	/** The cells found by the logic before the first guess (only with the option `trackDeductions`). */
	#deductions: SolverDeduction<TakuzuDeductionTechnique>[] = []
	/** The technique that is running: it is the one recorded when a cell gets a single value. */
	#deductionTechnique: TakuzuDeductionTechnique = 'single'

	/** The options of the search, with their default values. */
	#config: TakuzuConfig

	/**
	 * @param puzzle - the puzzle to solve
	 * @param config - the options of the search; the missing ones take their default value
	 */
	constructor(puzzle: TakuzuPuzzle, config?: Partial<TakuzuConfig>) {
		this.#size = puzzle.size
		this.#grid = puzzle.givens.map(row => [...row])
		this.#candidates = []

		this.#counter = {
			singles: 0,
			guesses: 0,
			row0Count: new Array<number>(this.#size).fill(0),
			row1Count: new Array<number>(this.#size).fill(0),
			col0Count: new Array<number>(this.#size).fill(0),
			col1Count: new Array<number>(this.#size).fill(0),
		}

		this.#config = Object.assign(
			{}, {
				bigHoles: true,
				maxGuesses: Infinity,
				trackDeductions: false
			}, config
		)

	}

	/**
	 * Runs the search.
	 *
	 * @returns the answer of the solver
	 */
	run(): SolverResult<TakuzuDeductionTechnique> {
		this.#counter = {
			singles: 0,
			guesses: 0,
			row0Count: new Array<number>(this.#size).fill(0),
			row1Count: new Array<number>(this.#size).fill(0),
			col0Count: new Array<number>(this.#size).fill(0),
			col1Count: new Array<number>(this.#size).fill(0),
		}

		// Grid initialisation
		this.#initGrid(this.#grid)

		let solution: number[][] | undefined = undefined
		let solutionCount = 0
		let firstAmbiguousCells: RowColValue[] = []
		let aborted = false

		this.#deductions = []

		do {
			// On init, the gridStack is empty
			// Afterward, pop a new guessing grid, reducing the grid stack.
			if (this.#gridStack.length > 0) this.#popGrid()

			const validated = this.#validateGrid()

			if (validated.result === 'resolved') {
				solutionCount++

				if (solution === undefined) {
					solution = createGrid(
						this.#size,
						(row, col) => this.#candidates[row][col]!
					)
				}
			} else if (validated.result === 'ambiguous') {
				// store the ambiguousCells (this is the very first time there are ambiguous cells)
				if (firstAmbiguousCells.length === 0) {
					firstAmbiguousCells = validated.cause
				}

				if (this.#counter.guesses >= this.#config.maxGuesses) {
					aborted = true
					break
				}

				// apply guess
				this.#guessGrid()
			} else {
				// This solution is not working.
				if (this.#gridStack.length === 0 && solutionCount === 0) {
					return {
						unique: false,
						unresolved: true,
						solution: null,
						deductions: this.#deductions,
						ambiguousCells: validated.cause,
						guesses: this.#counter.guesses,
						difficultyRating: null
					}
				}
			}


		} while (this.#gridStack.length > 0 && solutionCount < 2)


		if (aborted) {
			return {
				unique: false,
				unresolved: true,
				solution: null,
				deductions: this.#deductions,
				ambiguousCells: [],
				guesses: this.#counter.guesses,
				difficultyRating: null
			}
		}

		if (solutionCount === 1) {
			return {
				unique: true,
				unresolved: false,
				solution: solution!,
				deductions: this.#deductions,
				ambiguousCells: [],
				guesses: this.#counter.guesses,
				difficultyRating: this.#counter.guesses >= 1
					? Math.min(this.#counter.guesses, 5)
					: 0
			}
		} else if (solutionCount >= 2) {
			return {
				unique: false,
				unresolved: false,
				solution: solution!,
				deductions: this.#deductions,
				ambiguousCells: firstAmbiguousCells,
				guesses: this.#counter.guesses,
				difficultyRating: null
			}
		}

		return {
			unique: false,
			unresolved: true,
			solution: null,
			deductions: this.#deductions,
			ambiguousCells: firstAmbiguousCells,
			guesses: this.#counter.guesses,
			difficultyRating: null
		}
	}

	/**
	 * Starts again from a grid: the candidates are the values of the grid, and the counters of 0 and of 1 of every
	 * row and column are counted again.
	 *
	 * @param grid - the grid, with `null` for an empty cell
	 */
	#initGrid(grid: (number | null)[][]) {
		this.#counter.singles = 0
		this.#counter.row0Count = new Array<number>(this.#size).fill(0)
		this.#counter.row1Count = new Array<number>(this.#size).fill(0)
		this.#counter.col0Count = new Array<number>(this.#size).fill(0)
		this.#counter.col1Count = new Array<number>(this.#size).fill(0)

		this.#candidates = createGrid(this.#size, (row, col) => {
			const value = grid[row][col]

			if (value === null) return null

			this.#counter.singles++

			if (value === 0) {
				this.#counter.row0Count[row]++
				this.#counter.col0Count[col]++
			}
			if (value === 1) {
				this.#counter.row1Count[row]++
				this.#counter.col1Count[col]++
			}

			return value
		})
	}

	/**
	 * Takes the next grid to try from the stack: the guessed cell gets 0 the first time, then 1 the second time, and
	 * the grid is not kept after that.
	 *
	 * @throws UnsolvableError if the guessed cell already has both values
	 */
	#popGrid() {
		if (this.#gridStack.length === 0) {
			// No grid anymore ! WHAT TO DO?
			return
		}

		// Get the new grid.
		const {row, col, grid} = this.#gridStack.pop()!

		// Guess the grid:
		// if null, guess with 0
		// if 0, guess with 1
		if (grid[row][col] === null) {
			grid[row][col] = 0
			this.#gridStack.push({row, col, grid})
		} else if (grid[row][col] === 0) {
			grid[row][col] = 1
		} else {
			throw new UnsolvableError({row, col})
		}

		this.#initGrid(grid)


	}

	/**
	 * Applies the logic as long as something changes: the single values, then the remaining values, then the big
	 * holes (with `bigHoles`). Then the grid is resolved, ambiguous (a guess is needed, when `maxGuesses` allows it),
	 * unresolved, or contradictory.
	 *
	 * @returns the state of the grid, with the cells that explain it
	 */
	#validateGrid(): GridValidation {
		let changed = true

		try {
			while (changed) {
				changed = false

				// for all singles, remove their value from each col/row.
				const singleChange = this.#cleanSingles()
				changed = changed || singleChange

				if (changed) continue

				// logical when one value remaining and hole of three or four.
				const remainingValue = this.#cleanRemainingValues()
				changed = changed || remainingValue

				if (changed) continue

				if (this.#isResolved()) {
					return {
						result: 'resolved',
						cause: []
					}
				}

				if (this.#config.bigHoles) {
					// logical when one value remaining and hole of three or four.
					const bigHoleChange = this.#cleanBigHole()
					changed = changed || bigHoleChange

					if (changed) continue

					if (this.#isResolved()) {
						return {
							result: 'resolved',
							cause: []
						}
					}
				}


				if (this.#config.maxGuesses > 0) {
					const ambiguous: RowColValue[] = []
					forEach2D(this.#candidates, (value, row, col) => {
						if (value === null) ambiguous.push({row, col, value})
					})

					// Basically, if here, there should be something in ambiguous
					if (ambiguous.length > 0) {
						return {
							result: 'ambiguous',
							cause: ambiguous
						}
					}
				}
			}
		} catch (e) {
			if (e instanceof UnsolvableError) {
				// puzzle cannot be solved.
				const {row, col} = e.cause
				return {result: 'contradiction', cause: [{row, col, value: null}]}
			} else {
				// should not happen -> means there is a bug !
				throw new Error('Futoshiki Solver, unknown error', {cause: e})
			}
		}


		return {result: 'unresolved', cause: []}
	}

	/**
	 * Technique `remaining`: a row or a column that already holds half of its cells with 0 (or 1) gets the other value
	 * in its empty cells.
	 *
	 * @returns true if a cell changed
	 */
	#cleanRemainingValues(): boolean {
		this.#deductionTechnique = 'remaining'

		let changed = false

		for (let i = 0; i < this.#size; i++) {
			if (this.#counter.row0Count[i] === this.#size / 2) {
				const localChanged = this.#cleanFillWith('row', i, 1)
				changed = changed || localChanged
			}

			if (this.#counter.row1Count[i] === this.#size / 2) {
				const localChanged = this.#cleanFillWith('row', i, 0)
				changed = changed || localChanged
			}

			if (this.#counter.col0Count[i] === this.#size / 2) {
				const localChanged = this.#cleanFillWith('col', i, 1)
				changed = changed || localChanged
			}

			if (this.#counter.col1Count[i] === this.#size / 2) {
				const localChanged = this.#cleanFillWith('col', i, 0)
				changed = changed || localChanged
			}
		}

		return changed
	}

	/**
	 * Gives a value to every empty cell of a row or of a column.
	 *
	 * @param direction - `row` or `col`
	 * @param id - the index of the row or of the column
	 * @param value - the value to write
	 * @returns true if a cell changed
	 */
	#cleanFillWith(direction: 'row' | 'col', id: number, value: number): boolean {
		let changed = false
		if (direction === 'row') {
			this.#candidates[id].forEach((cell, col) => {
				if (cell === null) {
					const localChanged = this.#updateValue(id, col, value)
					changed = changed || localChanged
				}
			})

			return changed
		}

		this.#candidates.forEach((line, row) => {
			if (line[id] === null) {
				const localChanged = this.#updateValue(row, id, value)
				changed = changed || localChanged
			}
		})

		return changed
	}

	/**
	 * Technique `single`: three equal values in a row are forbidden, so a pair (`00_`, `_11`) or a hole (`0_0`) forces the
	 * cell next to it, whatever the side.
	 *
	 * @returns true if a cell changed
	 */
	#cleanSingles(): boolean {
		this.#deductionTechnique = "single"
		let changed = false

		// Pair  _00 or 00_ or 11_ or _11
		// Hole 0_0 or 1_1
		forEach2D(this.#candidates, (values, row, col) => {
			const cells = [
				getAdjacentCells(this.#candidates, row, col, 1),
				getAdjacentCells(this.#candidates, row, col, 2)
			]

			for (const d of ['left', 'right', 'top', 'bottom']) {
				const v = this.#getSingleValue(cells, d as CellDirection)

				if (v !== null) {
					const localChanged = this.#updateValue(row, col, v)
					changed = changed || localChanged
				}
			}
		})

		return changed
	}

	/**
	 * Technique `hole`, in the rows and in the columns (see `#cleanBigHoleDirection`).
	 *
	 * @returns true if a cell changed
	 */
	#cleanBigHole() {
		this.#deductionTechnique = "hole"

		// hole of three: if one 1 remaining and 0 _ _ _ => 0 _ _ 0
		// hole of four : if one 1 remaining and _ _ _ _ => 0 _ _ 0

		// Check the rows.
		const rowChanged = this.#cleanBigHoleDirection('row')

		// Check the columns
		const colChanged = this.#cleanBigHoleDirection('col')

		return rowChanged || colChanged
	}

	/**
	 * When only one value of a line is left to place, a hole of three empty cells next to its complement (`0___` or `___0`
	 * for a 1 left) or a hole of four empty cells (`____`) cannot hold it at the ends: those cells take the complement.
	 *
	 * @param direction - `row` or `col`
	 * @returns true if a cell changed
	 */
	#cleanBigHoleDirection(direction: 'row' | 'col'): boolean {
		let changed = false

		const lineCount = [
			direction === 'row' ? this.#counter.row0Count : this.#counter.col0Count,
			direction === 'row' ? this.#counter.row1Count : this.#counter.col1Count
		]

		for (let i = 0; i < this.#size; i++) {

			for (let value of [0, 1]) {
				const remainingValue = this.#size / 2 - lineCount[value][i]
				if (remainingValue === 1) {
					const str = direction === 'row' ? this.#rowString(i) : this.#colString(i)
					const complement = this.#complement(value)!

					let idx = str.indexOf(`${complement}___`)
					if (idx >= 0) {
						const localChanged = direction === 'row'
							? this.#updateValue(i, idx + 3, complement)
							: this.#updateValue(idx + 3, i, complement)
						changed = changed || localChanged
					}

					idx = str.indexOf(`___${complement}`)
					if (idx >= 0) {
						const localChanged = direction === 'row'
							? this.#updateValue(i, idx, complement)
							: this.#updateValue(idx, i, complement)
						changed = changed || localChanged
					}

					idx = str.indexOf('____')
					if (idx >= 0) {
						const localChanged = direction === 'row'
							? this.#updateValue(i, idx, complement)
							: this.#updateValue(idx, i, complement)
						changed = changed || localChanged
					}
					if (idx >= 0) {
						const localChanged = direction === 'row'
							? this.#updateValue(i, idx + 3, complement)
							: this.#updateValue(idx + 3, i, complement)
						changed = changed || localChanged
					}
				}
			}

		}

		return changed
	}

	/** A row as a text: `_` for an empty cell, `0` or `1` otherwise. */
	#rowString(row: number) {
		return this.#candidates[row].map(v => v === null ? '_' : v).join('')
	}

	/** A column as a text: `_` for an empty cell, `0` or `1` otherwise. */
	#colString(col: number) {
		return this.#candidates.map(line => line[col] === null ? '_' : line[col]).join('')
	}

	/** The other value: 1 for 0, 0 for 1, and `null` for `null`. */
	#complement(value: number | null): number | null {
		if (value === null) return value

		return value === 0 ? 1 : 0
	}

	/** The opposite side of a direction. */
	#opposite(direction: CellDirection): CellDirection {
		if (direction === 'left') return 'right'
		if (direction === 'right') return 'left'
		if (direction === 'top') return 'bottom'

		return 'top'
	}

	/**
	 * Looks at one side of a cell for the technique `single`.
	 *
	 * @param cells - the neighbours of the cell at a distance 1 and at a distance 2
	 * @param direction - the side
	 * @returns the value that the cell must take (the complement of a pair or of a hole), or `null` when nothing is forced
	 */
	#getSingleValue(cells: GridCellAdjacent<number | null>[], direction: CellDirection): number | null {
		// Pair
		if (
			cells[0][direction] !== null &&
			cells[0][direction] === cells[1][direction]) {
			return this.#complement(cells[0][direction])
		}

		// Hole
		if (
			cells[0][direction] !== null &&
			cells[0][direction] === cells[0][this.#opposite(direction)]) {
			return this.#complement(cells[0][direction])
		}

		return null
	}

	/**
	 * Writes the value of a cell, counts it, checks the rules and records the deduction (with `trackDeductions`, before
	 * the first guess).
	 *
	 * @returns true if the cell changed, false if it already had this value
	 * @throws UnsolvableError if the cell has another value, or if the new value breaks a rule
	 */
	#updateValue(row: number, col: number, value: number): boolean {
		const currentValue = this.#candidates[row][col]
		if (currentValue !== null) {
			if (currentValue === value) return false
			throw new UnsolvableError({row, col})
		}

		this.#candidates[row][col] = value
		this.#counter.singles++

		if (value === 0) {
			this.#counter.row0Count[row]++
			this.#counter.col0Count[col]++
		} else if (value === 1) {
			this.#counter.row1Count[row]++
			this.#counter.col1Count[col]++
		}

		this.#cellRaiseContradiction(row, col)

		if (this.#config.trackDeductions && this.#counter.guesses === 0) {
			this.#deductions.push({row, col, value, technique: this.#deductionTechnique})
		}
		return true
	}

	/**
	 * Checks the rules after a cell changed: a row or a column cannot hold more than half of a value, and three equal
	 * values cannot follow each other. The rule of the identical rows and columns is only checked in `#isResolved`.
	 *
	 * @throws UnsolvableError if a rule is broken
	 */
	#cellRaiseContradiction(row: number, col: number) {
		const max = this.#size / 2

		// Counters
		if (
			this.#counter.row0Count[row] > max ||
			this.#counter.col0Count[col] > max ||
			this.#counter.row1Count[row] > max ||
			this.#counter.col1Count[col] > max
		) throw new UnsolvableError({row, col})

		// Neighbours.
		for (const direction of ['right', 'top', 'left', 'bottom']) {
			const cells = getNeighbours(this.#candidates, row, col, direction as CellDirection)
			if (cells.length >= 2 && cells.every(cell => cell === this.#candidates[row][col])) {
				throw new UnsolvableError({row, col})
			}
		}

		// Same rows / cols.
		// TODO : add the check if the cell fills a row or a column.
	}

	/**
	 * Prepares a guess: the empty cell with the most filled cells around it (in its row and its column) is chosen, and
	 * the grid is put on the stack with that cell. Nothing is done when there is no empty cell.
	 */
	#guessGrid() {
		// The first null set.
		let cell: RowCol = {row: -1, col: -1}
		let maxCount = -1

		forEach2D(this.#candidates, (value, row, col) => {
			if (value === null) {
				const count = this.#candidates[row].filter(x => x !== null).length +
					this.#candidates.filter(x => x[col] !== null).length

				if (count > maxCount) {
					maxCount = count
					cell = {row, col}
				}
			}
		})

		const grid = createGrid(
			this.#size,
			(row, col) => this.#candidates[row][col]
		)

		if (cell.row === -1) return

		this.#counter.guesses++
		this.#gridStack.push({row: cell.row, col: cell.col, grid})
	}

	/**
	 * Tells if the grid is complete and respects the rules: half of each value in every row and column, and no two
	 * identical rows or columns.
	 */
	#isResolved(): boolean {
		const n = this.#size / 2
		if (this.#counter.row0Count.some(count => count !== n)) return false
		if (this.#counter.row1Count.some(count => count !== n)) return false
		if (this.#counter.col0Count.some(count => count !== n)) return false
		if (this.#counter.col1Count.some(count => count !== n)) return false

		// Two rows must not be the same.
		for (let row = 0; row < this.#size; row++) {
			for (let nextRow = row + 1; nextRow < this.#size; nextRow++) {
				if (this.#rowString(row) === this.#rowString(nextRow)) return false
			}
		}

		// Two cols must not be the same.
		for (let col = 0; col < this.#size; col++) {
			for (let nextCol = col + 1; nextCol < this.#size; nextCol++) {
				if (this.#colString(col) === this.#colString(nextCol)) return false
			}
		}

		return true
	}
}

