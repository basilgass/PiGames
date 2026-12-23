import type {GridSize, RowCol} from "../../core/types/game.types"
import {createGrid, find2D, forEach2D} from "../grid"
import {getNeighbourCells, getRegionSizes} from "../../games/tectonic/tectonic.helpers"
import {randomItem, shuffleWeighted} from "../HelpersFunction"

/**
 * What a cell that could join a region gains for each cell of the region that it touches, beyond the first one: it
 * fills a notch, and the region stays compact. It is much more than the number of free neighbours of the cell (0 to 3),
 * so the compactness comes before it.
 */
const COMPACT_BONUS = 7

/**
 * What a cell that could join a region costs when the region is a straight line (a row or a column of two cells or
 * more) and the cell prolongs it: the regions bend. It comes before everything else.
 */
const LINE_PENALTY = 15

/**
 * Cuts a grid into regions, at random: the number of the region of every cell. Every region is in one piece (its cells
 * touch by a side), has at most `maxRegionSize` cells, and the numbers go from 1 to the number of regions with no gap.
 *
 * The regions are made one after the other:
 * 1. **The first cell** is a cell that is still free and that has the fewest free neighbours (by a side), chosen at
 * random among them: the corners and the borders come first, so that a cell is rarely left alone.
 * 2. **The size** is drawn between 2 and `maxRegionSize`: `maxRegionSize` in 60 % of the regions, one cell less in 25 %,
 * and the other sizes share the remaining 15 %. Regions that are almost all of the greatest size are the ones that the
 * rules allow (four cells that touch each other need four different values).
 * 3. **The region grows**, one cell at a time, among the free cells that touch it. The cell with the lowest score wins,
 * at random among equal scores: the number of its own free neighbours, minus `COMPACT_BONUS` for each other cell of the
 * region that it touches, plus `LINE_PENALTY` when it prolongs a region that is a straight line. Measured, less than 1 %
 * of the regions of three cells or more are a straight line (10 to 30 % without the penalty), and the grids that have a
 * solution are four to thirty times more frequent than with the number of free neighbours alone.
 *
 * Then, without `allowSingletons`, the regions of one cell join a neighbour (see `cleanSingletons`), and the grid must
 * pass the test of the squares of four cells (see `check2x2region`).
 *
 * The answer is `null` when no grid came out: a cell that is alone has no room in its neighbours, or a square of four
 * cells cannot hold four different values. It is not an error, the caller draws again. About a half of the grids of
 * 12x12 with regions of 5 cells at most are given, and most of the other ones.
 *
 * @param size - the number of rows and of columns of the grid
 * @param maxRegionSize - the greatest number of cells of a region, from 4 (a region of 4 cells is the smallest that
 * holds the four different values of a square); the game accepts 5 to 9
 * @param allowSingletons - false to join every region of one cell to a neighbour region
 * @returns the number of the region of every cell, by row then by column, or `null`
 */
