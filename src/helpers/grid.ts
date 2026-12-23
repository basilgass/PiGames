import type {CellDiagonalDirection, CellDirection, GridSize, RowCol} from "../core/types/game.types"
import {bits} from "./bits"

/** A grid that a function reads and does not change: an array of rows, each row an array of values. */
type ReadonlyGrid<T> = readonly (readonly T[])[]

// ---------------------------------------------------------------------------
// Building and checking a grid
// ---------------------------------------------------------------------------

/**
 * Builds a grid, with the value that a function gives for every cell. The grid is not always a square: it has
 * `size.rows` rows of `size.cols` cells, and the cells are made row by row, from the top left.
 *
 * @param size - the number of rows and of columns
 * @param callback - receives the row and the column, and gives the value of the cell
 * @returns the new grid
 */
export function createGrid<T>(size: GridSize, callback: (row: number, col: number) => T): T[][] {
	const arr: T[][] = []
	for (let row = 0; row < size.rows; row++) {
		const line: T[] = []
		for (let col = 0; col < size.cols; col++) {
			line.push(callback(row, col))
		}
		arr.push(line)
	}
	return arr
}

/**
 * Tells if a value is a square grid: an array of `size` rows, each row an array of `size` items. The content of the
 * cells is not checked. It is meant for data that come from outside, so a value that is not an array is accepted as
 * a parameter and answers false. For a grid that is not a square, see `isGridOfSize`.
 *
 * @param grid - the value to check
 * @param targetSize - the size that the grid must have; 0 or nothing (the default) accepts any size
 * @returns true when the grid is square, and has the size asked
 */
export function isGridSquare(grid: unknown[][], targetSize?: number) {
	if (!Array.isArray(grid)) return false

	const size = (targetSize !== undefined && targetSize > 0)
		? targetSize
		: grid.length

	return isGridOfSize(grid, size, size)
}

/**
 * Tells if a value is a grid of `rows` rows, each row an array of `cols` items. The rows and the columns are not
 * interchangeable, and the content of the cells is not checked. It is meant for data that come from outside, so a
 * value that is not an array is accepted as a parameter and answers false. A grid with no row has no column to
 * check: it is a grid of 0 rows, whatever `cols` is.
 *
 * @param grid - the value to check
 * @param rows - the number of rows that the grid must have
 * @param cols - the number of items that every row must have
 * @returns true when the grid has the rows and the columns asked
 */
export function isGridOfSize(grid: unknown[][], rows: number, cols: number) {
	if (!Array.isArray(grid)) return false

	if (rows !== grid.length) return false

	return grid.every(row => Array.isArray(row) && row.length === cols)
}

// ---------------------------------------------------------------------------
// Walking the grid
// ---------------------------------------------------------------------------

/**
 * Calls a function for every cell of a grid, by row then by column.
 *
 * @param grid - the grid
 * @param callback - receives the value, the row, the column and the grid
 */
export function forEach2D<T>(
	grid: ReadonlyGrid<T>,
	callback: (value: T, row: number, col: number, grid: ReadonlyGrid<T>) => void
): void {
	for (let row = 0; row < grid.length; row++) {
		for (let col = 0; col < grid[row].length; col++) {
			callback(grid[row][col], row, col, grid)
		}
	}
}

/**
 * Calls a function for every cell of one row, from left to right.
 *
 * @param grid - the grid
 * @param row - the row
 * @param callback - receives the value, the row, the column and the grid
 * @throws Error if the row does not exist
 */
export function forEachInRow<T>(
	grid: ReadonlyGrid<T>,
	row: number,
	callback: (value: T, row: number, col: number, grid: ReadonlyGrid<T>) => void): void {

	if (grid[row] === undefined) throw new Error(`The row ( ${row} ) is in the correct range.`)
	for (let col = 0; col < grid[row].length; col++) {
		callback(grid[row][col], row, col, grid)
	}
}

/**
 * Calls a function for every cell of one column, from top to bottom.
 *
 * @param grid - the grid
 * @param col - the column
 * @param callback - receives the value, the row, the column and the grid
 * @throws Error if the column does not exist
 */
export function forEachInColumn<T>(
	grid: ReadonlyGrid<T>,
	col: number,
	callback: (value: T, row: number, col: number, grid: ReadonlyGrid<T>) => void): void {
	for (let row = 0; row < grid.length; row++) {
		if (grid[row][col] === undefined) throw new Error(`The col ( ${col} ) is in the correct range.`)
		callback(grid[row][col], row, col, grid)
	}
}

