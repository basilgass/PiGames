import {forEach2D, getConnectedCells} from "../../helpers/grid"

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
export function regionSizes(regions: number[][]): Map<number, number> {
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
 * @param targetSize - the number of cells of the region, as given by `regionSizes` for the same grid: the caller works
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

	const sizes = regionSizes(regions)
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