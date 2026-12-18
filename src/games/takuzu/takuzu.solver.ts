import type {TakuzuConfig, TakuzuDeductionTechnique, TakuzuPuzzle} from "./takuzu.types"
import type {SolveLevel, SolverResult} from "../../core/types/solver.types"
import type {CellDirection, RowCol} from "../../core/types/game.types"
import {createGrid, forEach2D, getAdjacentCells, getNeighbours, type GridCellAdjacent} from "../../helpers/grid"
import {UnsolvableError} from "../../core/game.errors"
import {GridSearch} from "../../core/game.search"
import {bits} from "../../helpers/bits"

const FULL_MASK = bits.fromValues([0, 1])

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


/**
 * One search of the solutions of a Takuzu puzzle (see `GridSearch` for the search itself).
 *
 * The candidates of a cell are a mask of the values 0 and 1: `0b11` for an empty cell, `0b01` for 0, `0b10` for 1.
 * The logic fills what the rules force (`single`, `remaining`, then `hole` with the option `bigHoles`). When stuck,
 * the empty cell with the most filled cells around it is guessed, first with 0, then with 1.
 */
class TakuzuSearch extends GridSearch<TakuzuDeductionTechnique, TakuzuConfig> {
	#dim = 0

	/** The counters of the current grid. */
	#counter: {
		/** The number of cells that have a single value in the current grid. */
		'singles': number,
		/** The number of 0 in each row. */
		row0Count: number[],
		/** The number of 1 in each row. */
		row1Count: number[],
		/** The number of 0 in each column. */
		col0Count: number[],
		/** The number of 1 in each column. */
		col1Count: number[]
	}

	/**
	 * @param puzzle - the puzzle to solve
	 * @param config - the options of the search; the missing ones take their default value
	 */
	constructor(puzzle: TakuzuPuzzle, config?: Partial<TakuzuConfig>) {
		super({rows: puzzle.rows, cols: puzzle.cols}, puzzle.givens, Object.assign(
			{}, {
				bigHoles: true,
				maxGuesses: Infinity,
				trackDeductions: false
			}, config
		))

		this.#dim = puzzle.rows

		this._candidates = []

		this.#counter = {
			singles: 0,
			row0Count: new Array<number>(this.#dim).fill(0),
			row1Count: new Array<number>(this.#dim).fill(0),
			col0Count: new Array<number>(this.#dim).fill(0),
			col1Count: new Array<number>(this.#dim).fill(0),
		}
	}

	// ---------------------------------------------------------------------------
	// Hooks of the search
	// ---------------------------------------------------------------------------

	/** An empty cell can be 0 or 1. */
	protected override _fullMask(): number {
		return FULL_MASK
	}

	/** Counts the values of the first grid in the rows and the columns. */
	protected override _initialize(grid: number[][]): void {
		this._technique = 'single'

		this.#initGrid(grid)
	}

	/**
	 * The logic of Takuzu: `single` and `remaining` first, then `hole` when the option `bigHoles` is on.
	 *
	 * @returns the levels of the logic
	 */
	protected override _levels(): SolveLevel<TakuzuDeductionTechnique, TakuzuConfig>[] {
		return [
			{
				steps: [
					{
						technique: 'single',
						run: () => this.#cleanSingles()
					},
					{
						technique: 'remaining',
						run: () => this.#cleanRemainingValues()
					}
				]
			},
			{
				enabledBy: 'bigHoles',
				steps: [
					{
						technique: 'hole',
						run: () => this.#cleanBigHole()
					},
				]
			}
		]
	}

	/**
	 * Tells if the grid is complete and respects the rules: half of each value in every row and column, and no two
	 * identical rows or columns. The rule of the three equal values in a row is checked when a cell changes.
	 *
	 * @returns true if the grid is resolved
	 */
	protected override _isResolved(): boolean {
		const n = this.#dim / 2
		if (this.#counter.row0Count.some(count => count !== n)) return false
		if (this.#counter.row1Count.some(count => count !== n)) return false
		if (this.#counter.col0Count.some(count => count !== n)) return false
		if (this.#counter.col1Count.some(count => count !== n)) return false

		// Two rows must not be the same.
		for (let row = 0; row < this.#dim; row++) {
			for (let nextRow = row + 1; nextRow < this.#dim; nextRow++) {
				if (this.#rowString(row) === this.#rowString(nextRow)) return false
			}
		}

		// Two cols must not be the same.
		for (let col = 0; col < this.#dim; col++) {
			for (let nextCol = col + 1; nextCol < this.#dim; nextCol++) {
				if (this.#colString(col) === this.#colString(nextCol)) return false
			}
		}

		return true
	}

	/**
	 * Chooses the empty cell with the most filled cells in its row and its column: the guess is the most constrained.
	 *
	 * @returns the cell, or `null` when no cell is empty
	 */
	protected override _chooseGuessCell(): RowCol | null {
		// The empty cell with the most filled cells around it.
		let cell: RowCol = {row: -1, col: -1}
		let maxCount = -1

		forEach2D(this._candidates, (mask, row, col) => {
			if (!bits.isSingle(mask)) {
				const count = this._candidates[row].filter(x => bits.isSingle(x)).length +
					this._candidates.filter(x => bits.isSingle(x[col])).length

				if (count > maxCount) {
					maxCount = count
					cell = {row, col}
				}
			}
		})

		return cell.row === -1 ? null : cell
	}

	/**
	 * Restores the counters and the masks of the stacked grid, then makes the guess on the cell.
	 *
	 * @param grid - the grid that was stacked
	 * @param row - the row of the guessed cell
	 * @param col - the column of the guessed cell
	 * @param value - 0 or 1
	 */
	protected override _restoreGrid(grid: number[][], row: number, col: number, value: number) {
		this.#initGrid(grid)

		this.#updateMask(row, col, bits.bit(value))
	}

	/**
	 * The level of Takuzu: 0 when the logic alone solved the puzzle, then the number of guesses, up to 5.
	 *
	 * @returns the level, from 0 to 5
	 */
	protected override _rating(): number {
		return this._guesses >= 1
			? Math.min(this._guesses, 5)
			: 0
	}

	// ---------------------------------------------------------------------------
	// Logic
	// ---------------------------------------------------------------------------

	/**
	 * Technique `single`: three equal values in a row are forbidden, so a pair (`00_`, `_11`) or a hole (`0_0`) forces the
	 * cell next to it, whatever the side.
	 *
	 * @returns true if a cell changed
	 */
	#cleanSingles(): boolean {
		let changed = false

		// Pair  _00 or 00_ or 11_ or _11
		// Hole 0_0 or 1_1
		forEach2D(this._candidates, (_, row, col) => {
			const cells = [
				getAdjacentCells(this._candidates, row, col, 1),
				getAdjacentCells(this._candidates, row, col, 2)
			]

			for (const d of ['left', 'right', 'top', 'bottom']) {
				const mask = this.#getSingleValue(cells, d as CellDirection)

				if (bits.isSingle(mask)) {
					const localChanged = this.#updateMask(row, col, mask)
					changed = changed || localChanged
				}
			}
		})

		return changed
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
	 * @param cells - the neighbours of the cell at a distance 1 and at a distance 2 (`null` outside the grid)
	 * @param direction - the side
	 * @returns the mask that the cell must take (the other value than the one of a pair or of a hole), or 0 when
	 * nothing is forced
	 */
	#getSingleValue(cells: GridCellAdjacent<number | null>[], direction: CellDirection): number {
		// Pair
		if (
			cells[0][direction] !== null &&
			bits.isSingle(cells[0][direction]) &&
			cells[0][direction] === cells[1][direction]) {
			return bits.difference(FULL_MASK, cells[0][direction])
		}

		// Hole
		if (
			cells[0][direction] !== null &&
			bits.isSingle(cells[0][direction]) &&
			cells[0][direction] === cells[0][this.#opposite(direction)]) {
			return bits.difference(FULL_MASK, cells[0][direction])
		}

		return 0
	}

	/**
	 * Technique `remaining`: a row or a column that already holds half of its cells with 0 (or 1) gets the other value
	 * in its empty cells.
	 *
	 * @returns true if a cell changed
	 */
	#cleanRemainingValues(): boolean {
		let changed = false

		for (let i = 0; i < this.#dim; i++) {
			if (this.#counter.row0Count[i] === this.#dim / 2) {
				const localChanged = this.#cleanFillWith('row', i, 1)
				changed = changed || localChanged
			}

			if (this.#counter.row1Count[i] === this.#dim / 2) {
				const localChanged = this.#cleanFillWith('row', i, 0)
				changed = changed || localChanged
			}

			if (this.#counter.col0Count[i] === this.#dim / 2) {
				const localChanged = this.#cleanFillWith('col', i, 1)
				changed = changed || localChanged
			}

			if (this.#counter.col1Count[i] === this.#dim / 2) {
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
			this._candidates[id].forEach((cell, col) => {
				if (!bits.isSingle(cell)) {
					const localChanged = this.#updateMask(id, col, bits.bit(value))
					changed = changed || localChanged
				}
			})

			return changed
		}

		this._candidates.forEach((line, row) => {
			if (!bits.isSingle(line[id])) {
				const localChanged = this.#updateMask(row, id, bits.bit(value))
				changed = changed || localChanged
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

		for (let i = 0; i < this.#dim; i++) {

			for (let value of [0, 1]) {
				const remainingValue = this.#dim / 2 - lineCount[value][i]
				if (remainingValue === 1) {
					const str = direction === 'row' ? this.#rowString(i) : this.#colString(i)
					const complement = 1 - value
					const complementMask = bits.bit(complement)

					let idx = str.indexOf(`${complement}___`)
					if (idx >= 0) {
						const localChanged = direction === 'row'
							? this.#updateMask(i, idx + 3, complementMask)
							: this.#updateMask(idx + 3, i, complementMask)
						changed = changed || localChanged
					}

					idx = str.indexOf(`___${complement}`)
					if (idx >= 0) {
						const localChanged = direction === 'row'
							? this.#updateMask(i, idx, complementMask)
							: this.#updateMask(idx, i, complementMask)
						changed = changed || localChanged
					}

					idx = str.indexOf('____')
					if (idx >= 0) {
						const localChanged = direction === 'row'
							? this.#updateMask(i, idx, complementMask)
							: this.#updateMask(idx, i, complementMask)
						changed = changed || localChanged
					}
					if (idx >= 0) {
						const localChanged = direction === 'row'
							? this.#updateMask(i, idx + 3, complementMask)
							: this.#updateMask(idx + 3, i, complementMask)
						changed = changed || localChanged
					}
				}
			}

		}

		return changed
	}

	// ---------------------------------------------------------------------------
	// Reading a line
	// ---------------------------------------------------------------------------

	/**
	 * A row as a text: `_` for a cell that is not solved, `0` or `1` otherwise.
	 *
	 * @param row - the index of the row
	 * @returns the text
	 */
	#rowString(row: number) {
		return this._candidates[row].map(mask => !bits.isSingle(mask) ? '_' : bits.lowest(mask)).join('')
	}

	/**
	 * A column as a text: `_` for a cell that is not solved, `0` or `1` otherwise.
	 *
	 * @param col - the index of the column
	 * @returns the text
	 */
	#colString(col: number) {
		return this._candidates.map(masks => !bits.isSingle(masks[col]) ? '_' : bits.lowest(masks[col])).join('')
	}

	// ---------------------------------------------------------------------------
	// Candidates
	// ---------------------------------------------------------------------------

	/**
	 * Starts again from a grid of masks: they become the candidates, and the counters of 0 and of 1 of every row and
	 * column are counted again from the cells that are solved.
	 *
	 * @param grid - the mask of every cell
	 */
	#initGrid(grid: number[][]) {
		this.#counter.singles = 0
		this.#counter.row0Count = new Array<number>(this.#dim).fill(0)
		this.#counter.row1Count = new Array<number>(this.#dim).fill(0)
		this.#counter.col0Count = new Array<number>(this.#dim).fill(0)
		this.#counter.col1Count = new Array<number>(this.#dim).fill(0)

		this._candidates = createGrid(this._size, (row, col) => {
			const mask = grid[row][col]

			if (bits.isSingle(mask)) {
				this.#counter.singles++

				const value = bits.lowest(mask)
				if (value === 0) {
					this.#counter.row0Count[row]++
					this.#counter.col0Count[col]++
				}
				if (value === 1) {
					this.#counter.row1Count[row]++
					this.#counter.col1Count[col]++
				}
			}


			return mask
		})
	}

	/**
	 * Keeps in the cell only the values of `mask`. A cell that gets a single value is counted, the rules are checked,
	 * and the deduction is recorded (with `trackDeductions`, before the first guess).
	 *
	 * @param row - the row of the cell
	 * @param col - the column of the cell
	 * @param mask - the values that stay possible
	 * @returns true if the mask of the cell changed, false if it already was inside `mask`
	 * @throws UnsolvableError if no value is left, or if the new value breaks a rule
	 */
	#updateMask(row: number, col: number, mask: number): boolean {
		const currentMask = this._candidates[row][col]

		// Make the new mask
		const newMask = bits.intersection(currentMask, mask)

		// Same mask
		if (currentMask === newMask) return false

		// Mask is empty => no value possible.
		if (newMask === 0) throw new UnsolvableError({row, col})

		// The new mask is single
		this.#counter.singles++

		const value = bits.single(newMask)

		if (value === 0) {
			this.#counter.row0Count[row]++
			this.#counter.col0Count[col]++
		} else {
			this.#counter.row1Count[row]++
			this.#counter.col1Count[col]++
		}

		this._candidates[row][col] = newMask

		this.#cellRaiseContradiction(row, col)

		if (this._config.trackDeductions && this._guesses === 0) {
			this._deductions.push({row, col, value, technique: this._technique})
		}
		return true
	}

	/**
	 * Checks the rules after a cell changed: a row or a column cannot hold more than half of a value, and three equal
	 * values cannot follow each other. The rule of the identical rows and columns is only checked in `_isResolved`.
	 *
	 * @throws UnsolvableError if a rule is broken
	 */
	#cellRaiseContradiction(row: number, col: number) {
		const max = this.#dim / 2

		// Counters
		if (
			this.#counter.row0Count[row] > max ||
			this.#counter.col0Count[col] > max ||
			this.#counter.row1Count[row] > max ||
			this.#counter.col1Count[col] > max
		) throw new UnsolvableError({row, col})

		// Neighbours.
		for (const direction of ['right', 'top', 'left', 'bottom']) {
			const cells = getNeighbours(this._candidates, row, col, direction as CellDirection)
			if (cells.length >= 2 && cells.every(cell => cell === this._candidates[row][col])) {
				throw new UnsolvableError({row, col})
			}
		}

		// Same rows / cols.
		// TODO : add the check if the cell fills a row or a column.
	}
}
