import type {TakuzuConfig, TakuzuDeductionTechnique, TakuzuPuzzle} from "./Takuzu.types"
import {createGrid, forEach2D, getAdjacentCells, getNeighbours, type GridCellAdjacent} from "../grid"
import type {CellDirection, RowCol} from "../types/game.types"
import {UnsolvableError} from "../pigame.errors"
import type {SolverDeduction} from "../types/solver.types"


export function solveTakuzu(puzzle: TakuzuPuzzle, config?: Partial<TakuzuConfig>): SolverResult {
	return new TakuzuSearch(puzzle, config).run()
}

export interface SolverResult {
	/** A solution (the first one found), or `null` when there is none or when the search stopped early. */
	solution: number[][] | null,
	/** True only when the puzzle has exactly one solution, proven by the whole search. */
	unique: boolean,
	/**
	 * - several solutions: the ambiguous cells of the first grid that needed a guess
	 * - no solution: the cell where the contradiction was found, with a mask equal to 0
	 * - otherwise: empty
	 */
	ambiguousCells: RowCol[],
	/**
	 * True when no solution was found: the puzzle is contradictory (`ambiguousCells` holds one cell
	 * with a mask of 0), or the search stopped early because guesses are disabled or `maxGuesses`
	 * is reached (`ambiguousCells` is empty).
	 */
	unresolved: boolean,
	/**
	 * With the option `trackDeductions`: the cells found by the logic before the first guess, in the order they
	 * are found, each one once. They are the same with or without guesses, and the cells that are given are never
	 * listed. Empty without the option.
	 */
	deductions: SolverDeduction<TakuzuDeductionTechnique>[]
	/**
	 * The number of guesses of the whole search: every time the solver was stuck and had to try the values of a
	 * cell, it counts one, in any branch. It is the same as the number of guesses needed when `unique` is true
	 * (the search then goes through the whole tree), and it stops at `maxGuesses` when the search is interrupted.
	 * 0 means that the logic alone solved the puzzle.
	 */
	guesses: number
	/**
	 * The level of the puzzle, from 0 to 6, given by the same search (see `rateDifficulty`):
	 * - 0: the basic logic is enough (singles, inequalities, hidden singles)
	 * - 1: the logic needs the subsets
	 * - 2 to 6: the search needs 1, 2, 3, 4, then 5 or more guesses
	 *
	 * `null` when the puzzle is not proven unique (several solutions, none, or a search stopped early).
	 * The level is the one of the search that was made: it follows the options. Without `subsets`, a puzzle that
	 * needs them is rated by its guesses, so the level is the one of the default options only with them.
	 */
	difficultyRating: number | null
}

interface GridValidation {
	/**
	 * - `resolved`: every cell has a single value and every sign is respected
	 * - `ambiguous`: stuck, a guess is needed
	 * - `contradiction`: the grid cannot be solved
	 * - `unresolved`: stuck, and guesses are disabled
	 */
	result: 'resolved' | 'ambiguous' | 'contradiction' | 'unresolved',
	/** The ambiguous cells (`ambiguous`), or the cell of the contradiction with a mask of 0 (`contradiction`). */
	cause: RowCol[]
}


class TakuzuSearch {
	#size: number
	/** The displayed values of the puzzle (null when hidden). */
	#grid: (number | null)[][]

	/** value to test */
	#candidates: (number | null)[][]

	/** The grids to try after a guess: the grid before the guess, with the cell and its remaining values. */
	#gridStack: { row: number, col: number, grid: (number | null)[][] }[] = []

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
				guesses: true,
				bigHoles: true,
				maxGuesses: Infinity,
				trackDeductions: false
			}, config
		)

	}

	run(): SolverResult {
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
		let firstAmbiguousCells: RowCol[] = []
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


				if (this.#config.guesses) {
					const ambiguous: RowCol[] = []
					forEach2D(this.#candidates, (value, row, col) => {
						if (value === null) ambiguous.push({row, col})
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
				return {result: 'contradiction', cause: [{row, col}]}
			} else {
				// should not happen -> means there is a bug !
				throw new Error('Futoshiki Solver, unknown error', {cause: e})
			}
		}


		return {result: 'unresolved', cause: []}
	}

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

	#rowString(row: number) {
		return this.#candidates[row].map(v => v === null ? '_' : v).join('')
	}

	#colString(col: number) {
		return this.#candidates.map(line => line[col] === null ? '_' : line[col]).join('')
	}

	#complement(value: number | null): number | null {
		if (value === null) return value

		return value === 0 ? 1 : 0
	}

	#opposite(direction: CellDirection): CellDirection {
		if (direction === 'left') return 'right'
		if (direction === 'right') return 'left'
		if (direction === 'top') return 'bottom'

		return 'top'
	}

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

