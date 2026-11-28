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

export function map2D<T, U>(
    grid: ReadonlyGrid<T>,
    callback: (value: T, row: number, col: number, grid: ReadonlyGrid<T>) => U
): U[][] {
    return grid.map((line, row) =>
        line.map((value, col) => callback(value, row, col, grid))
    )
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

export function getAdjacentCells<T>(grid: ReadonlyGrid<T>, row: number, col: number): GridCellAdjacent<T> {
    return {
        top: grid[row - 1]?.[col] ?? null,
        bottom: grid[row + 1]?.[col] ?? null,
        left: grid[row]?.[col - 1] ?? null,
        right: grid[row]?.[col + 1] ?? null
    }
}