export function generateRegions(size: GridSize, maxRegionSize: number, allowSingletons: boolean): number[][] | null {
	// empty grid for the regions
	let regions = createGrid(size, () => 0)

	// Remaining cells to handle
	let remainingCells = size.rows * size.cols

	// Number of created regions
	let regionId = 0

	// ---------------------------------------------------------------------------
	// Reading the grid
	// ---------------------------------------------------------------------------

	/** Is the cell inside the grid and not yet in a region? */
	const isCellFree = (row: number, col: number) => {
		if (row < 0 || row >= size.rows) return false
		if (col < 0 || col >= size.cols) return false

		return regions[row][col] === 0
	}

	/** The cells that touch a cell by a side, that are still free. */
	const freeNeighbourCells = (row: number, col: number): RowCol[] => {
		return getNeighbourCells(regions, row, col).filter(cell => isCellFree(cell.row, cell.col))
	}

	const countFreeNeighbours = (row: number, col: number) => freeNeighbourCells(row, col).length

	// ---------------------------------------------------------------------------
	// The first cell and the size of a region
	// ---------------------------------------------------------------------------

	/** A free cell that has the fewest free neighbours, chosen at random among the ones that tie. */
	const mostConstrainedCell = (): RowCol => {
		let cells: RowCol[] = []
		let minNeighbours = 5
		forEach2D(regions, (value, row, col) => {
			if (value !== 0) return

			const n = countFreeNeighbours(row, col)
			if (n < minNeighbours) {
				cells = []
				minNeighbours = n
			}

			if (n === minNeighbours) cells.push({row, col})
		})

		if (cells.length === 0) {
			throw new Error('No cell available, but not all have a region !')
		}

		return randomItem(cells)
	}

	/** The size of the next region, from 2 to `maxRegionSize`: mostly the greatest sizes. */
	const computeRegionSize = (): number => {
		const sizes = Array.from({length: maxRegionSize - 1})
			.map((_, index) => index + 2)

		return shuffleWeighted(sizes, (s) => {
			if (s === maxRegionSize) return 0.6
			if (s === maxRegionSize - 1) return 0.25

			return 0.15 / (maxRegionSize - 3)
		})[0]
	}

	// ---------------------------------------------------------------------------
	// The growth of a region
	// ---------------------------------------------------------------------------

	/**
	 * Makes a region of `targetSize` cells that starts at `cell`, or fewer when there is no free cell next to it any more.
	 * Every cell that is added is marked in `regions`.
	 */
	const growRegion = (cell: RowCol, targetSize: number): RowCol[] => {
		// Counter
		regionId++
		remainingCells--

		// Cells in this region
		const cellsInRegion: RowCol[] = []

		// Mark the cell
		regions[cell.row][cell.col] = regionId
		cellsInRegion.push({...cell})

		while (cellsInRegion.length < targetSize) {
			// Search the next cell
			// The cell is a free neighbour cell from any cell in the region.
			// `adj` is the number of cells of the region that it touches.
			const cells = new Map<string, { cell: RowCol, free: number, adj: number, score: number }>()

			// Go through each cells and get the free neighbours.
			cellsInRegion.forEach(regionCell => {
				freeNeighbourCells(regionCell.row, regionCell.col).forEach(neighbour => {
					// Map key
					const key = `${neighbour.row},${neighbour.col}`

					// Number of adjacents
					const adj = cells.has(key) ? cells.get(key)!.adj + 1 : 1

					cells.set(key, {cell: neighbour, free: 0, adj, score: 0})
				})
			})

			// No candidate anymore - exit the while...loop
			if (cells.size === 0) break

			// A region of two cells or more that is all in one row (or in one column) is a straight line.
			const isRowLine = cellsInRegion.length > 1 && cellsInRegion.every(cell => cell.row === cellsInRegion[0].row)
			const isColLine = cellsInRegion.length > 1 && cellsInRegion.every(cell => cell.col === cellsInRegion[0].col)

			// The score of every candidate: the lowest one wins.
			for (const candidate of cells.values()) {
				candidate.free = countFreeNeighbours(candidate.cell.row, candidate.cell.col)
				candidate.score = candidate.free - COMPACT_BONUS * (candidate.adj - 1)
					+ (isRowLine && candidate.cell.row === cellsInRegion[0].row ? LINE_PENALTY : 0)
					+ (isColLine && candidate.cell.col === cellsInRegion[0].col ? LINE_PENALTY : 0)
			}

			// Next cell found: at random among the lowest scores.
			let candidates: RowCol[] = []
			let minScore = Infinity
			for (const item of cells.values()) {
				if (item.score < minScore) {
					minScore = item.score
					candidates = []
				}

				if (minScore === item.score) candidates.push(item.cell)
			}

			const nextCell = randomItem(candidates)

			// Mark the cell
			regions[nextCell.row][nextCell.col] = regionId
			cellsInRegion.push({...nextCell})
			remainingCells--
		}

		return cellsInRegion
	}

	// ---------------------------------------------------------------------------
	// The regions
	// ---------------------------------------------------------------------------

	while (remainingCells > 0) {
		const cell = mostConstrainedCell()
		const regSize = computeRegionSize()
		growRegion(cell, regSize)
	}

	// Without singletons, every region of one cell joins a neighbour region.
	if (!allowSingletons) {
		const cleaned = cleanSingletons(regions, maxRegionSize)
		if (cleaned === null) return null
		regions = cleaned
	}

	// Check 2x2 regions
	if (!check2x2region(regions)) return null

	return regions
}

