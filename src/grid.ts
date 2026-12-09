import type {CellDirection} from "./futoshiki/futoshiki.types"

type ReadonlyGrid<T> = readonly (readonly T[])[]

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

export function forEachInColumn<T>(
	grid: ReadonlyGrid<T>,
	col: number,
	callback: (value: T, row: number, col: number, grid: ReadonlyGrid<T>) => void): void {
	for (let row = 0; row < grid.length; row++) {
		if (grid[row][col] === undefined) throw new Error(`The col ( ${col} ) is in the correct range.`)
		callback(grid[row][col], row, col, grid)
	}
}

export function forEachInRow<T>(
	grid: ReadonlyGrid<T>,
	row: number,
	callback: (value: T, row: number, col: number, grid: ReadonlyGrid<T>) => void): void {

	if (grid[row] === undefined) throw new Error(`The row ( ${row} ) is in the correct range.`)
	for (let col = 0; col < grid[row].length; col++) {
		callback(grid[row][col], row, col, grid)
	}
}

export function forEachInOrthogonal<T>(
	grid: ReadonlyGrid<T>,
	row: number, col: number,
	callback: (value: T, row: number, col: number, grid: ReadonlyGrid<T>) => void,
	includeSelf?: boolean): void {

	const arr: T[] = []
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

export function map2D<T, U>(
	grid: ReadonlyGrid<T>,
	callback: (value: T, row: number, col: number, grid: ReadonlyGrid<T>) => U
): U[][] {
	return grid.map((line, row) =>
		line.map((value, col) => callback(value, row, col, grid))
	)
}

export interface TFilter2D<T> {
	row: number,
	col: number,
	value: T
}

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

export function createGrid<T>(size: number, callback: (row: number, col: number) => T): T[][] {
	const arr: T[][] = []
	for (let row = 0; row < size; row++) {
		const line: T[] = []
		for (let col = 0; col < size; col++) {
			line.push(callback(row, col))
		}
		arr.push(line)
	}
	return arr
}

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

export interface GridCellAdjacent<T> {
	top: T | null,
	bottom: T | null,
	left: T | null,
	right: T | null
}

export function getAdjacentCells<T>(grid: ReadonlyGrid<T>, row: number, col: number, offset = 1): GridCellAdjacent<T> {
	return {
		top: grid[row - offset]?.[col] ?? null,
		bottom: grid[row + offset]?.[col] ?? null,
		left: grid[row]?.[col - offset] ?? null,
		right: grid[row]?.[col + offset] ?? null
	}
}

export function isGridSquare(grid: unknown[][], targetSize = 0) {
	if (!Array.isArray(grid)) return false

	const size = grid.length

	if (targetSize > 0 && targetSize !== size) return false

	return grid.every(row => Array.isArray(row) && row.length === size)
}

export function getCell(grid: number[][], row: number, col: number) {
	if (row < 0) return null
	if (col < 0) return null

	return grid[row][col]
}

export function getNeighbours<T>(grid: T[][], row: number, col: number, direction: CellDirection, maxNeighbours = 2): T[] {

	const dx = direction === 'top' || direction === 'bottom' ? 0 : 1
	const dy = direction === 'right' || direction === 'left' ? 0 : 1

	const signX = direction === 'right' ? 1 : -1
	const signY = direction === 'bottom' ? 1 : -1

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