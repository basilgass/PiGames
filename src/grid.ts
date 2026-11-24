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