/**
 * Joins every region of one cell to a region that touches it, so that no region has one cell left. A cell joins the
 * smallest of the regions around it (at random among the ones that tie), and the sizes are counted again after every
 * join: a region never goes above `maxRegionSize`. At the end, the regions are numbered again from 1, in the order of
 * the grid, so that the numbers have no gap.
 *
 * **The grid that is given is changed**, and it is the one that is returned. When the function gives `null`, the grid is
 * left half joined and must be dropped.
 *
 * @param regions - the region of every cell, by row then by column
 * @param maxRegionSize - the greatest number of cells of a region
 * @returns the same grid, without region of one cell, or `null` when a cell has no room in the regions around it (they
 * all have `maxRegionSize` cells, or it has no neighbour)
 */
export function cleanSingletons(regions: number[][], maxRegionSize: number): number[][] | null {
	const sizes = getRegionSizes(regions)
	for (const [region, regionSize] of sizes) {
		if (regionSize !== 1) continue

		// Get the cell
		const singleton = find2D(regions, value => value === region)!
		const neighbours = getNeighbourCells(regions, singleton.row, singleton.col)
		let minRegionSize = Infinity
		let minRegionIndices: number[] = []

		neighbours.forEach(neighbour => {
			const neighbourRegion = regions[neighbour.row][neighbour.col]
			const s = sizes.get(neighbourRegion)!
			if (s < minRegionSize) {
				minRegionSize = s
				minRegionIndices = [neighbourRegion]
			} else if (s === minRegionSize) {
				minRegionIndices.push(neighbourRegion)
			}
		})

		// The singleton is surrounded by cells already the max size.
		if (minRegionSize >= maxRegionSize) return null

		// append to the cell with the smallest size.
		const targetRegion = randomItem(minRegionIndices)
		const targetSize = sizes.get(targetRegion)!
		regions[singleton.row][singleton.col] = targetRegion

		// Increase the target region by one.
		sizes.set(targetRegion, targetSize + 1)
		sizes.delete(region)
	}

	// rename regions to have contiguous regions id
	const regionMap = new Map<number, number>()
	let id = 1
	forEach2D(regions, (region, row, col) => {
		if (!regionMap.has(region)) {
			regionMap.set(region, id)
			id++
		}

		regions[row][col] = regionMap.get(region)!
	})

	return regions
}

/**
 * Tells if every square of four cells (2 rows by 2 columns) of the grid can hold four different values. The four cells of
 * a square touch each other, so they need four different values, and a cell holds at most the size of its region: with
 * the four sizes in increasing order, the first must be at least 1, the second at least 2, the third at least 3 and the
 * fourth at least 4. A square that has two cells of the same region counts the size of that region twice.
 *
 * It is a necessary condition, not a sufficient one: a grid that passes may still have no solution, and the solver is the
 * one to tell. It is cheap (one pass on the grid) and removes most of the impossible grids before the search.
 *
 * @param regions - the region of every cell, by row then by column
 * @returns true when no square is impossible; always true for a grid of one row or of one column, and for an empty grid
 */
export function check2x2region(regions: number[][]): boolean {
	const sizes = getRegionSizes(regions)

	for (let row = 0; row < regions.length - 1; row++) {
		for (let col = 0; col < regions[row].length - 1; col++) {
			const group = [
				sizes.get(regions[row][col])!,
				sizes.get(regions[row + 1][col])!,
				sizes.get(regions[row][col + 1])!,
				sizes.get(regions[row + 1][col + 1])!
			]
			group.sort((a, b) => a - b)

			if (group.some((r, i) => r < i + 1)) return false
		}
	}

	return true
}