/**
 * Calls a function for every cell that is in the same column or in the same row as a cell: first the column, from
 * top to bottom, then the row, from left to right.
 *
 * @param grid - the grid
 * @param row - the row of the cell
 * @param col - the column of the cell
 * @param callback - receives the value, the row, the column and the grid
 * @param includeSelf - true to call the function for the cell itself too (first); false by default
 */
export function forEachInOrthogonal<T>(
	grid: ReadonlyGrid<T>,
	row: number, col: number,
	callback: (value: T, row: number, col: number, grid: ReadonlyGrid<T>) => void,
	includeSelf?: boolean): void {

	if (includeSelf) callback(grid[row][col], row, col, grid)

	// Work on the column
	for (let i = 0; i < grid.length; i++) {
		if (i === row) continue
		callback(grid[i][col], i, col, grid)
	}

	// Work on the row
	for (let i = 0; i < grid[row].length; i++) {
		if (i === col) continue
		callback(grid[row][i], row, i, grid)
	}
}

/**
 * Builds a new grid of the same shape, from the result of a function applied to every cell.
 *
 * @param grid - the grid
 * @param callback - receives the value, the row, the column and the grid, and gives the new value
 * @returns the new grid
 */
export function map2D<T, U>(
	grid: ReadonlyGrid<T>,
	callback: (value: T, row: number, col: number, grid: ReadonlyGrid<T>) => U
): U[][] {
	return grid.map((line, row) =>
		line.map((value, col) => callback(value, row, col, grid))
	)
}

/** A cell that `filter2D` found: its place and its value. */
export interface TFilter2D<T> {
	/** The row of the cell. */
	row: number,
	/** The column of the cell. */
	col: number,
	/** The value of the cell. */
	value: T
}

/**
 * Looks for the cells of a grid that a function accepts, by row then by column.
 *
 * @param grid - the grid
 * @param callback - receives the value, the row, the column and the grid; true to keep the cell
 * @returns the cells that were kept, with their place
 */
export function filter2D<T>(
	grid: ReadonlyGrid<T>,
	callback: (value: T, row: number, col: number, grid: ReadonlyGrid<T>) => boolean,
): TFilter2D<T>[] {
	const arr: TFilter2D<T>[] = []

	forEach2D(grid, (value, row, col, grid) => {
		if (callback(value, row, col, grid)) arr.push({row, col, value})
	})


	return arr
}

/**
 * Tells if a function accepts every cell of a grid. The search stops at the first cell that is refused.
 *
 * @param grid - the grid
 * @param callback - receives the value, the row, the column and the grid
 * @returns true when every cell is accepted (and for an empty grid)
 */
export function every2D<T>(
	grid: ReadonlyGrid<T>,
	callback: (value: T, row: number, col: number, grid: ReadonlyGrid<T>) => boolean
): boolean {
	for (let row = 0; row < grid.length; row++) {
		for (let col = 0; col < grid[row].length; col++) {
			const result = callback(grid[row][col], row, col, grid)
			if (!result) return false
		}
	}
	return true
}

/**
 * Tells if a function accepts at least one cell of a grid. The search stops at the first cell that is accepted.
 *
 * @param grid - the grid
 * @param callback - receives the value, the row, the column and the grid
 * @returns true when a cell is accepted (never for an empty grid)
 */
export function some2D<T>(
	grid: ReadonlyGrid<T>,
	callback: (value: T, row: number, col: number, grid: ReadonlyGrid<T>) => boolean
): boolean {
	for (let row = 0; row < grid.length; row++) {
		for (let col = 0; col < grid[row].length; col++) {
			const result = callback(grid[row][col], row, col, grid)
			if (result) return true
		}
	}

	return false
}

/**
 * Looks for the first cell of a grid that a function accepts, by row then by column. The search stops at that cell.
 *
 * @param grid - the grid
 * @param search - receives the value, the row, the column and the grid; true for the cell that is looked for
 * @returns the place and the value of the first cell that is accepted, or `null` when no cell is (and for an empty grid)
 */
