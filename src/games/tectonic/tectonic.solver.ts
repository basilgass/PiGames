import type {TectonicConfig, TectonicDeductionTechnique, TectonicPuzzle} from "./tectonic.types"
import type {SolveLevel, SolverResult} from "../../core/types/solver.types"
import {GridSearch} from "../../core/game.search"
import type {RowCol} from "../../core/types/game.types"
import {bits} from "../../helpers/bits"
import {getNeighbourCells, getRegionCells, getRegionSizes} from "./tectonic.helpers"
import {createGrid, every2D, forEach2D} from "../../helpers/grid"
import {UnsolvableError} from "../../core/game.errors"

/**
 * Tectonic Solver - using bit masks and backtracking.
 *
 * The search is complete unless the options say otherwise: the answer says whether the puzzle has exactly one
 * solution, and `unique` is never true when the search stopped early (`maxGuesses` is 0, or reached). Called
 * alone, the solver has no limit of guesses by default.
 *
 * The solver reads the regions and the size of the biggest region from the puzzle: `maxRegionSize` and
 * `allowSingletons` are options of the generator, and they are not used here.
 *
 * @param puzzle - the puzzle to solve; it is never modified
 * @param config - the options of the search (see `TectonicConfig`): `neighbours`, `subsets`, `maxGuesses`,
 * `trackDeductions`
 * @returns the answer of the solver: a solution, its uniqueness, where the puzzle is ambiguous, the deductions, the
 * number of guesses that the search needed and the level of the puzzle
 */
export function solveTectonic(puzzle: TectonicPuzzle, config?: Partial<TectonicConfig>): SolverResult<TectonicDeductionTechnique> {
	return new TectonicSearch(puzzle, config).run()
}

/**
 * One search of the solutions of a Tectonic puzzle (see `GridSearch` for the search itself).
 *
 * The candidates of each cell are a bit mask of the values 1 to n (bit `v` is set when the value `v` is still
 * possible), where n is the number of cells of the region of the cell. The search keeps nothing else that changes:
 * the regions and the cells that touch each other are read once from the puzzle, and what a cell sees of the others
 * is read from the candidates at each step. Going back to a stacked grid needs no other work.
 *
 * The grid is reduced by logic, level after level, as long as something changes:
 * - level 1: `single` (the values of the cells that are solved are removed from the cells of their region and from the
 * cells that touch them) and `hidden single` (a value that only one cell of a region can hold);
 * - level 2, with the option `neighbours`: `neighbour` (a cell that touches every place of a value in a region cannot
 * hold it);
 * - level 3, with the option `subsets`: `subset` (cells of a region that share the same candidates).
 *
 * When stuck, the cell with the fewest candidates is guessed.
 */
class TectonicSearch extends GridSearch<TectonicDeductionTechnique, TectonicConfig> {

	/** The region of every cell, by row then by column. */
	#regions: number[][] = []
	/** The number of cells of each region, by region number. */
	#sizes: Map<number, number>
	/** The number of cells of the biggest region: it is also the greatest value of the puzzle. */
	#maxRegionSize = 0
	/**
	 * For every cell: the cells that touch it (by a side or by a corner, inside the grid), and the cells of its region
	 * (the cell itself included). The lists never change during the search.
	 */
	#relatedCells: { neighbours: RowCol[], region: RowCol[] }[][] = []
	/** The cells of each region, by region number, in reading order. */
	#regionCells = new Map<number, RowCol[]>()

	/**
	 * @param puzzle - the puzzle to solve
	 * @param config - the options of the search; the missing ones take their default value
	 */
	constructor(puzzle: TectonicPuzzle, config?: Partial<TectonicConfig>) {
		super({rows: puzzle.rows, cols: puzzle.cols}, puzzle.givens, Object.assign(
			{}, {
				maxRegionSize: 5,
				allowSingletons: true,
				neighbours: true,
				subsets: true,
				maxGuesses: Infinity,
				trackDeductions: false
			}, config))

		this.#regions = puzzle.regions
		this.#sizes = getRegionSizes(puzzle.regions)

		for (const region of this.#sizes.keys()) {
			this.#regionCells.set(region, getRegionCells(this.#regions, region))
		}

		this.#relatedCells = createGrid({rows: puzzle.rows, cols: puzzle.cols}, (row, col) => {
			return {
				neighbours: getNeighbourCells(this.#regions, row, col, true),
				region: this.#regionCells.get(this.#regions[row][col])!
			}
		})

