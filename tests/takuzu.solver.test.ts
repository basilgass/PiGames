import {describe, expect, test} from 'vitest'
import {solveTakuzu} from "../src/games/takuzu/takuzu.solver"
import type {TakuzuPuzzle} from "../src/games/takuzu/takuzu.types"
import {
    bruteForceTakuzu,
    gridFromText,
    isValidTakuzu,
    respectsGivens,
    type TakuzuGrid
} from "./helpers/takuzuBruteForce"

/**
 * The expected answers never come from the solver: `bruteForceTakuzu` lists the solutions of every puzzle,
 * so a puzzle is checked against the truth and not against itself.
 *
 * Reading the grids: `0`, `1`, and `_` for an empty cell.
 */

const puzzleOf = (grid: TakuzuGrid): TakuzuPuzzle => ({rows: grid.length, cols: grid.length, givens: grid.map(row => [...row])})
const emptyCells = (grid: TakuzuGrid) => grid.flat().filter(v => v === null).length

// ---------------------------------------------------------------------------
// The puzzles. Every one of them was checked by the brute force (unique solution).
// ---------------------------------------------------------------------------

/** Puzzles that the logic alone solves: pair (00_), hole (0_0) and the count of a full row or column. */
const LOGIC_PUZZLES: Record<string, TakuzuGrid> = {
    '4x4': gridFromText('_1_1', '___1', '__0_', '____'),
    '6x6': gridFromText('_1_1__', '__1_1_', '_____0', '0____0', '___1__', '____0_'),
    '8x8': gridFromText('_1______', '_____1__', '1_11____', '__1__11_', '___0____', '_1__0__0', '____01__', '______00'),
    '10x10': gridFromText(
        '0_________', '0_________', '_1__00_1__', '1______1__', '_____0__0_',
        '_1_1______', '0__1______', '_0__1_0_0_', '_____00_0_', '11________'
    ),
}

/** Puzzles with a unique solution that the logic cannot find alone: the solver has to guess. */
const GUESS_PUZZLES: Record<string, TakuzuGrid> = {
    '4x4': gridFromText('__11', '_1__', '0_1_', '____'),
    '6x6': gridFromText('______', '0___1_', '______', '______', '_0_1_1', '1_1__1'),
    '8x8': gridFromText('________', '_______1', '__11____', '________', '1_00___1', '____00__', '_0_____1', '1_1_11__'),
    '10x10': gridFromText(
        '_0__01_0__', '_______0__', '1101_0____', '1_0__1__1_', '___0_0_0__',
        '_1_11___0_', '___1_1____', '_0___1_1_1', '1__0__0_0_', '1_010__01_'
    ),
}

/** Checks the puzzles against the brute force, so that a failing test below is never the fault of a puzzle. */
describe('the test puzzles themselves', () => {
    test.each(Object.entries(LOGIC_PUZZLES))('logic puzzle %s has a unique solution', (_name, grid) => {
        expect(bruteForceTakuzu(grid)).toHaveLength(1)
    })

    test.each(Object.entries(GUESS_PUZZLES))('guess puzzle %s has a unique solution', (_name, grid) => {
        expect(bruteForceTakuzu(grid)).toHaveLength(1)
    })
})

// ---------------------------------------------------------------------------
// Puzzles solved by the logic
// ---------------------------------------------------------------------------

