import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest'
import {generateTectonic, TECTONIC_PRESETS} from "../src/games/tectonic/tectonic.generator"
import {solveTectonic} from "../src/games/tectonic/tectonic.solver"
import {Tectonic} from "../src/games/tectonic/tectonic"
import {getRegionSizes} from "../src/games/tectonic/tectonic.helpers"
import type {TectonicConfig, TectonicPuzzle} from "../src/games/tectonic/tectonic.types"
import type {GridSize} from "../src/core/types/game.types"
import {bruteForceTectonic, isValidTectonic, respectsGivens} from "./helpers/tectonicBruteForce"

/**
 * Expected API of the generator:
 *
 *   generateTectonic(size: GridSize, config?: Partial<TectonicConfig>): TectonicPuzzle
 *
 *   - the puzzle has the rows and the columns that were asked, and the regions of a puzzle that `Tectonic` accepts
 *   - the puzzle has exactly one solution (checked by the solver, and by the brute force on the small grids)
 *   - the puzzle is minimal for the options of the solver that it was made with (`maxGuesses`, `neighbours`, `subsets`):
 *     hiding any remaining given makes the solution ambiguous, or too hard to prove with these options
 *   - the regions respect `maxRegionSize` and `allowSingletons`
 *   - the generator uses Math.random only: with a seeded Math.random, the result is reproducible
 *   - an error when no grid could be built (a grid of one cell without region of one cell, for instance)
 */

