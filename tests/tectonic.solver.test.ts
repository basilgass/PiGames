import {describe, expect, test} from 'vitest'
import {solveTectonic} from "../src/games/tectonic/tectonic.solver"
import type {TectonicPuzzle} from "../src/games/tectonic/tectonic.types"
import {bruteForceTectonic, isValidTectonic, respectsGivens, type TectonicGrid} from "./helpers/tectonicBruteForce"

/**
 * The expected answers never come from the solver: `bruteForceTectonic` lists the solutions of every puzzle,
 * so a puzzle is checked against the truth and not against itself.
 */

const puzzleOf = (regions: number[][], givens: TectonicGrid): TectonicPuzzle => ({
    rows: regions.length,
    cols: regions[0].length,
    givens: givens.map(row => [...row]),
    regions: regions.map(row => [...row])
})

const emptyGivens = (regions: number[][]): TectonicGrid => regions.map(row => row.map(() => null))

/** The layouts of the exhaustive tests. Each one has solutions, and the last two have regions that bend. */
const LAYOUTS: Record<string, number[][]> = {
    // Two blocks of 2x2: every cell of a block touches the three others.
    'two blocks': [[1, 1, 2, 2], [1, 1, 2, 2]],
    // A region of 5 cells that goes along the bottom row: its cells of the same row do not all touch each other.
    'long region': [[1, 2, 2, 2], [1, 1, 1, 1]],
    // Three regions of different sizes (5, 3 and 4), the first one in a row of 4 cells.
    'three regions': [[1, 1, 1, 1], [2, 2, 1, 3], [2, 3, 3, 3]],
    'blocks and a bar': [[1, 1, 2, 2], [1, 1, 2, 2], [3, 3, 3, 3]],
}

/** The layouts that have puzzles with a unique solution that the logic cannot find alone. */
const LAYOUTS_WITH_GUESS = new Set(['three regions', 'blocks and a bar'])

// ---------------------------------------------------------------------------
// The layouts themselves
// ---------------------------------------------------------------------------

describe('the test layouts themselves', () => {
    test.each(Object.entries(LAYOUTS))('layout "%s" has solutions', (_name, regions) => {
        expect(bruteForceTectonic(regions, emptyGivens(regions)).length).toBeGreaterThan(0)
    })
})

// ---------------------------------------------------------------------------
// Puzzles solved by the logic
// ---------------------------------------------------------------------------

describe('puzzles solved by the logic', () => {
    test('regions of one cell and neighbours give every value', () => {
        // The first cell is alone in its region: it is 1, so its neighbour is 2 and the last cell is 1.
        const puzzle = puzzleOf([[1, 2, 2]], [[null, null, null]])
        const result = solveTectonic(puzzle, {trackDeductions: true})

        expect(result.unique).toBe(true)
        expect(result.unresolved).toBe(false)
        expect(result.solution).toEqual([[1, 2, 1]])
        expect(result.guesses).toBe(0)
        expect(result.difficultyRating).toBe(0)
    })

    test('the cells found by the logic are recorded, not the given ones', () => {
        const puzzle = puzzleOf([[1, 2, 2]], [[null, 2, null]])
        const result = solveTectonic(puzzle, {trackDeductions: true})

        expect(result.deductions).toEqual([
            {row: 0, col: 0, value: 1, technique: 'single'},
            {row: 0, col: 2, value: 1, technique: 'single'},
        ])
    })

    test('the deductions are empty without the option', () => {
        const result = solveTectonic(puzzleOf([[1, 2, 2]], [[null, null, null]]))

        expect(result.deductions).toEqual([])
    })

    test('a region that has one value left gets it', () => {
        // One region of 4 cells, three given: the last cell takes the last value.
        const regions = [[1, 1], [1, 1]]
        const result = solveTectonic(puzzleOf(regions, [[1, 2], [3, null]]), {trackDeductions: true})

        expect(result.solution).toEqual([[1, 2], [3, 4]])
        expect(result.deductions).toEqual([{row: 1, col: 1, value: 4, technique: 'single'}])
    })

    test('a value that only one cell of a region can hold is found by the hidden single', () => {
        // Three givens are enough: some cells are found only because a value has no other place in its region.
        const regions = LAYOUTS['three regions']
        const givens: TectonicGrid = [[null, 4, 1, null], [null, null, null, 3], [null, null, null, null]]
        const truth = bruteForceTectonic(regions, givens)
        const result = solveTectonic(puzzleOf(regions, givens), {trackDeductions: true})

        expect(truth).toHaveLength(1)
        expect(result.unique).toBe(true)
        expect(result.guesses).toBe(0)
        expect(result.solution).toEqual(truth[0])
        expect(result.deductions.some(deduction => deduction.technique === 'hidden single')).toBe(true)
        expect(result.deductions.some(deduction => deduction.technique === 'single')).toBe(true)
    })

    test('a value of a neighbour, by a corner, is removed', () => {
        // The 2x2 block: the cell (1,1) touches (0,0) by a corner, so it cannot be 1.
        const regions = [[1, 1], [1, 1]]
        const result = solveTectonic(puzzleOf(regions, [[1, 2], [3, null]]))

        expect(result.solution![1][1]).not.toBe(1)
    })
})

