/**
 * Reference tools for the Takuzu tests.
 *
 * They are deliberately naive and independent from the real solver: their only job is to give the answer
 * the real solver is compared to.
 *
 * The rules:
 * - no more than two identical values side by side, in a row or in a column
 * - as many 0 as 1 in every row and in every column
 * - no two identical rows, no two identical columns
 */

export type TakuzuGrid = (number | null)[][]

/** Builds a grid from text lines: `0`, `1`, and `_` for an empty cell. */
export function gridFromText(...lines: string[]): TakuzuGrid {
    return lines.map(line => line.split('').map(c => c === '_' ? null : Number(c)))
}

/** Is the row (or the column) free of three identical values in a row? */
function hasNoTriple(line: readonly (number | null)[]): boolean {
    for (let i = 2; i < line.length; i++) {
        if (line[i] !== null && line[i] === line[i - 1] && line[i] === line[i - 2]) return false
    }
    return true
}

const columnOf = (grid: TakuzuGrid, col: number) => grid.map(row => row[col])

/** Are all the lines different from each other? Only complete lines are compared. */
function areAllDifferent(lines: (number | null)[][]): boolean {
    const complete = lines.filter(line => line.every(v => v !== null)).map(line => line.join(''))
    return new Set(complete).size === complete.length
}

/**
 * Is the grid a correct Takuzu: complete, balanced, without triple, without duplicated line?
 * (A grid that is not complete is never valid.)
 */
export function isValidTakuzu(grid: TakuzuGrid): boolean {
    const n = grid.length
    if (grid.some(row => row.length !== n)) return false
    if (grid.some(row => row.some(v => v === null))) return false

    const columns = grid.map((_, col) => columnOf(grid, col))
    const lines = [...grid, ...columns]

    for (const line of lines) {
        if (!hasNoTriple(line)) return false
        if (line.filter(v => v === 1).length !== n / 2) return false
    }

    return areAllDifferent(grid) && areAllDifferent(columns)
}

/** Does the solution keep every given of the puzzle? */
export function respectsGivens(solution: TakuzuGrid, givens: TakuzuGrid): boolean {
    return givens.every((row, r) => row.every((v, c) => v === null || solution[r][c] === v))
}

/** All the rows of the given size that are balanced and without triple. */
function allRows(size: number): number[][] {
    const rows: number[][] = []

    const build = (row: number[]) => {
        if (row.length === size) {
            if (row.filter(v => v === 1).length === size / 2) rows.push([...row])
            return
        }
        for (const v of [0, 1]) {
            const n = row.length
            if (n >= 2 && row[n - 1] === v && row[n - 2] === v) continue
            row.push(v)
            build(row)
            row.pop()
        }
    }
    build([])

    return rows
}

/**
 * Finds the solutions of a puzzle, row by row, and stops after `limit` of them.
 * `limit = 2` is enough to know whether a puzzle has a unique solution.
 */
export function bruteForceTakuzu(givens: TakuzuGrid, limit = 2): number[][][] {
    const n = givens.length
    const candidates = allRows(n)
    const solutions: number[][][] = []
    const grid: number[][] = []

    const matches = (row: number[], r: number) => row.every((v, c) => givens[r][c] === null || givens[r][c] === v)

    // The columns that are already built must stay valid, even if they are not complete.
    const columnsOk = (): boolean => {
        const filled = grid.length
        for (let col = 0; col < n; col++) {
            const column = columnOf(grid, col)
            if (!hasNoTriple(column)) return false
            const ones = column.filter(v => v === 1).length
            if (ones > n / 2 || filled - ones > n / 2) return false
        }
        return true
    }

    const place = (r: number) => {
        if (solutions.length >= limit) return

        if (r === n) {
            const columns = grid.map((_, col) => columnOf(grid, col))
            if (areAllDifferent(columns)) solutions.push(grid.map(row => [...row]))
            return
        }

        for (const row of candidates) {
            if (!matches(row, r)) continue
            if (grid.some(previous => previous.join('') === row.join(''))) continue

            grid.push(row)
            if (columnsOk()) place(r + 1)
            grid.pop()
        }
    }

    place(0)

    return solutions
}