/** Small deterministic random generator, so that a failure can always be reproduced. */
function seededRandom(seed: number): () => number {
    let a = seed

    return () => {
        a = (a + 0x6D2B79F5) | 0
        let t = Math.imul(a ^ (a >>> 15), 1 | a)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t

        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

const SEED = 20261222

beforeEach(() => {
    vi.spyOn(Math, 'random').mockImplementation(seededRandom(SEED))
})

afterEach(() => {
    vi.restoreAllMocks()
})

const PRESETS = Object.keys(TECTONIC_PRESETS) as (keyof typeof TECTONIC_PRESETS)[]

/** The sizes of the tests: the generator is fast on these, with every preset. */
const SIZES: [string, GridSize][] = [
    ['5x5', {rows: 5, cols: 5}],
    ['6x8', {rows: 6, cols: 8}],
    ['8x8', {rows: 8, cols: 8}],
    ['5x12', {rows: 5, cols: 12}],
    ['12x5', {rows: 12, cols: 5}],
]

const countGivens = (puzzle: TectonicPuzzle) => puzzle.givens.flat().filter(v => v !== null).length

/** The properties that every generated puzzle must have. */
function expectGoodPuzzle(puzzle: TectonicPuzzle, size: GridSize) {
    // The shape
    expect(puzzle.rows).toBe(size.rows)
    expect(puzzle.cols).toBe(size.cols)
    expect(puzzle.givens).toHaveLength(size.rows)
    expect(puzzle.regions).toHaveLength(size.rows)
    for (const row of [...puzzle.givens, ...puzzle.regions]) expect(row).toHaveLength(size.cols)

    // The game accepts it: regions numbered from 1, in one piece, and a given never above the size of its region
    expect(new Tectonic().isValidPuzzle(puzzle)).toBe(true)

    // Exactly one solution, that keeps the givens
    const result = solveTectonic(puzzle)
    expect(result.unique).toBe(true)
    expect(isValidTectonic(puzzle.regions, result.solution!)).toBe(true)
    expect(respectsGivens(puzzle.givens, result.solution!)).toBe(true)
}

describe('generateTectonic - the puzzle', () => {
    describe.each(PRESETS)('preset %s', (preset) => {
        test.each(SIZES)('size %s: well formed, with one solution', (_name, size) => {
            expectGoodPuzzle(generateTectonic(size, TECTONIC_PRESETS[preset]), size)
        })
    })

    // The greatest grid: the regions are drawn again and again until some have a solution, so it takes a little longer.
    test.each(PRESETS)('the size 12x12 works with the preset %s', (preset) => {
        expectGoodPuzzle(generateTectonic({rows: 12, cols: 12}, TECTONIC_PRESETS[preset]), {rows: 12, cols: 12})
    }, 30000)

    test('no option at all: the default options are used', () => {
        expectGoodPuzzle(generateTectonic({rows: 6, cols: 6}), {rows: 6, cols: 6})
    })

    test('the solution is the one that the brute force finds, and only one (small grids)', () => {
        for (const preset of PRESETS) {
            const puzzle = generateTectonic({rows: 5, cols: 5}, TECTONIC_PRESETS[preset])
            const solutions = bruteForceTectonic(puzzle.regions, puzzle.givens)

            expect(solutions).toHaveLength(1)
            expect(solveTectonic(puzzle).solution).toEqual(solutions[0])
        }
    })

    test('the puzzle is minimal for its options: hiding any given makes the solution ambiguous', () => {
        // The limit of guesses and the techniques are the ones of the preset: a puzzle of the preset `easy` is made for
        // the simplest logic, and a solver that has more would prove more of the puzzles unique.
        for (const preset of PRESETS) {
            const puzzle = generateTectonic({rows: 6, cols: 6}, TECTONIC_PRESETS[preset])

            puzzle.givens.forEach((line, row) => line.forEach((value, col) => {
                if (value === null) return

                const hidden = structuredClone(puzzle)
                hidden.givens[row][col] = null

                expect(solveTectonic(hidden, TECTONIC_PRESETS[preset]).unique, `preset ${preset}, given at ${row},${col}`).toBe(false)
            }))
        }
    })

    test('some values are given, and not all of them', () => {
        const puzzle = generateTectonic({rows: 8, cols: 8}, TECTONIC_PRESETS.medium)

        expect(countGivens(puzzle)).toBeGreaterThan(0)
        expect(countGivens(puzzle)).toBeLessThan(64)
    })
})

describe('generateTectonic - the options of the regions', () => {
    test.each([5, 6, 7, 9])('no region has more than %i cells', (maxRegionSize) => {
        for (let i = 0; i < 3; i++) {
            const puzzle = generateTectonic({rows: 6, cols: 6}, {maxRegionSize})

            for (const count of getRegionSizes(puzzle.regions).values()) expect(count).toBeLessThanOrEqual(maxRegionSize)
        }
    })

    test('without singletons, every region has two cells or more', () => {
        for (let i = 0; i < 5; i++) {
            const puzzle = generateTectonic({rows: 8, cols: 8}, {maxRegionSize: 6, allowSingletons: false})

            expect([...getRegionSizes(puzzle.regions).values()].includes(1)).toBe(false)
        }
    })

    test('the options are not changed by the generator', () => {
        const config: Partial<TectonicConfig> = {maxRegionSize: 6, allowSingletons: false, maxGuesses: 3}

        generateTectonic({rows: 6, cols: 6}, config)

        expect(config).toEqual({maxRegionSize: 6, allowSingletons: false, maxGuesses: 3})
    })
})

describe('generateTectonic - the options of the solver', () => {
    test('with maxGuesses at 0, the puzzle is solved by the logic alone', () => {
        const puzzle = generateTectonic({rows: 6, cols: 6}, {maxGuesses: 0})
        const result = solveTectonic(puzzle, {maxGuesses: 0})

        expect(result.unique).toBe(true)
        expect(result.guesses).toBe(0)
    })

    test('with neighbours and subsets off, the puzzle is still solved, by the simplest logic', () => {
        const puzzle = generateTectonic({rows: 6, cols: 6}, {maxGuesses: 0, neighbours: false, subsets: false})
        const result = solveTectonic(puzzle, {maxGuesses: 0, neighbours: false, subsets: false})

        expect(result.unique).toBe(true)
        expect(result.difficultyRating).toBe(0)
    })
})

describe('generateTectonic - the random numbers', () => {
    test('the same seed gives the same puzzle', () => {
        vi.spyOn(Math, 'random').mockImplementation(seededRandom(7))
        const first = generateTectonic({rows: 7, cols: 7}, TECTONIC_PRESETS.medium)

        vi.spyOn(Math, 'random').mockImplementation(seededRandom(7))
        const second = generateTectonic({rows: 7, cols: 7}, TECTONIC_PRESETS.medium)

        expect(second).toEqual(first)
    })

    test('two seeds give two puzzles', () => {
        vi.spyOn(Math, 'random').mockImplementation(seededRandom(1))
        const first = generateTectonic({rows: 7, cols: 7}, TECTONIC_PRESETS.medium)

        vi.spyOn(Math, 'random').mockImplementation(seededRandom(2))
        const second = generateTectonic({rows: 7, cols: 7}, TECTONIC_PRESETS.medium)

        expect(second).not.toEqual(first)
    })
})

describe('generateTectonic - when no grid can be built', () => {
    test('a grid of one cell without region of one cell: an error', () => {
        expect(() => generateTectonic({rows: 1, cols: 1}, {allowSingletons: false})).toThrow(Error)
    })
})

describe('Tectonic.generate - with the game', () => {
    test.each(PRESETS)('the preset %s gives a game with one solution', (preset) => {
        const game = new Tectonic().generate({rows: 6, cols: 6}, TECTONIC_PRESETS[preset])

        expect(game.getSize()).toEqual({rows: 6, cols: 6})
        expect(game.hasUniqueSolution()).toBe(true)
        expect(game.getSolution()).not.toBeNull()
    })
})