// ---------------------------------------------------------------------------
// Puzzles without solution
// ---------------------------------------------------------------------------

describe('puzzles without solution', () => {
    const expectContradiction = (regions: number[][], givens: TectonicGrid) => {
        // The truth first: the puzzle has no solution.
        expect(bruteForceTectonic(regions, givens)).toHaveLength(0)

        const result = solveTectonic(puzzleOf(regions, givens))

        expect(result.unresolved).toBe(true)
        expect(result.unique).toBe(false)
        expect(result.solution).toBeNull()
    }

    test('two equal givens side by side', () => {
        expectContradiction([[1, 1, 1]], [[1, 1, null]])
    })

    test('two equal givens that touch by a corner', () => {
        expectContradiction([[1, 1], [2, 2]], [[1, null], [null, 1]])
    })

    test('two equal givens in a region, far from each other', () => {
        // The cells (0,0) and (0,2) are in the same row and in the same region, but they do not touch.
        expectContradiction(LAYOUTS['three regions'], [[2, null, 2, null], [null, null, null, null], [null, null, null, null]])
    })

    test('two equal givens in a region, in the same column', () => {
        expectContradiction([[1, 2], [1, 2], [1, 2]], [[1, null], [null, null], [1, null]])
    })

    test('a given above the size of its region', () => {
        expectContradiction([[1, 1]], [[3, null]])
    })

    test('a region that cannot hold its values', () => {
        // Regions of one cell are all 1, so two of them that touch cannot exist.
        expectContradiction([[1, 2]], [[null, null]])
    })

    test('the contradiction is told with the cell where it was found', () => {
        const result = solveTectonic(puzzleOf([[1, 1]], [[3, null]]))

        expect(result.ambiguousCells).toHaveLength(1)
        expect(result.ambiguousCells[0].value).toBe(0)
    })
})

// ---------------------------------------------------------------------------
// Guesses
// ---------------------------------------------------------------------------

describe('puzzles that need a guess', () => {
    test('a grid without given has many solutions, and one of them is given', () => {
        const regions = LAYOUTS['blocks and a bar']
        const result = solveTectonic(puzzleOf(regions, emptyGivens(regions)))

        expect(result.unique).toBe(false)
        expect(result.unresolved).toBe(false)
        expect(result.guesses).toBeGreaterThanOrEqual(1)
        expect(result.ambiguousCells.length).toBeGreaterThan(0)
        expect(isValidTectonic(regions, result.solution!)).toBe(true)
    })

    test('a cell with as many candidates as the biggest region can be guessed', () => {
        // Nothing is given: every cell of the biggest region has all its candidates.
        const regions = [[1, 1], [1, 1]]
        const result = solveTectonic(puzzleOf(regions, emptyGivens(regions)))

        expect(isValidTectonic(regions, result.solution!)).toBe(true)
    })

    test('without guess allowed, a puzzle that needs one is not solved', () => {
        const regions = LAYOUTS['blocks and a bar']
        const result = solveTectonic(puzzleOf(regions, emptyGivens(regions)), {maxGuesses: 0})

        expect(result.unresolved).toBe(true)
        expect(result.solution).toBeNull()
        expect(result.guesses).toBe(0)
    })

    test('the search stops when the guesses are used', () => {
        const regions = LAYOUTS['blocks and a bar']
        const result = solveTectonic(puzzleOf(regions, emptyGivens(regions)), {maxGuesses: 1})

        expect(result.guesses).toBeLessThanOrEqual(1)
    })
})

// ---------------------------------------------------------------------------
// Every set of givens of a layout, against the brute force
// ---------------------------------------------------------------------------

