import {afterEach, describe, expect, test, vi} from 'vitest'
import {Futoshiki} from "../src/games/futoshiki/futoshiki"
import {solveFutoshiki} from "../src/games/futoshiki/futoshiki.solver"
import type {FutoshikiConfig, FutoshikiPuzzle} from "../src/games/futoshiki/futoshiki.types"
import {bruteForceSolutions} from "./helpers/bruteForce"

/**
 * The option `clueWeight` of the generator: { values, signs }.
 *
 * The generator shuffles the clues (every value and every sign of a complete grid) before it tries to hide them
 * one by one. The weight of a kind of clue is its weight in this shuffle: the higher the weight, the earlier the
 * clue is tried, so the more likely it is hidden in the final puzzle.
 *
 *   - { values: 3, signs: 1 } is the default: few displayed values, many signs
 *   - { values: 1, signs: 3 }: many displayed values, few signs
 *   - the weights do not change the guarantee: the puzzle has exactly one solution
 *   - a weight must be a finite number above 0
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

const ZEN: Partial<FutoshikiConfig> = {maxGuesses: 2}

/** Generates a puzzle with a seeded Math.random. */
function generate(size: number, seed: number, config: Partial<FutoshikiConfig>): FutoshikiPuzzle {
    vi.spyOn(Math, 'random').mockImplementation(seededRandom(seed * 101 + size))
    const puzzle = new Futoshiki().generate(size, config).toPuzzle()
    vi.restoreAllMocks()

    return puzzle
}

const countGivens = (puzzle: FutoshikiPuzzle) => puzzle.givens.flat().filter(value => value !== null).length
const countSigns = (puzzle: FutoshikiPuzzle) =>
    [...puzzle.inequalities.right.flat(), ...puzzle.inequalities.bottom.flat()].filter(sign => sign !== null).length

/** The total number of displayed values and of signs of the puzzles generated with the same seeds. */
function totals(size: number, seeds: number, config: Partial<FutoshikiConfig>) {
    let givens = 0
    let signs = 0

    for (let seed = 1; seed <= seeds; seed++) {
        const puzzle = generate(size, seed, config)
        givens += countGivens(puzzle)
        signs += countSigns(puzzle)
    }

    return {givens, signs}
}

afterEach(() => {
    vi.restoreAllMocks()
})

describe('clueWeight - the default', () => {
    test('is 3 for the values and 1 for the signs', () => {
        for (let seed = 1; seed <= 6; seed++) {
            expect(generate(6, seed, ZEN), `seed ${seed}`)
                .toEqual(generate(6, seed, {...ZEN, clueWeight: {values: 3, signs: 1}}))
        }
    })

    test('is used when only one of the two weights is given', () => {
        // The missing weight takes its default value.
        const onlyValues = {...ZEN, clueWeight: {values: 3}} as unknown as Partial<FutoshikiConfig>
        const onlySigns = {...ZEN, clueWeight: {signs: 1}} as unknown as Partial<FutoshikiConfig>

        for (let seed = 1; seed <= 4; seed++) {
            const expected = generate(6, seed, ZEN)

            expect(generate(6, seed, onlyValues), `values, seed ${seed}`).toEqual(expected)
            expect(generate(6, seed, onlySigns), `signs, seed ${seed}`).toEqual(expected)
        }
    })

    test('is used when the weights are not given at all', () => {
        for (let seed = 1; seed <= 4; seed++) {
            expect(generate(5, seed, {...ZEN, clueWeight: undefined as never}), `seed ${seed}`)
                .toEqual(generate(5, seed, ZEN))
        }
    })
})