		this.#maxRegionSize = Math.max(...this.#sizes.values())
	}

	// ---------------------------------------------------------------------------
	// Hooks of the search
	// ---------------------------------------------------------------------------

	/**
	 * An empty cell can be every value from 1 to the size of the biggest region. `#cleanSingle` reduces it to the size
	 * of its own region.
	 *
	 * @returns the mask
	 */
	protected override _fullMask(): number {
		return bits.full(this.#maxRegionSize)
	}

	/** Sets the first grid. The cells that are solved from the start need no stack: `#cleanSingle` reads them. */
	protected override _initialize(grid: number[][]): void {
		this._technique = 'single'

		this.#initGrid(grid)
	}

	/**
	 * The logic of Tectonic: `single` and `hidden single` first, then `neighbour` when the option `neighbours` is on,
	 * then `subset` when the option `subsets` is on.
	 *
	 * @returns the levels of the logic
	 */
	protected override _levels(): SolveLevel<TectonicDeductionTechnique, TectonicConfig>[] {
		return [
			{
				steps: [
					{
						technique: 'single',
						run: () => this.#cleanSingle()
					},
					{
						technique: 'hidden single',
						run: () => this.#cleanHiddenSingles()
					}
				]
			},
			{
				enabledBy: 'neighbours',
				steps: [
					{
						technique: 'neighbour',
						run: () => this.#cleanNeighbours()
					}
				]
			},
			{
				enabledBy: 'subsets',
				steps: [
					{
						technique: 'subset',
						run: () => this.#cleanSubsets()
					},
				]
			}
		]
	}

	/**
	 * Checks that the grid is resolved: every cell has a single value. The rules need no check here, as a value that
	 * breaks one has been removed from the cell by `#cleanSingle`, and an empty mask is a contradiction.
	 *
	 * @returns true if the grid is resolved
	 */
	protected override _isResolved(): boolean {
		return every2D(this._candidates, mask => bits.isSingle(mask))
	}

	/**
	 * Chooses the cell to guess: the first cell, in reading order, that has the fewest candidates (more than one).
	 *
	 * @returns the cell, or `null` when every cell has a single value
	 */
	protected override _chooseGuessCell(): RowCol | null {
		// Search for the cells with the smaller number of candidates (but not unique).
		let cell: RowCol = {row: -1, col: -1}
		let count: number = this.#maxRegionSize + 1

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
	 * Sets the grid again from a stacked grid, and makes the guess. The next `#cleanSingle` removes the value of the
	 * guess from the cells that see the cell: a guess that breaks a rule is found there.
	 *
	 * @param grid - the grid that was stacked
	 * @param row - the row of the guessed cell
	 * @param col - the column of the guessed cell
	 * @param value - the value of the guess
	 */
	protected override _restoreGrid(grid: number[][], row: number, col: number, value: number): void {
		this.#initGrid(grid)

		this.#updateMask(row, col, bits.bit(value))
	}

	/**
	 * The level of Tectonic, from 0 to 5. With a guess, it is the number of guesses plus 2 (up to 5), so a guess is
	 * always above the logic. Without a guess, it is 0 when the first level is enough, plus 1 when the technique
	 * `neighbour` was needed, plus 1 when the technique `subset` was needed.
	 *
	 * @returns the level
	 */
	protected override _rating(): number {
		if (this._guesses >= 1) return Math.min(this._guesses + 2, 5)

		const neighbour = this._techniqueCounts.get('neighbour') ? 1 : 0
		const subset = this._techniqueCounts.get('subset') ? 1 : 0

		return neighbour + subset
	}

	// ---------------------------------------------------------------------------
	// Logic
	// ---------------------------------------------------------------------------

	/**
	 * Looks for the singles of every cell: the cell is reduced to the values of its region (1 to the size of the
	 * region), without the values of the cells that are solved and that touch it or share its region. A cell that is
	 * solved is checked the same way: a rule that is broken leaves it with an empty mask.
	 *
	 * @returns true if a mask changed
	 * @throws UnsolvableError if a cell has no value left
	 */
	#cleanSingle(): boolean {
		let changed = false

		forEach2D(this._candidates, (mask, row, col) => {
			// region id
			const region = this.#regions[row][col]
			// region size
			const size = this.#sizes.get(region)!

			// restricted mask to the region size.
			let newMask = bits.intersection(bits.full(size), mask)

			// Get the related cells that are singles.
			let relatedMask = 0
			for (const {row: r, col: c} of this.#relatedCells[row][col].neighbours) {
				if (bits.isSingle(this._candidates[r][c])) relatedMask = bits.union(relatedMask, this._candidates[r][c])
			}
			for (const {row: r, col: c} of this.#relatedCells[row][col].region) {
				// The cell itself is in the list of its region: its own value must stay.
				if (
					(row !== r || col !== c) &&
					bits.isSingle(this._candidates[r][c])
				) relatedMask = bits.union(relatedMask, this._candidates[r][c])
			}
			newMask = bits.difference(newMask, relatedMask)

			const localChanged = this.#updateMask(row, col, newMask)
			changed = changed || localChanged
		})

		return changed
	}

	/**
	 * Looks for the hidden singles of every region.
	 *
	 * @returns true if a mask changed
	 * @throws UnsolvableError if a value of a region is a candidate of no cell
	 */
	#cleanHiddenSingles(): boolean {
		let changed = false

		for (const region of this.#sizes.keys()) {
			const localChanged = this.#cleanHiddenSinglesByRegion(region)
			changed = changed || localChanged
		}

		return changed
	}

	/**
	 * Looks for the hidden singles of a region: a value that only one cell of the region can hold. That cell gets this
	 * value, even if it has other candidates. A value that no cell can hold is a contradiction.
	 *
	 * @param region - the number of the region
	 * @returns true if a mask changed
	 * @throws UnsolvableError if a value of the region is a candidate of no cell (the cause is the first cell of the region)
	 */
	#cleanHiddenSinglesByRegion(region: number): boolean {
		let changed = false
		let once = 0
		let twice = 0

		// The size of the region
		const size = this.#sizes.get(region)!

		// The cells of the region
		const cells = this.#regionCells.get(region)!

		// build the once and twice masks
		for (const xy of cells) {
			const mask = this._candidates[xy.row][xy.col]
			twice = bits.union(twice, bits.intersection(once, mask))
			once = bits.union(once, mask)
		}

		// not all values can be placed in this region: cause is set to the first cell of the region
		if (bits.count(once) !== size) throw new UnsolvableError(cells[0])

		// remaining values.
		const values = bits.values(bits.difference(once, twice))

		// Place the remaining values.
		for (const single of values) {
			for (const {row, col} of cells) {
				const mask = this._candidates[row][col]
				if (bits.has(mask, single)) {
					const localChange = this.#updateMask(row, col, bits.bit(single))
					changed = changed || localChange
				}
			}

		}

		return changed
	}

	/**
	 * Looks for the neighbours of every region.
	 *
	 * @returns true if a mask changed
	 */
	#cleanNeighbours(): boolean {
		let changed = false

		for (const region of this.#sizes.keys()) {
			const localChanged = this.#cleanNeighboursByRegion(region)
			changed = changed || localChanged
		}

		return changed
	}

	/**
	 * Looks for the neighbours of a region: when every cell of the region that can still hold a value touches the same
	 * cell outside the region, that cell cannot hold the value (one of those cells holds it, and a value is never twice
	 * on cells that touch). A value with one place only is a hidden single, and is left to `#cleanHiddenSinglesByRegion`.
	 *
	 * @param region - the number of the region
	 * @returns true if a mask changed
	 * @throws UnsolvableError if the value is removed from a cell that has no other value
	 */
	#cleanNeighboursByRegion(region: number): boolean {
		let changed = false

		// Cells from the region
		const cells = this.#regionCells.get(region)!
		const size = this.#sizes.get(region)!

		for (let value = 1; value <= size; value++) {
			const cellsWithValue = cells.filter(xy => bits.has(this.#getMaskAt(xy), value))

			// 0 or 1 cell with this value : no need to continue.
			if (cellsWithValue.length <= 1) continue

			// neighbours from the first cell.
			const cellsToClean = this.#relatedCells[cellsWithValue[0].row][cellsWithValue[0].col]
				.neighbours
				.filter(({row, col}) => {
					// The related cell is in the same region.
					if (this.#regions[row][col] === region) return false

					// The related cell does not contain the value
					if (!bits.has(this._candidates[row][col], value)) return false

					// All cells from cellsWithValue must be a neighbour.
					return cellsWithValue.every((cell, index) => {
						if (index === 0) return true // the first cell is, by definition, a neighbour

						return Math.abs(cell.row - row) <= 1 && Math.abs(cell.col - col) <= 1
					})
				})

			cellsToClean.forEach(cell => {
				const localChanged = this.#updateMask(cell.row, cell.col, bits.remove(this._candidates[cell.row][cell.col], value))
				changed = changed || localChanged
			})

		}

		return changed
	}

	/**
	 * Looks for the naked subsets of every region.
	 *
	 * @returns true if a mask changed
	 */
	#cleanSubsets(): boolean {
		let changed = false

		for (const region of this.#sizes.keys()) {
			const localChanged = this.#cleanSubsetsByRegion(region)
			changed = changed || localChanged
		}

		return changed
	}

	/**
	 * Looks for the naked subsets of a region: n cells that share the same mask of n candidates. These values can only
	 * be in these cells, so they are removed from the other cells of the region.
	 * More cells than candidates in the same mask is a contradiction.
	 * The cells with a single value and the cells with every candidate are ignored.
	 *
	 * @param region - the number of the region
	 * @returns true if a mask changed
	 * @throws UnsolvableError if more cells than candidates share the same mask (the cause is the first cell of the region)
	 */
	#cleanSubsetsByRegion(region: number): boolean {
		let changed = false

		// Cells from the region
		const cells = this.#regionCells.get(region)!
		const size = this.#sizes.get(region)!
		let indices = bits.full(size)

		for (const bitIndex of bits.values(indices)) {
			// Next cell to handle
			if (!bits.has(indices, bitIndex)) continue
			indices = bits.remove(indices, bitIndex)

			// Get the mask of the cell
			const mask = this.#getMaskAt(cells[bitIndex - 1])
			// The mask is single or "full" => no information can be used
			if (bits.isSingle(mask) || bits.count(mask) === size) continue

			// Search for other mask with the same value.
			let sameMaskCount = 0

			for (const nextBitIndex of bits.values(indices)) {
				const nextMask = this.#getMaskAt(cells[nextBitIndex - 1])

				if (bits.isSingle(nextMask) || bits.count(nextMask) === size) {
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
			if (sameMaskCount > maskCount) throw new UnsolvableError(cells[0])

			// nothing to do - too many cells with the same values.
			if (sameMaskCount < maskCount) continue

			// sameMaskCount === maskCount => remove this mask from every other cell.
			for (const lowestIndex of bits.values(bits.full(size))) {

				const cleanMask = this.#getMaskAt(cells[lowestIndex - 1])

				if (cleanMask !== mask) {
					const {row, col} = cells[lowestIndex - 1]
					const maskChanged = this.#updateMask(row, col, bits.difference(cleanMask, mask))

					changed = changed || maskChanged
				}
			}
		}

		return changed
	}

	// ---------------------------------------------------------------------------
	// Candidates
	// ---------------------------------------------------------------------------

	/**
	 * Sets the current grid from a grid of masks. The masks are copied, so the grid that was given can go back on the
	 * stack unchanged.
	 *
	 * @param grid - the mask of every cell
	 */
	#initGrid(grid: number[][]) {
		// Build the candidate masks
		this._candidates = createGrid(this._size, (row, col) => {
			return grid[row][col]
		})
	}

	/**
	 * Keeps in a cell only the candidates that are in `mask`. When the cell gets a single value, the cell is recorded as a
	 * deduction (with the option `trackDeductions`, until the first guess).
	 *
	 * @param row - the row of the cell
	 * @param col - the column of the cell
	 * @param mask - the candidates to keep
	 * @returns true if the mask of the cell changed
	 * @throws UnsolvableError if no candidate is left
	 */
	#updateMask(row: number, col: number, mask: number): boolean {
		const currentMask = this._candidates[row][col]

		// Make the new mask
		const newMask = bits.intersection(currentMask, mask)

		// Same mask
		if (currentMask === newMask) return false

		// Mask is empty => no value possible.
		if (newMask === 0) throw new UnsolvableError({row, col})

		this._candidates[row][col] = newMask

		if (bits.isSingle(newMask)) {
			// The new mask is single
			const value = bits.single(newMask)

			if (this._config.trackDeductions && this._guesses === 0) {
				this._deductions.push({row, col, value, technique: this._technique})
			}
		}

		return true
	}

	/**
	 * Reads the candidates of a cell.
	 *
	 * @param xy - the cell
	 * @returns its mask
	 */
	#getMaskAt(xy: RowCol): number {
		return this._candidates[xy.row][xy.col]
	}
}