// The options `neighbours` and `subsets` switch the levels after the first one: without them, only the singles and
// the hidden singles work, and the puzzles that need more are solved by guessing.
describe.each([
    ['the first level of the logic', {neighbours: false, subsets: false}],
    ['every level of the logic', {neighbours: true, subsets: true}],
])('every set of givens taken from a solution, against the brute force, with %s', (_mode, options) => {
    test.each(Object.entries(LAYOUTS))('layout "%s"', (name, regions) => {
        const rows = regions.length
        const cols = regions[0].length
        const cells = rows * cols

        // The first solution of the layout gives the values that can be displayed.
        const full = bruteForceTectonic(regions, emptyGivens(regions), 1)[0]

        let unique = 0
        let guessed = 0
        let hiddenUsed = 0
        let neighbourUsed = 0

        for (let subset = 0; subset < (1 << cells); subset++) {
            const givens: TectonicGrid = full.map((line, row) => line.map((value, col) =>
                (subset >> (row * cols + col)) & 1 ? value : null))

            const truth = bruteForceTectonic(regions, givens)
            const result = solveTectonic(puzzleOf(regions, givens), {trackDeductions: true, ...options})
            const label = `givens ${JSON.stringify(givens)}`

            // At least one solution exists: the givens come from one.
            expect(result.unresolved, label).toBe(false)
            expect(isValidTectonic(regions, result.solution!), label).toBe(true)
            expect(respectsGivens(givens, result.solution!), label).toBe(true)

            if (truth.length === 1) {
                unique++
                if (result.guesses > 0) guessed++
                if (result.deductions.some(deduction => deduction.technique === 'hidden single')) hiddenUsed++
                if (result.deductions.some(deduction => deduction.technique === 'neighbour')) neighbourUsed++

                expect(result.unique, label).toBe(true)
                expect(result.solution, label).toEqual(truth[0])
                // The rating: from 0 to 2 for the logic alone, then the guesses (3 for one guess), up to 5.
                if (result.guesses > 0) expect(result.difficultyRating, label).toBe(Math.min(result.guesses + 2, 5))
                else if (!options.neighbours) expect(result.difficultyRating, label).toBe(0)
                else expect([0, 1, 2], label).toContain(result.difficultyRating)

                // What the logic found is true, and was not displayed.
                for (const {row, col, value} of result.deductions) {
                    expect(givens[row][col], label).toBeNull()
                    expect(value, label).toBe(truth[0][row][col])
                }
            } else {
                expect(result.unique, label).toBe(false)
                expect(result.difficultyRating, label).toBeNull()
            }
        }

        // The loop must be a real test: unique puzzles exist, and on the bigger layouts the logic is really used.
        // With the first level only, some puzzles need a guess; with every level, the neighbours find cells and
        // no guess is needed any more (on the small layouts, the first level always finds everything).
        expect(unique).toBeGreaterThan(0)
        if (LAYOUTS_WITH_GUESS.has(name)) {
            expect(hiddenUsed).toBeGreaterThan(0)

            if (options.subsets) expect(neighbourUsed).toBeGreaterThan(0)
            else expect(guessed).toBeGreaterThan(0)
        }
    })
})

// ---------------------------------------------------------------------------
// The neighbours of a region
// ---------------------------------------------------------------------------

describe('the neighbours of a region', () => {
    // The first region is the left column of 3 cells: its values 1, 2 and 3 can only be there, and the cell in
    // the middle of the grid touches the three cells, so it cannot be 1, 2 or 3 even if no cell is solved.
    const regions = [[1, 2, 3], [1, 2, 2], [1, 2, 2]]
    const givens: TectonicGrid = [[null, null, null], [null, null, 3], [null, null, 5]]

    test('the puzzle has a unique solution', () => {
        expect(bruteForceTectonic(regions, givens)).toHaveLength(1)
    })

    test('a puzzle that needs the neighbours is solved without guess', () => {
        const truth = bruteForceTectonic(regions, givens)
        const result = solveTectonic(puzzleOf(regions, givens), {maxGuesses: 0})

        expect(result.unresolved).toBe(false)
        expect(result.unique).toBe(true)
        expect(result.guesses).toBe(0)
        expect(result.solution).toEqual(truth[0])
    })

    test('the rating of a puzzle that needs the neighbours is 1', () => {
        const result = solveTectonic(puzzleOf(regions, givens))

        expect(result.difficultyRating).toBe(1)
    })

    test('the rating of a puzzle that only needs the singles is 0', () => {
        expect(solveTectonic(puzzleOf([[1, 2, 2]], [[null, null, null]])).difficultyRating).toBe(0)
    })

    test('the rating of a puzzle that needs a guess starts above the logic', () => {
        const result = solveTectonic(puzzleOf(regions, givens), {neighbours: false, subsets: false})

        expect(result.guesses).toBeGreaterThanOrEqual(1)
        expect(result.difficultyRating).toBe(Math.min(result.guesses + 2, 5))
    })

    test('the cells found by the neighbours are recorded', () => {
        const result = solveTectonic(puzzleOf(regions, givens), {maxGuesses: 0, trackDeductions: true})

        expect(result.deductions.some(deduction => deduction.technique === 'neighbour')).toBe(true)
    })

    test('without the option, the same puzzle is not solved without guess', () => {
        const result = solveTectonic(puzzleOf(regions, givens), {maxGuesses: 0, neighbours: false})

        expect(result.unresolved).toBe(true)
        expect(result.solution).toBeNull()
    })

    test('a guess finds the same solution when the option is off', () => {
        const truth = bruteForceTectonic(regions, givens)
        const result = solveTectonic(puzzleOf(regions, givens), {neighbours: false})

        expect(result.unique).toBe(true)
        expect(result.solution).toEqual(truth[0])
        expect(result.guesses).toBeGreaterThanOrEqual(1)
    })
})