describe('clueWeight - what the weights change', () => {
    test('a higher weight on the values gives fewer displayed values', () => {
        const valuesFirst = totals(7, 8, {...ZEN, clueWeight: {values: 3, signs: 1}})
        const signsFirst = totals(7, 8, {...ZEN, clueWeight: {values: 1, signs: 3}})

        expect(valuesFirst.givens).toBeLessThan(signsFirst.givens)
    })

    test('a higher weight on the signs gives fewer signs', () => {
        const valuesFirst = totals(7, 8, {...ZEN, clueWeight: {values: 3, signs: 1}})
        const signsFirst = totals(7, 8, {...ZEN, clueWeight: {values: 1, signs: 3}})

        expect(signsFirst.signs).toBeLessThan(valuesFirst.signs)
    })

    test('the difference is large, not a small effect of chance', () => {
        const valuesFirst = totals(7, 8, {...ZEN, clueWeight: {values: 3, signs: 1}})
        const signsFirst = totals(7, 8, {...ZEN, clueWeight: {values: 1, signs: 3}})

        // About 7 displayed values against 17 on a 7x7: at least twice as many.
        expect(signsFirst.givens).toBeGreaterThan(2 * valuesFirst.givens)
    })

    test('equal weights are in between', () => {
        const valuesFirst = totals(7, 8, {...ZEN, clueWeight: {values: 3, signs: 1}})
        const equal = totals(7, 8, {...ZEN, clueWeight: {values: 1, signs: 1}})
        const signsFirst = totals(7, 8, {...ZEN, clueWeight: {values: 1, signs: 3}})

        expect(valuesFirst.givens).toBeLessThan(equal.givens)
        expect(equal.givens).toBeLessThan(signsFirst.givens)
        expect(signsFirst.signs).toBeLessThan(equal.signs)
        expect(equal.signs).toBeLessThan(valuesFirst.signs)
    })

    test('a very high weight on the values hides almost every value', () => {
        const heavy = totals(7, 8, {...ZEN, clueWeight: {values: 1000, signs: 1}})
        const normal = totals(7, 8, {...ZEN, clueWeight: {values: 3, signs: 1}})

        expect(heavy.givens).toBeLessThanOrEqual(normal.givens)
        expect(heavy.signs).toBeGreaterThanOrEqual(normal.signs)
    })

    test('what matters is the ratio of the weights, in both directions', () => {
        const signsHeavy = totals(7, 8, {...ZEN, clueWeight: {values: 1, signs: 1000}})
        const valuesHeavy = totals(7, 8, {...ZEN, clueWeight: {values: 1000, signs: 1}})

        // Signs hidden first: almost no sign is left, and many values. The opposite when the values come first.
        expect(signsHeavy.signs).toBeLessThan(valuesHeavy.signs)
        expect(signsHeavy.givens).toBeGreaterThan(valuesHeavy.givens)
    })

    test.each([5, 6, 7, 8])('size %i: the values come first when they weigh more', (size) => {
        const valuesFirst = totals(size, 6, {...ZEN, clueWeight: {values: 3, signs: 1}})
        const signsFirst = totals(size, 6, {...ZEN, clueWeight: {values: 1, signs: 3}})

        expect(valuesFirst.givens).toBeLessThan(signsFirst.givens)
        expect(valuesFirst.signs).toBeGreaterThan(signsFirst.signs)
    })

    test('the weights change the puzzle that a seed gives', () => {
        const normal = generate(6, 1, {...ZEN, clueWeight: {values: 3, signs: 1}})
        const other = generate(6, 1, {...ZEN, clueWeight: {values: 1, signs: 3}})

        expect(other).not.toEqual(normal)
    })

    test('the same weights and the same seed give the same puzzle', () => {
        const config = {...ZEN, clueWeight: {values: 2, signs: 5}}

        expect(generate(6, 3, config)).toEqual(generate(6, 3, config))
    })
})

