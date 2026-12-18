import type {
	FutoshikiConfig,
	FutoshikiDeductionTechnique,
	FutoshikiInequalityType,
	FutoshikiPuzzle,
} from "./futoshiki.types"
import {createGrid, every2D, forEach2D, forEachInColumn, forEachInOrthogonal, forEachInRow} from "../../helpers/grid"
import type {RowCol} from "../../core/types/game.types"
import type {SolveLevel, SolverResult} from "../../core/types/solver.types"
import {bits} from "../../helpers/bits"
import {UnsolvableError} from "../../core/game.errors"
import {GridSearch} from "../../core/game.search"

/** The inequalities, as the cells store them: the sign on the right and below a cell. */
interface Inequalities {
	/** The sign between a cell and the cell on its right. */
	right: FutoshikiInequalityType[][]
	/** The sign between a cell and the cell below it. */
	bottom: FutoshikiInequalityType[][]
}

/** One inequality between two cells, with the resolution state. */
interface FlatInequality {
	/** The cell that must hold the greater value. */
	greater: RowCol,
	/** The cell that must hold the smaller value. */
	smaller: RowCol,
	/** The sign, as stored on the left (or upper) cell. */
	value: '<' | '>',
	/** True when both cells have a single value and the sign is respected: nothing left to do. */
	isResolved: boolean
}

/**
 * Futoshiki Solver - using bit masks and backtracking.
 *
 * The search is complete unless the options say otherwise: the answer says whether the puzzle has exactly one
 * solution, and `unique` is never true when the search stopped early (`maxGuesses` is 0, or reached). Called
 * alone, the solver has no limit of guesses by default; the game limits it to 20.
 *
 * @param puzzle - the puzzle to solve; it is never modified
 * @param config - the options of the search (see `FutoshikiConfig`): `subsets`, `maxGuesses`,
 * `trackDeductions`
 * @returns the answer of the solver: a solution, its uniqueness, where the puzzle is ambiguous, and the number
 * of guesses that the search needed
 */
export function solveFutoshiki(puzzle: FutoshikiPuzzle, config?: Partial<FutoshikiConfig>): SolverResult<FutoshikiDeductionTechnique> {
	return new FutoshikiSearch(puzzle, config).run()
}

/**
 * One search of the solutions of a Futoshiki puzzle (see `GridSearch` for the search itself).
 *
 * The candidates of each cell are a bit mask of the values 1 to n (bit `v` is set when the value `v` is still
 * possible). The grid is reduced by logic only (singles, inequalities, hidden singles, then subsets with the option
 * `subsets`), as long as something changes. When stuck, the cell with the fewest candidates is guessed.
 */
class FutoshikiSearch extends GridSearch<FutoshikiDeductionTechnique, FutoshikiConfig> {

	/** The signs of the puzzle, on the right and below the cells. */
	#inequalities: Inequalities
	/** The same signs as a list, with the greater and the smaller cell, to reduce them one by one. */
	#flatInequalities: FlatInequality[]

	/** The cells that just got a single value, whose value is still to remove from their row and column. */
	#singlesStack: { row: number, col: number, value: number }[]