export function find2D<T>(grid: T[][], search: (value: T, row: number, col: number, _grid: T[][]) => boolean): {
	row: number,
	col: number,
	cell: T
} | null {
	for (let row = 0; row < grid.length; row++) {
		for (let col = 0; col < grid[row].length; col++) {
			if (search(grid[row][col], row, col, grid)) return {row, col, cell: grid[row][col]}
		}
	}

	return null
}

// ---------------------------------------------------------------------------
// Reading a cell, and the cells of its row and column
// ---------------------------------------------------------------------------

/**
 * Reads a cell of a grid of numbers, without throwing for a negative row or column.
 *
 * @param grid - the grid
 * @param row - the row
 * @param col - the column
 * @returns the value, or `null` when the row or the column is negative
 * @throws TypeError if the row is beyond the last row of the grid; a column beyond the last one gives `undefined`
 */
export function getCell(grid: number[][], row: number, col: number) {
	if (row < 0) return null
	if (col < 0) return null

	return grid[row][col]
}

/**
 * Gives the values of the cells that are in the same column or in the same row as a cell: first the column, from top
 * to bottom, then the row, from left to right.
 *
 * @param grid - the grid
 * @param row - the row of the cell
 * @param col - the column of the cell
 * @param includeSelf - true to put the value of the cell itself first; false by default
 * @returns the values
 */
export function getOrthogonals<T>(
	grid: ReadonlyGrid<T>,
	row: number,
	col: number,
	includeSelf?: boolean
): T[] {
	const arr: T[] = []
	if (includeSelf) arr.push(grid[row][col])

	// Work on the column
	for (let i = 0; i < grid.length; i++) {
		if (i === row) continue
		arr.push(grid[i][col])
	}

	// Work on the row
	for (let i = 0; i < grid[row].length; i++) {
		if (i === col) continue
		arr.push(grid[row][i])
	}

	return arr
}

// ---------------------------------------------------------------------------
// The neighbours of a cell
// ---------------------------------------------------------------------------

/** The neighbours of a cell, on its four sides; `null` where the cell is on the edge of the grid. */
export interface GridCellAdjacent<T> {
	/** The value above the cell. */
	top: T | null,
	/** The value below the cell. */
	bottom: T | null,
	/** The value on the left of the cell. */
	left: T | null,
	/** The value on the right of the cell. */
	right: T | null
}

/**
 * Gives the neighbours of a cell, at a distance, on the four sides.
 *
 * @param grid - the grid
 * @param row - the row of the cell
 * @param col - the column of the cell
 * @param offset - the distance, 1 for the cells next to it (the default)
 * @returns the value on each side, or `null` when that place is outside the grid
 */
export function getAdjacentCells<T>(grid: ReadonlyGrid<T>, row: number, col: number, offset = 1): GridCellAdjacent<T> {
	return {
		top: grid[row - offset]?.[col] ?? null,
		bottom: grid[row + offset]?.[col] ?? null,
		left: grid[row]?.[col - offset] ?? null,
		right: grid[row]?.[col + offset] ?? null
	}
}

/** The neighbours of a cell, on its four corners; `null` where the cell is on the edge of the grid. */
export interface GridCellDiagonal<T> {
	/** The value above and on the left of the cell. */
	topLeft: T | null
	/** The value above and on the right of the cell. */
	topRight: T | null
	/** The value below and on the left of the cell. */
	bottomLeft: T | null
	/** The value below and on the right of the cell. */
	bottomRight: T | null
}

/**
 * Gives the neighbours of a cell, at a distance, on the four diagonals.
 *
 * @param grid - the grid
 * @param row - the row of the cell
 * @param col - the column of the cell
 * @param offset - the distance, in rows and in columns: 1 for the cells that touch it by a corner (the default)
 * @returns the value on each diagonal, or `null` when that place is outside the grid
 */
export function getDiagonalCells<T>(grid: ReadonlyGrid<T>, row: number, col: number, offset = 1): GridCellDiagonal<T> {
	return {
		topLeft: grid[row - offset]?.[col - offset] ?? null,
		topRight: grid[row - offset]?.[col + offset] ?? null,
		bottomLeft: grid[row + offset]?.[col - offset] ?? null,
		bottomRight: grid[row + offset]?.[col + offset] ?? null
	}
}