describe('solveTakuzu - logic only', () => {
    test.each(Object.entries(LOGIC_PUZZLES))('fills the %s puzzle without any guess', (_name, grid) => {
        const [expected] = bruteForceTakuzu(grid)
        const result = solveTakuzu(puzzleOf(grid))

        expect(result.solution).toEqual(expected)
        expect(result.unique).toBe(true)
        expect(result.unresolved).toBe(false)
        expect(result.ambiguousCells).toEqual([])
        expect(result.guesses).toBe(0)
        expect(result.difficultyRating).toBe(0)
    })

    test.each(Object.entries(LOGIC_PUZZLES))('%s: the solution is a valid takuzu that keeps the givens', (_name, grid) => {
        const {solution} = solveTakuzu(puzzleOf(grid))

        expect(isValidTakuzu(solution!)).toBe(true)
        expect(respectsGivens(solution!, grid)).toBe(true)
    })

    test.each(Object.entries(LOGIC_PUZZLES))('%s: guesses are not needed, so none are allowed', (_name, grid) => {
        const [expected] = bruteForceTakuzu(grid)

        expect(solveTakuzu(puzzleOf(grid), {maxGuesses: 0}).solution).toEqual(expected)
    })

    test('a complete grid is its own solution', () => {
        const [full] = bruteForceTakuzu(LOGIC_PUZZLES['6x6'])
        const result = solveTakuzu(puzzleOf(full))

        expect(result.solution).toEqual(full)
        expect(result.unique).toBe(true)
        expect(result.guesses).toBe(0)
    })

    test('does not change the puzzle it is given', () => {
        const grid = LOGIC_PUZZLES['6x6']
        const puzzle = puzzleOf(grid)
        const copy = JSON.stringify(puzzle)

        solveTakuzu(puzzle)

        expect(JSON.stringify(puzzle)).toBe(copy)
    })

    test('can be called twice with the same result', () => {
        const puzzle = puzzleOf(LOGIC_PUZZLES['8x8'])

        expect(solveTakuzu(puzzle)).toEqual(solveTakuzu(puzzle))
    })
})

// ---------------------------------------------------------------------------
// Puzzles that need a guess
// ---------------------------------------------------------------------------

describe('solveTakuzu - guesses', () => {
    test.each(Object.entries(GUESS_PUZZLES))('fills the %s puzzle', (_name, grid) => {
        const [expected] = bruteForceTakuzu(grid)
        const result = solveTakuzu(puzzleOf(grid))

        expect(result.solution).toEqual(expected)
        expect(result.unique).toBe(true)
        expect(result.unresolved).toBe(false)
        expect(result.ambiguousCells).toEqual([])
    })

    test.each(Object.entries(GUESS_PUZZLES))('%s: counts the guesses and rates the puzzle', (_name, grid) => {
        const result = solveTakuzu(puzzleOf(grid))

        expect(result.guesses).toBeGreaterThan(0)
        expect(result.difficultyRating).toBeGreaterThan(0)
    })

    test.each(Object.entries(GUESS_PUZZLES))('%s: stops without a verdict when guesses are disabled', (_name, grid) => {
        for (const config of [{maxGuesses: 0}]) {
            const result = solveTakuzu(puzzleOf(grid), config)

            expect(result.solution, JSON.stringify(config)).toBeNull()
            expect(result.unique, JSON.stringify(config)).toBe(false)
            expect(result.unresolved, JSON.stringify(config)).toBe(true)
            expect(result.ambiguousCells, JSON.stringify(config)).toEqual([])
            expect(result.difficultyRating, JSON.stringify(config)).toBeNull()
        }
    })

    test('stops at maxGuesses and never claims uniqueness', () => {
        const grid = GUESS_PUZZLES['8x8']
        const needed = solveTakuzu(puzzleOf(grid)).guesses
        expect(needed).toBeGreaterThan(0)

        const result = solveTakuzu(puzzleOf(grid), {maxGuesses: needed - 1})

        expect(result.unresolved).toBe(true)
        expect(result.unique).toBe(false)
        expect(result.guesses).toBeLessThanOrEqual(needed - 1)
    })

    test('a sufficient maxGuesses gives the same answer as no limit', () => {
        const grid = GUESS_PUZZLES['6x6']
        const free = solveTakuzu(puzzleOf(grid))

        expect(solveTakuzu(puzzleOf(grid), {maxGuesses: free.guesses})).toEqual(free)
    })
})

// ---------------------------------------------------------------------------
// Puzzles that are not unique, or that have no solution
// ---------------------------------------------------------------------------