	/** The counters of the current grid. */
	#counter: {
		/** The number of cells that have a single value in the current grid. */
		'singles': number,
	}

	/**
	 * @param puzzle - the puzzle to solve
	 * @param config - the options of the search; the missing ones take their default value
	 */
	constructor(puzzle: FutoshikiPuzzle, config?: Partial<FutoshikiConfig>) {
		super({rows: puzzle.rows, cols: puzzle.cols}, puzzle.givens, Object.assign(
			{}, {
				subsets: true,
				maxGuesses: Infinity,
				clueWeight: {
					values: 3,
					signs: 1
				},
				trackDeductions: false
			}, config))

		this.#inequalities = puzzle.inequalities

		this.#flatInequalities = []
		forEach2D(this.#inequalities.right, (value, row, col) => {
			if (value !== null) {
				const greater = value === '>'
					? {row, col}
					: {row, col: col + 1}
				const smaller = value === '>'
					? {row, col: col + 1}
					: {row, col}
				this.#flatInequalities.push({value, greater, smaller, isResolved: false})
			}
		})
		forEach2D(this.#inequalities.bottom, (value, row, col) => {
			if (value !== null) {
				const greater = value === '>'
					? {row, col}
					: {row: row + 1, col}
				const smaller = value === '>'
					? {row: row + 1, col}
					: {row, col}
				this.#flatInequalities.push({value, greater, smaller, isResolved: false})
			}
		})
		this.#singlesStack = []

		this.#counter = {
			singles: 0,
		}

	}

	// ---------------------------------------------------------------------------
	// Hooks of the search
	// ---------------------------------------------------------------------------

	/** An empty cell can be every value from 1 to n. */
	protected override _fullMask(): number {
		return bits.full(this._size.rows)
	}

	/** Sets the first grid, and stacks the cells that already have a single value: their value is to remove. */
	protected override _initialize(grid: number[][]): void {
		this._technique = 'single'

		this.#initGrid((row: number, col: number) => grid[row][col], true)
	}

	/**
	 * The logic of Futoshiki: `single`, `inequality` and `hidden single` first, then `subset` when the option
	 * `subsets` is on.
	 *
	 * @returns the levels of the logic
	 */
	protected override _levels(): SolveLevel<FutoshikiDeductionTechnique, FutoshikiConfig>[] {
		return [
			{
				steps: [
					{
						technique: 'single',
						run: () => this.#cleanSingles()
					},
					{
						technique: 'inequality',
						run: () => this.#cleanInequalities()
					},
					{
						technique: 'hidden single',
						run: () => this.#cleanHiddenSingles()
					}
				]
			},
			{
				enabledBy: 'subsets',
				steps: [
					{
						technique: 'subset',
						run: () => this.#cleanSubsets()
					}
				]
			}
		]
	}

	/**
	 * Checks that the grid is resolved: every cell has a single value and every sign is respected.
	 * The rows and the columns need no check, as the singles have been removed from them.
	 *
	 * @returns true if the grid is resolved
	 */
	protected override _isResolved(): boolean {
		if (this.#counter.singles !== this._size.rows ** 2) return false

		return every2D(this._candidates, (mask, row, col) => {
			if (!bits.isSingle(mask)) return false

			if (!this.#checkInequality(row, col, 'col')) return false

			if (!this.#checkInequality(row, col, 'row')) return false

			return true
		})
	}

	/**
	 * Chooses the cell with the fewest candidates, but more than one: the guess is the one that gives the fewest
	 * branches.
	 *
	 * @returns the cell, or `null` when every cell has a single value
	 */
	protected override _chooseGuessCell(): RowCol | null {
		// Search for the cells with the smaller number of candidates (but not unique).
		let cell: RowCol = {row: -1, col: -1}
		let count: number = this._size.rows + 1

		forEach2D(this._candidates, (mask, row, col) => {
			if (bits.isSingle(mask)) return

			if (bits.count(mask) < count) {
				count = bits.count(mask)
				cell = {row, col}
			}
		})

		return cell.row === -1 ? null : cell
	}

	/**
	 * Restores the masks of the stacked grid, then makes the guess on the cell: the guessed cell is stacked as a new
	 * single, so that its value is removed from its row and its column.
	 *
	 * @param grid - the grid that was stacked
	 * @param row - the row of the guessed cell
	 * @param col - the column of the guessed cell
	 * @param value - the value of the guess
	 */
	protected override _restoreGrid(grid: number[][], row: number, col: number, value: number) {
		// Copy the new grid.
		this.#initGrid((row, col) => grid[row][col], false)

		if (!this.#updateMask(row, col, bits.bit(value))) {
			this.#singlesStack.push({row, col, value})
		}
	}

	/**
	 * The level of Futoshiki: with a guess, the number of guesses plus one (up to 6); without, 1 when the subsets
	 * were needed, otherwise 0.
	 *
	 * @returns the level, from 0 to 6
	 */
	protected override _rating(): number {
		if (this._guesses >= 1) return Math.min(this._guesses + 1, 6)

		const subsets = this._techniqueCounts.get('subset')
		return subsets ? 1 : 0
	}

	// ---------------------------------------------------------------------------
	// Logic
	// ---------------------------------------------------------------------------

	/**
	 * Removes the value of every new single from the other cells of its row and its column.
	 * The singles come from the stack, which is emptied.
	 *
	 * @returns true if a mask changed
	 */
	#cleanSingles(): boolean {
		let changed = false

		while (this.#singlesStack.length > 0) {
			const {row, col, value} = this.#singlesStack.pop()!

			// Got through each cell orthogonally and remove value from the mask
			forEachInOrthogonal(this._candidates, row, col, (mask, row, col) => {
				if (bits.has(mask, value)) {
					const maskChanged = this.#updateMask(row, col, bits.remove(mask, value))
					changed = changed || maskChanged
				}
			})
		}

		return changed
	}

	/**
	 * Reduces the candidates of the two cells of every inequality that is not resolved yet.
	 *
	 * @returns true if a mask changed
	 */
	#cleanInequalities(): boolean {
		let changed = false

		this.#flatInequalities
			.forEach(inequality => {
				if (inequality.isResolved) return

				const inequalityChange = this.#cleanInequality(inequality)
				changed = changed || inequalityChange
			})

		return changed
	}

	/**
	 * Reduces the candidates of the two cells of an inequality: the greater cell loses the values
	 * that are not above the smallest candidate of the smaller cell, and the smaller cell loses
	 * the values that are not below the greatest candidate of the greater cell.
	 *
	 * @param inequality - the inequality; it is marked resolved when both cells have a single value
	 * @returns true if a mask changed
	 */
	#cleanInequality(inequality: FlatInequality): boolean {
		const {row: highestRow, col: highestCol} = inequality.greater
		const {row: lowestRow, col: lowestCol} = inequality.smaller

		let highestMask = this._candidates[highestRow][highestCol]
		let lowestMask = this._candidates[lowestRow][lowestCol]

		// Remove from the highestMask everything below or equal to the smaller value from lowestMask
		const smaller = bits.lowest(lowestMask)
		if (smaller === null) throw new UnsolvableError({row: lowestRow, col: lowestCol})
		highestMask = bits.remove(highestMask, smaller)
		highestMask = bits.difference(highestMask, bits.below(smaller))

		// Remove from the lowestMask everything above or equal to the greatest value from highestMask
		const greater = bits.highest(highestMask)
		if (greater === null) throw new UnsolvableError({row: highestRow, col: highestCol})
		lowestMask = bits.remove(lowestMask, greater)
		lowestMask = bits.difference(lowestMask, bits.above(greater, this._size.rows))

		// Check if something has changed.
		let changed = false
		if (highestMask !== this._candidates[highestRow][highestCol]) {
			const localChange = this.#updateMask(highestRow, highestCol, highestMask)
			changed = changed || localChange
		}
		if (lowestMask !== this._candidates[lowestRow][lowestCol]) {
			const localChange = this.#updateMask(lowestRow, lowestCol, lowestMask)
			changed = changed || localChange
		}

		inequality.isResolved = bits.isSingle(highestMask) && bits.isSingle(lowestMask)

		return changed

	}

	/**
	 * Looks for the hidden singles of every row and every column.
	 *
	 * @returns true if a mask changed
	 */
	#cleanHiddenSingles(): boolean {
		let changed = false
		for (let i = 0; i < this._size.rows; i++) {
			// Row
			const rowChanged = this.#cleanHiddenSinglesDirection(i, 'row')
			changed = changed || rowChanged

			// Col
			const colChanged = this.#cleanHiddenSinglesDirection(i, 'col')
			changed = changed || colChanged
		}

		return changed
	}

	/**
	 * Looks for the hidden singles of a row or a column: a value that only one cell of the line
	 * can hold. That cell gets this value, even if it has other candidates.
	 * A value that no cell can hold is a contradiction.
	 *
	 * @param lineIndex - the index of the row or of the column
	 * @param direction - `row` or `col`
	 * @returns true if a mask changed
	 * @throws UnsolvableError if a value of the line is a candidate of no cell
	 */
	#cleanHiddenSinglesDirection(lineIndex: number, direction: 'col' | 'row'): boolean {
		let changed = false
		let once = 0
		let twice = 0

		const forEachInLine = direction === 'col'
			? forEachInColumn
			: forEachInRow

		forEachInLine(this._candidates, lineIndex, (mask) => {
			twice = bits.union(twice, bits.intersection(once, mask))
			once = bits.union(once, mask)
		})

		if (bits.count(once) !== this._size.rows) throw new UnsolvableError({
			row: direction === 'col' ? 0 : lineIndex,
			col: direction === 'col' ? lineIndex : 0
		})

		const values = bits.values(bits.difference(once, twice))

		for (const single of values) {
			forEachInLine(this._candidates, lineIndex, (mask, row, col) => {
				if (bits.has(mask, single)) {
					const localChange = this.#updateMask(row, col, bits.bit(single))
					changed = changed || localChange
				}
			})
		}

		return changed
	}


	/**
	 * Looks for the naked subsets of every row and every column.
	 *
	 * @returns true if a mask changed
	 */
	#cleanSubsets(): boolean {
		let changed = false
		for (let i = 0; i < this._size.rows; i++) {
			const colChange = this.#cleanSubsetsDirection(i, 'col')
			const rowChange = this.#cleanSubsetsDirection(i, 'row')

			changed = changed || colChange || rowChange
		}

		return changed
	}

	/**
	 * Looks for the naked subsets of a row or a column: n cells that share the same mask of n
	 * candidates. These values can only be in these cells, so they are removed from the other cells.
	 * More cells than candidates in the same mask is a contradiction.
	 * The cells with a single value and the cells with every candidate are ignored.
	 *
	 * @param lineIndex - the index of the row or of the column
	 * @param direction - `row` or `col`
	 * @returns true if a mask changed
	 * @throws UnsolvableError if more cells than candidates share the same mask
	 */
	#cleanSubsetsDirection(lineIndex: number, direction: 'col' | 'row'): boolean {
		let changed = false

		// List of indices to handle in this "line" (row or col).
		let indices = bits.full(this._size.rows)

		const isCol = direction === 'col'

		for (const bitIndex of bits.values(indices)) {
			// Next cell to handle
			if (!bits.has(indices, bitIndex)) continue
			indices = bits.remove(indices, bitIndex)

			const mask = isCol
				? this.#getMaskAt(bitIndex - 1, lineIndex)
				: this.#getMaskAt(lineIndex, bitIndex - 1)
			if (bits.isSingle(mask) || bits.count(mask) === this._size.rows) continue

			// Search for other mask with the same value.
			let sameMaskCount = 0

			for (const nextBitIndex of bits.values(indices)) {
				const nextMask = isCol
					? this.#getMaskAt(nextBitIndex - 1, lineIndex)
					: this.#getMaskAt(lineIndex, nextBitIndex - 1)

				if (bits.isSingle(nextMask) || bits.count(nextMask) === this._size.rows) {
					// Remove from the indices as it's no need to check this one too.
					indices = bits.remove(indices, nextBitIndex)
					continue
				}

				if (nextMask === mask) {
					// We have found similar mask
					indices = bits.remove(indices, nextBitIndex)
					sameMaskCount++
				}
			}

			if (sameMaskCount === 0) continue

			// Add the original cell to the counter.
			sameMaskCount++

			// Compare the masks.
			const maskCount = bits.count(mask)
			if (sameMaskCount > maskCount) {
				throw new UnsolvableError({
					row: isCol ? bitIndex - 1 : lineIndex,
					col: isCol ? lineIndex : bitIndex - 1
				})
			}

			// nothing to do - too many cells with the same values.
			if (sameMaskCount < maskCount) continue

			// sameMaskCount === maskCount => remove to every other cells this mask.
			for (const lowestIndex of bits.values(bits.full(this._size.rows))) {

				const cleanMask = isCol
					? this.#getMaskAt(lowestIndex - 1, lineIndex)
					: this.#getMaskAt(lineIndex, lowestIndex - 1)

				if (cleanMask !== mask) {
					const maskChanged = this.#updateMask(
						isCol ? lowestIndex - 1 : lineIndex,
						isCol ? lineIndex : lowestIndex - 1,
						bits.difference(cleanMask, mask))

					changed = changed || maskChanged
				}
			}
		}

		return changed
	}

	// ---------------------------------------------------------------------------
	// Resolution check
	// ---------------------------------------------------------------------------

	/**
	 * Checks the sign between a cell and its bottom or right neighbour, when both have a single value.
	 *
	 * @param row - the row of the cell
	 * @param col - the column of the cell
	 * @param direction - `col` for the cell below, `row` for the cell on the right
	 * @returns true if there is no sign, or if the sign is respected
	 */
	#checkInequality(row: number, col: number, direction: 'col' | 'row'): boolean {
		const inequality = direction === 'col'
			? this.#inequalities.bottom[row][col]
			: this.#inequalities.right[row][col]

		if (inequality === null) return true
		const sideRow = direction === 'col' ? row + 1 : row
		const sideCol = direction === 'col' ? col : col + 1

		const higher = inequality === '>'
			? bits.lowest(this._candidates[row][col])
			: bits.lowest(this._candidates[sideRow][sideCol])

		const lower = inequality === '>'
			? bits.lowest(this._candidates[sideRow][sideCol])
			: bits.lowest(this._candidates[row][col])

		if (higher === null || lower === null) return true

		return higher > lower
	}

	// ---------------------------------------------------------------------------
	// Candidates
	// ---------------------------------------------------------------------------

	/**
	 * Sets the candidates of every cell, and resets the singles (stack and counter) and
	 * the resolution state of the inequalities. Used for the first grid and for every restored grid.
	 *
	 * @param callback - gives the mask of a cell
	 * @param pushSingles - true to stack the cells that already have a single value
	 */
	#initGrid(callback: (row: number, col: number) => number, pushSingles: boolean) {
		this.#singlesStack = []
		this.#counter.singles = 0

		// Initialize the candidates
		this._candidates = createGrid(this._size,
			(row, col) => {
				const mask = callback(row, col)
				if (mask !== 0 && bits.isSingle(mask)) {
					this.#counter.singles++
					if (pushSingles) {
						this.#singlesStack.push({
							row,
							col,
							value: bits.single(mask)
						})
					}
				}

				return mask
			}
		)

		// Initialize the inequalities
		this.#flatInequalities.forEach(item => {
			const highest = this._candidates[item.greater.row][item.greater.col]
			const lowest = this._candidates[item.smaller.row][item.smaller.col]

			item.isResolved = false
			if (bits.isSingle(lowest) && bits.isSingle(highest)) {
				item.isResolved = bits.single(highest) > bits.single(lowest)
			}
		})
	}

	/**
	 * Reads the candidates of a cell.
	 *
	 * @param row - the row of the cell
	 * @param col - the column of the cell
	 * @returns the mask of the candidates
	 */
	#getMaskAt(row: number, col: number): number {
		return this._candidates[row][col]
	}

	/**
	 * Replaces the candidates of a cell. A cell that gets a single value is stacked, and counted,
	 * so that its value is removed from its row and its column. Before the first guess, it is also recorded
	 * as a deduction (with the option `trackDeductions`).
	 *
	 * @param row - the row of the cell
	 * @param col - the column of the cell
	 * @param mask - the new mask of candidates
	 * @returns true if the mask changed
	 * @throws UnsolvableError if the mask is empty
	 */
	#updateMask(row: number, col: number, mask: number): boolean {
		if (mask === 0) throw new UnsolvableError({row, col})
		if (mask === this._candidates[row][col]) return false

		this._candidates[row][col] = mask

		if (bits.isSingle(mask)) {
			const value = bits.single(mask)
			this.#singlesStack.push({row, col, value})
			this.#counter.singles++
			if (this._config.trackDeductions && this._guesses === 0) {
				this._deductions.push({row, col, value, technique: this._technique})
			}
		}

		return true
	}
}