/**
 * Gives the cells that follow a cell in a direction: the nearest one first. The direction is a side (`top`, `bottom`,
 * `left`, `right`) or a diagonal (`top-left`, `top-right`, `bottom-left`, `bottom-right`), which goes one row and
 * one column further at every step.
 *
 * @param grid - the grid
 * @param row - the row of the cell
 * @param col - the column of the cell
 * @param direction - the side or the diagonal
 * @param maxNeighbours - how many cells to give at most; 2 by default
 * @returns the cells that are inside the grid, in the order of the walk (fewer than `maxNeighbours` near an edge)
 */
export function getNeighbours<T>(grid: T[][], row: number, col: number, direction: CellDirection | CellDiagonalDirection, maxNeighbours = 2): T[] {

	const dx = direction === 'top' || direction === 'bottom' ? 0 : 1
	const dy = direction === 'right' || direction === 'left' ? 0 : 1

	const signX = direction.includes('right') ? 1 : -1
	const signY = direction.includes('bottom') ? 1 : -1

	const cells: T[] = []

	for (let i = 1; i <= maxNeighbours; i++) {
		const row1 = row + signY * dy * i
		const col1 = col + signX * dx * i
		if (
			row1 >= 0 && row1 < grid.length &&
			col1 >= 0 && col1 < grid[row1].length
		) cells.push(grid[row1][col1])
	}

	return cells
}

/**
 * Gives the values of the cells that touch a cell as a bit mask (see `bits`): the cell itself is not in it, and the
 * cells without a value (or outside the grid) add nothing. A value that is in several neighbours is in the mask once.
 *
 * @param grid - the grid
 * @param row - the row of the cell
 * @param col - the column of the cell
 * @param getValue - gives the value of a cell, from 0 to 30, or `null` when it has none
 * @param withDiagonals - true to count the four corners too (eight neighbours); false (the default) for the four sides
 * @returns the mask of the values of the neighbours
 */
export function getNeighboursMask<T>(grid: T[][], row: number, col: number, getValue: (cell: T) => number | null, withDiagonals = false): number {
	let mask = 0

	const neighbours: (T | null)[] = Object.values(getAdjacentCells(grid, row, col))
	if (withDiagonals) neighbours.push(...Object.values(getDiagonalCells(grid, row, col)))

	neighbours
		.map(cell => cell === null ? null : getValue(cell))
		.filter(cell => cell !== null)
		.forEach(value => mask = bits.add(mask, value))

	return mask
}

// ---------------------------------------------------------------------------
// Cells that are connected
// ---------------------------------------------------------------------------

/**
 * Gives the cells that are connected to a cell: the ones that can be reached by going from a cell to the next one on
 * one of its four sides (top, bottom, left, right; the diagonals do not connect), through cells that match the first one.
 *
 * The grid is read as it comes: it must be rectangular, and the cell must be inside it.
 *
 * @param grid - the grid
 * @param row - the row of the first cell
 * @param col - the column of the first cell
 * @param matches - tells if a cell can be crossed: receives its value and the value of the first cell; equality (`===`)
 * by default
 * @returns the cells, the first cell included (and first), each one once; the order of the others is not guaranteed
 */
export function getConnectedCells<T>(
	grid: T[][],
	row: number, col: number,
	matches = (value: T, target: T) => value === target
): RowCol[] {
	const target = grid[row][col]
	const cells: RowCol[] = [{row, col}]

	const stack: RowCol[] = [{row, col}]
	const cols = grid[0].length
	const visited = new Array<boolean>(grid.length * cols).fill(false)
	const toIndex = (r: number, c: number) => r * cols + c

	const pushIfSameValue = (r: number, c: number) => {
		if (
			r >= 0 && r < grid.length &&
			c >= 0 && c < grid[r].length
		) {
			const value = grid[r][c]
			const index = toIndex(r, c)

			if (visited[index]) return

			if (matches(value, target)) {
				stack.push({row: r, col: c})
				cells.push({row: r, col: c})
				visited[index] = true
			}
		}
	}

	visited[toIndex(row, col)] = true
	while (stack.length > 0) {
		const cell = stack.pop()!

		// Top
		pushIfSameValue(cell.row - 1, cell.col)
		// Bottom
		pushIfSameValue(cell.row + 1, cell.col)
		// Left
		pushIfSameValue(cell.row, cell.col - 1)
		// Right
		pushIfSameValue(cell.row, cell.col + 1)
	}

	return cells
}