describe('clueWeight - the puzzle keeps its guarantees', () => {
    const weights: [number, number][] = [[3, 1], [1, 3], [1, 1], [10, 1], [1, 10], [0.5, 2], [100, 0.01]]

    test.each(weights)('weights %f and %f: exactly one solution (solver)', (values, signs) => {
        for (const size of [4, 5, 6]) {
            const puzzle = generate(size, 2, {...ZEN, clueWeight: {values, signs}})

            expect(solveFutoshiki(puzzle).unique, `size ${size}`).toBe(true)
        }
    })

    test.each(weights)('weights %f and %f: exactly one solution (brute force)', (values, signs) => {
        for (let seed = 1; seed <= 3; seed++) {
            const puzzle = generate(4, seed, {...ZEN, clueWeight: {values, signs}})

            expect(bruteForceSolutions(puzzle, 2), `seed ${seed}`).toHaveLength(1)
        }
    })

    test('with no guess allowed, the puzzle is still solved by the logic alone', () => {
        const puzzle = generate(6, 4, {maxGuesses: 0, clueWeight: {values: 1, signs: 3}})

        expect(solveFutoshiki(puzzle, {maxGuesses: 0}).unique).toBe(true)
    })

    test('no sign leaves the grid, and the values are null or from 1 to the size', () => {
        const size = 6
        const puzzle = generate(size, 5, {...ZEN, clueWeight: {values: 1, signs: 4}})

        for (let i = 0; i < size; i++) {
            expect(puzzle.inequalities.right[i][size - 1]).toBeNull()
            expect(puzzle.inequalities.bottom[size - 1][i]).toBeNull()
        }
        for (const value of puzzle.givens.flat()) {
            if (value === null) continue

            expect(value).toBeGreaterThanOrEqual(1)
            expect(value).toBeLessThanOrEqual(size)
        }
    })

    test('the weights are not kept by the game: the next generation without them uses the default', () => {
        const game = new Futoshiki()
        vi.spyOn(Math, 'random').mockImplementation(seededRandom(7))
        game.generate(6, {...ZEN, clueWeight: {values: 1, signs: 5}})
        vi.restoreAllMocks()

        vi.spyOn(Math, 'random').mockImplementation(seededRandom(11))
        const second = game.generate(6, ZEN).toPuzzle()
        vi.restoreAllMocks()

        vi.spyOn(Math, 'random').mockImplementation(seededRandom(11))
        const fresh = new Futoshiki().generate(6, ZEN).toPuzzle()
        vi.restoreAllMocks()

        expect(second).toEqual(fresh)
    })
})

describe('clueWeight - a weight that is not valid', () => {
    test.each([0, -1, NaN, Infinity, -Infinity])('a weight of %f for the values is refused', (values) => {
        expect(() => new Futoshiki().generate(4, {...ZEN, clueWeight: {values, signs: 1}})).toThrow(/weight/)
    })

    test.each([0, -1, NaN, Infinity, -Infinity])('a weight of %f for the signs is refused', (signs) => {
        expect(() => new Futoshiki().generate(4, {...ZEN, clueWeight: {values: 1, signs}})).toThrow(/weight/)
    })

    test('a small positive weight is accepted', () => {
        expect(() => new Futoshiki().generate(4, {...ZEN, clueWeight: {values: 0.001, signs: 0.001}})).not.toThrow()
    })

    test('a weight of 0 is not replaced by the default: it is an error', () => {
        expect(() => new Futoshiki().generate(4, {...ZEN, clueWeight: {values: 0, signs: 1}})).toThrow()
    })
})

describe('clueWeight - the other options keep their meaning', () => {
    test('maxGuesses still bounds the guesses, whatever the weights', () => {
        for (const clueWeight of [{values: 3, signs: 1}, {values: 1, signs: 3}]) {
            const puzzle = generate(6, 6, {maxGuesses: 1, clueWeight})

            expect(solveFutoshiki(puzzle, {maxGuesses: 1}).unique).toBe(true)
        }
    })

    test('the puzzle that is generated does not depend on trackDeductions', () => {
        const config = {...ZEN, clueWeight: {values: 2, signs: 1}}

        expect(generate(5, 9, {...config, trackDeductions: true})).toEqual(generate(5, 9, config))
    })
})
