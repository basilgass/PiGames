import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest'
import {Futoshiki} from "../src/games/futoshiki/futoshiki"
import {generateFutoshikiPuzzle} from "../src/games/futoshiki/futoshiki.generator"
import {solveFutoshiki} from "../src/games/futoshiki/futoshiki.solver"
import type {FutoshikiPuzzle} from "../src/games/futoshiki/futoshiki.types"
import {bruteForceSolutions, isValidSolution} from "./helpers/bruteForce"

/**
 * Expected API of the generator:
 *
 *   generateFutoshikiPuzzle(puzzle: Futoshiki, config?: Partial<FutoshikiConfig>): FutoshikiPuzzle
 *
 *   - puzzle is an empty Futoshiki of the wanted size (emptyGrid(size)); its size is the one used
 *     (the size validation is done by Futoshiki, not by the generator)
 *   - the puzzle has exactly one solution (checked by the solver AND by the brute force)
 *   - the puzzle is minimal: hiding any remaining given or sign makes the solution ambiguous
 *   - the puzzle is well formed: size x size grids, a hidden given is 0, a hidden sign is null,
 *     no sign on the last column (right) or on the last row (bottom)
 *   - the generator must use Math.random only: with a seeded Math.random, the result is reproducible
 *   - config (subsets, guesses, maxGuesses) is given to the solver; the tests below use the defaults
 */

const generate = (size: number): FutoshikiPuzzle =>
    generateFutoshikiPuzzle(new Futoshiki().emptyGrid(size))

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

const clone = (puzzle: FutoshikiPuzzle): FutoshikiPuzzle => structuredClone(puzzle)

const countGivens = (puzzle: FutoshikiPuzzle): number => puzzle.givens.flat().filter(v => v !== null).length
const countSigns = (puzzle: FutoshikiPuzzle): number =>
    [...puzzle.inequalities.right.flat(), ...puzzle.inequalities.bottom.flat()].filter(s => s !== null).length

beforeEach(() => {
    vi.spyOn(Math, 'random').mockImplementation(seededRandom(20261128))
})

afterEach(() => {
    vi.restoreAllMocks()
})

describe('generateFutoshikiPuzzle - arguments', () => {
    test.each([3, 4, 5, 6, 7, 8, 9])('size %i is accepted', (size) => {
        expect(() => generate(size)).not.toThrow()
    }, 30000)

    test('the size of the given Futoshiki is the size of the puzzle', () => {
        const futoshiki = new Futoshiki().emptyGrid(5)

        expect(generateFutoshikiPuzzle(futoshiki).size).toBe(5)
    })
})

describe('generateFutoshikiPuzzle - shape', () => {
    test.each([3, 4, 5, 6])('size %i: grids are size x size and the size is kept', (size) => {
        const puzzle = generate(size)

        expect(puzzle.size).toBe(size)
        for (const grid of [puzzle.givens, puzzle.inequalities.right, puzzle.inequalities.bottom]) {
            expect(grid).toHaveLength(size)
            grid.forEach(row => expect(row).toHaveLength(size))
        }
    })

    test.each([3, 4, 5, 6])('size %i: givens are null (hidden) or between 1 and size', (size) => {
        const puzzle = generate(size)

        for (const value of puzzle.givens.flat()) {
            if (value === null) continue

            expect(Number.isInteger(value)).toBe(true)
            expect(value).toBeGreaterThanOrEqual(1)
            expect(value).toBeLessThanOrEqual(size)
        }
    })

    test.each([3, 4, 5, 6])('size %i: signs are "<", ">" or null', (size) => {
        const puzzle = generate(size)

        for (const sign of [...puzzle.inequalities.right.flat(), ...puzzle.inequalities.bottom.flat()]) {
            expect([ '<', '>', null ]).toContain(sign)
        }
    })

    test.each([3, 4, 5, 6])('size %i: no sign leaves the grid', (size) => {
        const puzzle = generate(size)

        for (let i = 0; i < size; i++) {
            expect(puzzle.inequalities.right[i][size - 1]).toBeNull()
            expect(puzzle.inequalities.bottom[size - 1][i]).toBeNull()
        }
    })
})

