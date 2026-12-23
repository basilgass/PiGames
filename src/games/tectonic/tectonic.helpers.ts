import {forEach2D, getConnectedCells} from "../../helpers/grid"
import type {RowCol} from "../../core/types/game.types"

/**
 * Counts the cells of each region. It is a pure function, shared by the game, the solver and the generator.
 *
 * The grid is read as it comes: its shape and its identifiers are not checked (the validation of the puzzle does it),
 * so any number is counted as a region, a wrong one included.
 *
 * @param regions - the region of each cell, by row then by column
 * @returns the number of cells of each region, by identifier; a region that is not in the grid is not in the map, and an
 * empty grid gives an empty map
 */
export function getRegionSizes(regions: number[][]): Map<number, number> {
	const map = new Map<number, number>()
	forEach2D(regions, region => {
		const size = map.get(region) ?? 0
		map.set(region, size + 1)
	})

	return map
}

/**
 * Tells if the region of a cell is in one piece: every cell of the region can be reached from that cell by going from a
 * cell to the next one on one of its four sides (the diagonals do not connect).
 *
 * The grid is read as it comes: it must be rectangular, and the cell must be inside it.
 *
 * @param regions - the region of each cell, by row then by column
 * @param targetSize - the number of cells of the region, as given by `getRegionSizes` for the same grid: the caller works
 * it out once when it checks many regions
 * @param row - the row of a cell of the region
 * @param col - the column of a cell of the region
 * @returns true when the region of the cell is in one piece; the answer is the same for any cell of the region
 */
export function isRegionConnected(regions: number[][], targetSize: number, row: number, col: number): boolean {
	const connectedCells = getConnectedCells(regions, row, col)

	return connectedCells.length === targetSize
}

/**
 * Sorts the regions of a grid in two lists: the ones that are in one piece, and the ones that are not. The sizes are
 * worked out once, and each region is checked once, from the first of its cells.
 *
 * The grid is read as it comes: it must be rectangular (see `isRegionConnected`).
 *
 * @param regions - the region of each cell, by row then by column
 * @returns the identifiers of the regions in one piece, and of the regions in several pieces, each list in increasing
 * order and without repeats; both are empty for an empty grid
 */
export function areRegionsConnected(regions: number[][]): { connected: number[], disconnected: number[] } {
	const connected: number[] = []
	const disconnected: number[] = []

	const sizes = getRegionSizes(regions)
	const visited: number[] = []

	forEach2D(regions, (region, row, col) => {
		if (visited.indexOf(region) !== -1) return

		visited.push(region)
		// The region comes from the grid itself, so it has a size.
		if (isRegionConnected(regions, sizes.get(region)!, row, col)) {
			connected.push(region)
		} else {
			disconnected.push(region)
		}
	})

	connected.sort((a, b) => a - b)
	disconnected.sort((a, b) => a - b)

	return {connected, disconnected}
}

/**
 * Lists the cells of a region, in reading order (row by row, from left to right). The pieces of a region that is not in
 * one piece are all listed.
 *
 * The grid is read as it comes: its shape and its identifiers are not checked (the validation of the puzzle does it).
 *
 * @param regions - the region of each cell, by row then by column
 * @param targetRegion - the number of the region
 * @returns the cells of the region; the list is empty when no cell has this number, and for an empty grid
 */
export function getRegionCells(regions: number[][], targetRegion: number): RowCol[] {
	const cells: RowCol[] = []
	forEach2D(regions, (region, row, col) => {
		if (region === targetRegion) cells.push({row, col})
	})

	return cells
}

/**
 * Lists the cells that touch a cell, inside the grid: the four cells of its sides, and with `withDiagonals` the four
 * cells of its corners too. A cell on a side or in a corner of the grid has fewer neighbours, and the cell itself is
 * never in the list. The order of the list is not part of the contract.
 *
 * Only the shape of the grid is read, never its values. The grid can be a rectangle, with rows of the same length, and the
 * cell must be inside it.
 *
 * @param grid - any grid, read for its number of rows and for the length of each row
 * @param row - the row of the cell, starting at 0
 * @param col - the column of the cell, starting at 0
 * @param withDiagonals - true to count the cells that touch by a corner; false (the default) for the sides only
 * @returns the neighbours: from 0 (a grid of one cell) to 4, or to 8 with the diagonals
 */
export function getNeighbourCells(grid: number[][], row: number, col: number, withDiagonals = false): RowCol[] {
	const cells: RowCol[] = []

	// Orthogonal
	cells.push({row: row - 1, col: col})
	cells.push({row: row + 1, col: col})
	cells.push({row: row, col: col - 1})
	cells.push({row: row, col: col + 1})

	// Diagonal
	if (withDiagonals) {
		cells.push({row: row - 1, col: col - 1})
		cells.push({row: row - 1, col: col + 1})
		cells.push({row: row + 1, col: col - 1})
		cells.push({row: row + 1, col: col + 1})
	}

	return cells.filter(({row, col}) => {
		if (row < 0 || col < 0) return false
		if (row >= grid.length) return false
		if (col >= grid[row].length) return false

		return true
	})
}

/**
 * Lists the regions that touch a region by a side: a region that has a cell next to a cell of the region (above, below,
 * on the left or on the right). Two regions that meet only at a corner are not adjacent.
 *
 * The grid is read as it comes: it must be rectangular. The pieces of a region that is not in one piece are all looked at.
 *
 * @param regions - the region of each cell, by row then by column
 * @param region - the number of the region
 * @returns the numbers of the adjacent regions, in increasing order and without repeats; the region itself is never in
 * the list. The list is empty when the grid is made of one region, and when no cell has this number
 */
export function getAdjacentRegions(regions: number[][], region: number): number[] {
	const arr: number[] = []

	const cells = getRegionCells(regions, region)

	cells.forEach(cell => {
		getNeighbourCells(regions, cell.row, cell.col).forEach(({row, col}) => {
			const neighbourRegion = regions[row][col]
			if (neighbourRegion===region || arr.includes(neighbourRegion)) return

			arr.push(neighbourRegion)
		})

	})
	arr.sort((a, b) => a - b)
	return arr
}