describe('solveTakuzu - several solutions', () => {
    const SEVERAL: Record<string, TakuzuGrid> = {
        'an empty 4x4': gridFromText('____', '____', '____', '____'),
        'a 4x4 with one given': gridFromText('0___', '____', '____', '____'),
        'a 6x6 with a few givens': gridFromText('1_____', '_0____', '______', '___1__', '______', '_____0'),
    }

    test.each(Object.entries(SEVERAL))('%s is not unique', (_name, grid) => {
        expect(bruteForceTakuzu(grid, 2)).toHaveLength(2)

        const result = solveTakuzu(puzzleOf(grid))

        expect(result.unique).toBe(false)
        expect(result.unresolved).toBe(false)
        expect(result.difficultyRating).toBeNull()
        expect(result.ambiguousCells.length).toBeGreaterThan(0)
    })

    test.each(Object.entries(SEVERAL))('%s: gives one of the solutions', (_name, grid) => {
        const {solution} = solveTakuzu(puzzleOf(grid))

        expect(solution).not.toBeNull()
        expect(isValidTakuzu(solution!)).toBe(true)
        expect(respectsGivens(solution!, grid)).toBe(true)
    })

    test('the ambiguous cells hold the mask of their candidates: 0b11, both values are possible', () => {
        const {ambiguousCells} = solveTakuzu(puzzleOf(SEVERAL['an empty 4x4']))

        expect(ambiguousCells.length).toBeGreaterThan(0)
        for (const {value} of ambiguousCells) expect(value).toBe(0b11)
    })

    test('the ambiguous cells are empty cells of the puzzle', () => {
        const grid = SEVERAL['a 6x6 with a few givens']
        const {ambiguousCells} = solveTakuzu(puzzleOf(grid))

        for (const {row, col} of ambiguousCells) {
            expect(grid[row][col], `(${row},${col})`).toBeNull()
        }
    })
})

describe('solveTakuzu - no solution', () => {
    const CONTRADICTIONS: Record<string, TakuzuGrid> = {
        'three zeros in a row': gridFromText('000_', '____', '____', '____'),
        'three ones in a column': gridFromText('1___', '1___', '1___', '____'),
        'a row with too many zeros': gridFromText('0_00', '____', '____', '____'),
        'two rows that the logic makes identical': gridFromText('11__', '11__', '____', '____'),
        'two identical complete rows': gridFromText('0101', '0101', '____', '____'),
        'a 6x6 row that cannot be completed': gridFromText('00_00_', '______', '______', '______', '______', '______'),
    }

    test.each(Object.entries(CONTRADICTIONS))('%s', (_name, grid) => {
        expect(bruteForceTakuzu(grid, 1)).toHaveLength(0)

        const result = solveTakuzu(puzzleOf(grid))

        expect(result.solution).toBeNull()
        expect(result.unique).toBe(false)
        expect(result.unresolved).toBe(true)
        expect(result.difficultyRating).toBeNull()
    })

    test('reports the cell of the contradiction', () => {
        const result = solveTakuzu(puzzleOf(CONTRADICTIONS['three zeros in a row']))

        expect(result.ambiguousCells).toHaveLength(1)
    })

    test('the cell of the contradiction has a mask of 0: no value is possible', () => {
        const result = solveTakuzu(puzzleOf(CONTRADICTIONS['three zeros in a row']))

        expect(result.ambiguousCells[0].value).toBe(0)
    })
})

// ---------------------------------------------------------------------------
// The option bigHoles
// ---------------------------------------------------------------------------

describe('solveTakuzu - the option bigHoles', () => {
    // A puzzle where the technique `hole` is used before the first guess.
    const puzzle = () => puzzleOf(GUESS_PUZZLES['6x6'])
    const holes = (deductions: {technique: string}[]) => deductions.filter(d => d.technique === 'hole')

    test('is on by default', () => {
        const byDefault = solveTakuzu(puzzle(), {trackDeductions: true})
        const on = solveTakuzu(puzzle(), {trackDeductions: true, bigHoles: true})

        expect(byDefault.guesses).toBe(on.guesses)
        expect(byDefault.deductions).toEqual(on.deductions)
    })

    test('on: the technique hole is used', () => {
        const {deductions} = solveTakuzu(puzzle(), {trackDeductions: true, bigHoles: true})

        expect(holes(deductions).length).toBeGreaterThan(0)
    })

    test('off: the technique hole is never used', () => {
        const {deductions} = solveTakuzu(puzzle(), {trackDeductions: true, bigHoles: false})

        expect(holes(deductions)).toEqual([])
    })

    test('off: the same unique solution, with more guesses', () => {
        const on = solveTakuzu(puzzle(), {bigHoles: true})
        const off = solveTakuzu(puzzle(), {bigHoles: false})

        expect(off.unique).toBe(true)
        expect(off.solution).toEqual(on.solution)
        expect(off.guesses).toBeGreaterThan(on.guesses)
    })
})

// ---------------------------------------------------------------------------
// The deductions of the logic
// ---------------------------------------------------------------------------