// ---------------------------------------------------------------------------
// The naked subsets
// ---------------------------------------------------------------------------

describe('the option subsets', () => {
    // The layouts where the naked subsets change some masks (the small layouts above never need them).
    const BIG_LAYOUTS: Record<string, number[][]> = {
        'two rows': [[1, 1, 1, 1, 1], [2, 2, 2, 2, 2]],
        'three columns': [[1, 2, 3], [1, 2, 3], [1, 2, 3], [1, 2, 3], [1, 2, 3]],
        'four rows': [[1, 1, 1, 1, 1], [2, 2, 2, 2, 2], [3, 3, 3, 3, 3], [4, 4, 4, 4, 4]],
    }

    /** A sequence of numbers between 0 and 1 that is always the same, so a failing puzzle can be found again. */
    const seededRandom = (seed: number) => () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff

    test.each(Object.entries(BIG_LAYOUTS))('layout "%s": the answers agree with the brute force, with and without', (_name, regions) => {
        const random = seededRandom(2024)
        const full = bruteForceTectonic(regions, emptyGivens(regions), 1)[0]

        for (let i = 0; i < 300; i++) {
            const density = 0.05 + random() * 0.4
            const givens: TectonicGrid = full.map(line => line.map(value => random() < density ? value : null))
            const label = `givens ${JSON.stringify(givens)}`

            const truth = bruteForceTectonic(regions, givens)
            const withSubsets = solveTectonic(puzzleOf(regions, givens), {subsets: true})
            const withoutSubsets = solveTectonic(puzzleOf(regions, givens), {subsets: false})

            for (const result of [withSubsets, withoutSubsets]) {
                expect(result.unresolved, label).toBe(false)
                expect(isValidTectonic(regions, result.solution!), label).toBe(true)
                expect(respectsGivens(givens, result.solution!), label).toBe(true)
                expect(result.unique, label).toBe(truth.length === 1)
            }

            if (truth.length === 1) {
                expect(withSubsets.solution, label).toEqual(truth[0])
                expect(withoutSubsets.solution, label).toEqual(truth[0])
            }
        }
    })

    test('a puzzle that the logic solves is solved with and without the option', () => {
        const regions = LAYOUTS['three regions']
        const givens: TectonicGrid = [[null, 4, 1, null], [null, null, null, 3], [null, null, null, null]]

        expect(solveTectonic(puzzleOf(regions, givens), {subsets: true}).solution)
            .toEqual(solveTectonic(puzzleOf(regions, givens), {subsets: false}).solution)
    })

    test('the option is on by default', () => {
        const regions = LAYOUTS['blocks and a bar']
        const puzzle = puzzleOf(regions, emptyGivens(regions))

        expect(solveTectonic(puzzle).guesses).toBe(solveTectonic(puzzle, {subsets: true}).guesses)
    })
})

// ---------------------------------------------------------------------------
// The puzzle is never changed
// ---------------------------------------------------------------------------

describe('the puzzle given to the solver', () => {
    test('is not modified', () => {
        const regions = LAYOUTS['three regions']
        const givens: TectonicGrid = [[1, null, null, null], [null, null, null, 2], [null, null, null, null]]
        const puzzle = puzzleOf(regions, givens)
        const copy = JSON.parse(JSON.stringify(puzzle))

        solveTectonic(puzzle)

        expect(puzzle).toEqual(copy)
    })
})
