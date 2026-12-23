/**
 * Reference tools for the Tectonic tests.
 *
 * They are deliberately naive and independent from the real solver: their only job is to give the answer
 * the real solver is compared to.
 *
 * The rules:
 * - a region of `n` cells holds each of the values 1 to `n` exactly once
 * - two cells that touch each other, by a side or by a corner, never hold the same value
 */

export type TectonicGrid = (number | null)[][]

/** The number of cells of each region. */
function sizesOf(regions: number[][]): Map<number, number> {
    const sizes = new Map<number, number>()
    regions.flat().forEach(region => sizes.set(region, (sizes.get(region) ?? 0) + 1))

    return sizes
}

/**
 * Can `value` go on the cell, with the cells that are already filled (a cell that is `null` is ignored)?
 * The cell itself is ignored too, so the grid can be checked as it is.
 */
function canPlace(regions: number[][], sizes: Map<number, number>, grid: TectonicGrid, row: number, col: number, value: number): boolean {
    if (value < 1 || value > sizes.get(regions[row][col])!) return false

    for (let r = 0; r < grid.length; r++) {
        for (let c = 0; c < grid[r].length; c++) {
            if ((r === row && c === col) || grid[r][c] !== value) continue

            if (regions[r][c] === regions[row][col]) return false
            if (Math.abs(r - row) <= 1 && Math.abs(c - col) <= 1) return false
        }
    }

    return true
}

/** Is the grid complete and correct? (A grid that is not complete is never valid.) */
export function isValidTectonic(regions: number[][], grid: TectonicGrid): boolean {
    const sizes = sizesOf(regions)

    return grid.every((line, row) => line.every((value, col) =>
        value !== null && canPlace(regions, sizes, grid, row, col, value)))
}

/** Does the grid keep every given of the puzzle? */
export function respectsGivens(givens: TectonicGrid, grid: TectonicGrid): boolean {
    return givens.every((line, row) => line.every((value, col) => value === null || grid[row][col] === value))
}

/**
 * The solutions of a puzzle, found cell after cell with a backtracking. The search stops after `limit`
 * solutions: 2 is enough to tell if a puzzle is unique.
 *
 * @param regions - the region of every cell
 * @param givens - the displayed values, `null` for a hidden one
 * @param limit - the most solutions to look for
 */
export function bruteForceTectonic(regions: number[][], givens: TectonicGrid, limit = 2): number[][][] {
    const sizes = sizesOf(regions)
    const rows = regions.length
    const cols = regions[0].length
    const grid: TectonicGrid = givens.map(line => [...line])
    const solutions: number[][][] = []

    // A given that breaks a rule makes the puzzle impossible, whatever the other cells are.
    const givensAreValid = grid.every((line, row) => line.every((value, col) =>
        value === null || canPlace(regions, sizes, grid, row, col, value)))
    if (!givensAreValid) return solutions

    const fill = (index: number) => {
        if (solutions.length >= limit) return

        if (index === rows * cols) {
            solutions.push(grid.map(line => [...line] as number[]))
            return
        }

        const row = Math.floor(index / cols)
        const col = index % cols

        if (givens[row][col] !== null) {
            fill(index + 1)
            return
        }

        for (let value = 1; value <= sizes.get(regions[row][col])!; value++) {
            if (!canPlace(regions, sizes, grid, row, col, value)) continue

            grid[row][col] = value
            fill(index + 1)
            grid[row][col] = null
        }
    }

    fill(0)

    return solutions
}