describe('solveTakuzu - deductions', () => {
    const deductionsOf = (grid: TakuzuGrid) =>
        solveTakuzu(puzzleOf(grid), {trackDeductions: true}).deductions

    test('are empty by default', () => {
        expect(solveTakuzu(puzzleOf(LOGIC_PUZZLES['6x6'])).deductions).toEqual([])
    })

    test.each(Object.entries(LOGIC_PUZZLES))('%s: lists every empty cell, once, with its value', (_name, grid) => {
        const [expected] = bruteForceTakuzu(grid)
        const deductions = deductionsOf(grid)

        expect(deductions).toHaveLength(emptyCells(grid))
        expect(new Set(deductions.map(d => `${d.row}-${d.col}`)).size).toBe(deductions.length)

        for (const {row, col, value} of deductions) {
            expect(grid[row][col], `(${row},${col}) is a given`).toBeNull()
            expect(value, `(${row},${col})`).toBe(expected[row][col])
        }
    })

    test('a complete grid has nothing to deduce', () => {
        const [full] = bruteForceTakuzu(LOGIC_PUZZLES['4x4'])

        expect(deductionsOf(full)).toEqual([])
    })

    test.each(Object.entries(GUESS_PUZZLES))('%s: only the cells found before the first guess', (_name, grid) => {
        const [expected] = bruteForceTakuzu(grid)
        const deductions = deductionsOf(grid)

        expect(deductions.length).toBeLessThan(emptyCells(grid))
        for (const {row, col, value} of deductions) {
            expect(grid[row][col], `(${row},${col}) is a given`).toBeNull()
            expect(value, `(${row},${col})`).toBe(expected[row][col])
        }
    })

    test('are the same with or without guesses', () => {
        const puzzle = puzzleOf(GUESS_PUZZLES['6x6'])

        expect(solveTakuzu(puzzle, {trackDeductions: true, maxGuesses: 0}).deductions)
            .toEqual(solveTakuzu(puzzle, {trackDeductions: true}).deductions)
    })

    // Each rule alone, on a puzzle with several solutions: the cell must be found whatever the rest of the grid.
    // The test checks first that the value is really forced (every solution agrees), then that the solver finds it.
    const transpose = (grid: TakuzuGrid): TakuzuGrid => grid.map((_, col) => grid.map(row => row[col]))

    const expectFound = (grid: TakuzuGrid, row: number, col: number, value: number) => {
        const solutions = bruteForceTakuzu(grid, Infinity)
        expect(solutions.length, 'the puzzle must have several solutions').toBeGreaterThan(1)
        for (const solution of solutions) expect(solution[row][col], 'the value is not forced').toBe(value)

        expect(deductionsOf(grid), `(${row},${col}) = ${value}`)
            .toContainEqual(expect.objectContaining({row, col, value}))
    }

    /** A 6x6 grid, empty but for the first row. */
    const firstRow = (line: string) => gridFromText(line, '______', '______', '______', '______', '______')

    // The cells to find, as [row, col, value], for the row version. The column version is the transposed grid.
    const RULES: [string, TakuzuGrid, [number, number, number][]][] = [
        ['pair', firstRow('_00___'), [[0, 0, 1], [0, 3, 1]]],
        ['hole', firstRow('1_1___'), [[0, 1, 0]]],
        ['count of zeros', firstRow('0_0_0_'), [[0, 1, 1], [0, 3, 1], [0, 5, 1]]],
        ['count of ones', firstRow('1_1_1_'), [[0, 1, 0], [0, 3, 0], [0, 5, 0]]],
        // 10___1: the three empty cells hold one 1 and two 0, the last one cannot be a 1.
        ['hole of three', firstRow('10___1'), [[0, 4, 0]]],
        // 1____1: three 0 and one 1 in four cells, so the ends of the hole are 0.
        ['hole of four', firstRow('1____1'), [[0, 1, 0], [0, 4, 0]]],
    ]

    test.each(RULES)('%s, in a row', (_name, grid, cells) => {
        for (const [row, col, value] of cells) expectFound(grid, row, col, value)
    })

    test.each(RULES)('%s, in a column', (_name, grid, cells) => {
        for (const [row, col, value] of cells) expectFound(transpose(grid), col, row, value)
    })
})