describe('generateFutoshikiPuzzle - uniqueness', () => {
    test.each([3, 4, 5, 6, 7])('size %i: the solver finds exactly one solution', (size) => {
        const result = solveFutoshiki(generate(size))

        expect(result.unique).toBe(true)
        expect(result.ambiguousCells).toEqual([])
    })

    test.each([3, 4, 5])('size %i: the brute force finds exactly one solution', (size) => {
        const puzzle = generate(size)

        expect(bruteForceSolutions(puzzle, 2)).toHaveLength(1)
    })

    test.each([3, 4, 5, 6, 7])('size %i: the solution is a valid Latin square that respects every clue', (size) => {
        const puzzle = generate(size)

        expect(isValidSolution(puzzle, solveFutoshiki(puzzle).solution)).toBe(true)
    })

    test('9x9 is generated and unique', () => {
        const puzzle = generate(9)

        expect(solveFutoshiki(puzzle).unique).toBe(true)
    }, 30000)

    test('many seeds on small sizes: always unique and valid', () => {
        for (let seed = 1; seed <= 40; seed++) {
            vi.spyOn(Math, 'random').mockImplementation(seededRandom(seed))
            const size = 3 + (seed % 3)
            const puzzle = generate(size)
            const result = solveFutoshiki(puzzle)

            expect(result.unique, `seed ${seed}, size ${size}`).toBe(true)
            expect(isValidSolution(puzzle, result.solution), `seed ${seed}, size ${size}`).toBe(true)
        }
    })
})

describe('generateFutoshikiPuzzle - minimality', () => {
    test.each([3, 4, 5, 6])('size %i: hiding any remaining given makes the puzzle ambiguous', (size) => {
        const puzzle = generate(size)

        for (let row = 0; row < size; row++) {
            for (let col = 0; col < size; col++) {
                if (puzzle.givens[row][col] === null) continue

                const weakened = clone(puzzle)
                weakened.givens[row][col] = null

                expect(solveFutoshiki(weakened).unique, `given (${row},${col}) is useless`).toBe(false)
            }
        }
    })

    test.each([3, 4, 5, 6])('size %i: hiding any remaining sign makes the puzzle ambiguous', (size) => {
        const puzzle = generate(size)

        for (const direction of ['right', 'bottom'] as const) {
            for (let row = 0; row < size; row++) {
                for (let col = 0; col < size; col++) {
                    if (puzzle.inequalities[direction][row][col] === null) continue

                    const weakened = clone(puzzle)
                    weakened.inequalities[direction][row][col] = null

                    expect(solveFutoshiki(weakened).unique, `${direction} sign (${row},${col}) is useless`).toBe(false)
                }
            }
        }
    })

    test.each([4, 5, 6])('size %i: the puzzle is not the complete grid (something was hidden)', (size) => {
        const puzzle = generate(size)
        const maxGivens = size * size
        const maxSigns = 2 * size * (size - 1)

        expect(countGivens(puzzle) + countSigns(puzzle)).toBeLessThan(maxGivens + maxSigns)
        expect(countGivens(puzzle)).toBeLessThan(maxGivens)
    })
})

describe('generateFutoshikiPuzzle - randomness', () => {
    test('same seed, same puzzle', () => {
        vi.spyOn(Math, 'random').mockImplementation(seededRandom(7))
        const first = generate(5)

        vi.spyOn(Math, 'random').mockImplementation(seededRandom(7))
        const second = generate(5)

        expect(second).toEqual(first)
    })

    test('different seeds give different puzzles', () => {
        const puzzles = new Set<string>()

        for (let seed = 1; seed <= 10; seed++) {
            vi.spyOn(Math, 'random').mockImplementation(seededRandom(seed))
            puzzles.add(JSON.stringify(generate(5)))
        }

        expect(puzzles.size).toBeGreaterThan(1)
    })

    test('two successive calls do not return the same object', () => {
        const first = generate(4)
        const second = generate(4)

        expect(second).not.toBe(first)
        expect(second.givens).not.toBe(first.givens)
    })
})