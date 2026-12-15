import type {FutoshikiInequalityType, FutoshikiPuzzle} from "../../src/games/futoshiki/futoshiki.types"

/**
 * Reference solver for the tests.
 *
 * It is deliberately naive: cells are filled one after the other, in reading order, and every value
 * is checked against its row, its column and the signs of the cells already filled.
 * It is slow, but simple enough to be obviously right. It must stay independent from the real solver:
 * its only job is to give the answer the real solver is compared to.
 */
export function bruteForceSolutions(puzzle: FutoshikiPuzzle, limit = 2): number[][][] {
    const n = puzzle.size
    // Internally, 0 marks an empty cell: the puzzle itself uses null.
    const grid = puzzle.givens.map(row => row.map(value => value ?? 0))
    const solutions: number[][][] = []

    // A sign is satisfied as long as one of its two cells is still empty.
    const holds = (a: number, b: number, sign: FutoshikiInequalityType) =>
        sign === null || a === 0 || b === 0 || (sign === '<' ? a < b : a > b)

    // Can `value` be written in (row, col), the cell being empty, without breaking a rule?
    const fits = (row: number, col: number, value: number): boolean => {
        for (let i = 0; i < n; i++) {
            if (i !== col && grid[row][i] === value) return false
            if (i !== row && grid[i][col] === value) return false
        }

        if (col > 0 && !holds(grid[row][col - 1], value, puzzle.inequalities.right[row][col - 1])) return false
        if (col < n - 1 && !holds(value, grid[row][col + 1], puzzle.inequalities.right[row][col])) return false
        if (row > 0 && !holds(grid[row - 1][col], value, puzzle.inequalities.bottom[row - 1][col])) return false
        if (row < n - 1 && !holds(value, grid[row + 1][col], puzzle.inequalities.bottom[row][col])) return false

        return true
    }

    // The givens must be consistent with each other.
    for (let row = 0; row < n; row++) {
        for (let col = 0; col < n; col++) {
            const value = grid[row][col]
            if (value === 0) continue

            grid[row][col] = 0
            const consistent = fits(row, col, value)
            grid[row][col] = value

            if (!consistent) return []
        }
    }

    const fill = (index: number): void => {
        if (solutions.length >= limit) return

        if (index === n * n) {
            solutions.push(grid.map(row => [...row]))
            return
        }

        const row = Math.floor(index / n)
        const col = index % n

        if (grid[row][col] !== 0) {
            fill(index + 1)
            return
        }

        for (let value = 1; value <= n; value++) {
            if (!fits(row, col, value)) continue

            grid[row][col] = value
            fill(index + 1)
            grid[row][col] = 0
        }
    }

    fill(0)

    return solutions
}

/** Independent check of a solution: Latin square, givens kept, every displayed sign true. */
export function isValidSolution(puzzle: FutoshikiPuzzle, grid: number[][] | null): boolean {
    if (grid === null) return false

    const n = puzzle.size
    const expected = Array.from({length: n}, (_, i) => i + 1).join(',')

    if (grid.length !== n || grid.some(row => row.length !== n)) return false

    for (let i = 0; i < n; i++) {
        const row = [...grid[i]].sort((a, b) => a - b).join(',')
        const col = grid.map(r => r[i]).sort((a, b) => a - b).join(',')
        if (row !== expected || col !== expected) return false
    }

    for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
            if (puzzle.givens[r][c] !== null && puzzle.givens[r][c] !== grid[r][c]) return false

            const right = puzzle.inequalities.right[r][c]
            if (right !== null && (right === '<' ? !(grid[r][c] < grid[r][c + 1]) : !(grid[r][c] > grid[r][c + 1]))) return false

            const bottom = puzzle.inequalities.bottom[r][c]
            if (bottom !== null && (bottom === '<' ? !(grid[r][c] < grid[r + 1][c]) : !(grid[r][c] > grid[r + 1][c]))) return false
        }
    }

    return true
}
