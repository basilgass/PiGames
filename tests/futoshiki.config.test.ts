import {afterEach, describe, expect, test, vi} from 'vitest'
import {Futoshiki} from "../src/futoshiki/futoshiki"
import {solveFutoshiki} from "../src/futoshiki/futoshiki.solver"
import type {FutoshikiConfig} from "../src/futoshiki/futoshiki.types"

/**
 * The options of `generate` are checked before the game is touched: an option that is given with a value that
 * is not valid is an error, and an option that is not given (or `undefined`) takes its default value.
 */

function seededRandom(seed: number): () => number {
    let a = seed

    return () => {
        a = (a + 0x6D2B79F5) | 0
        let t = Math.imul(a ^ (a >>> 15), 1 | a)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

const seeded = (seed: number) => vi.spyOn(Math, 'random').mockImplementation(seededRandom(seed))

const generate = (size: number, config?: Partial<FutoshikiConfig>) => new Futoshiki().generate(size, config as Partial<FutoshikiConfig>)

const asConfig = (config: object) => config as Partial<FutoshikiConfig>

afterEach(() => vi.restoreAllMocks())

describe('generate options - values of the wrong type', () => {
    test.each(['subsets', 'guesses', 'trackDeductions'])('%s must be a boolean', (key) => {
        for (const value of ['true', 'false', 1, 0, null, {}]) {
            expect(() => generate(4, asConfig({[key]: value})), `${key}: ${String(value)}`)
                .toThrow(new RegExp(`${key} must be a boolean`))
        }
    })

    test.each([true, false])('%s is accepted for the booleans', (value) => {
        expect(() => generate(3, {subsets: value, guesses: value, trackDeductions: value})).not.toThrow()
    })
})

describe('generate options - maxGuesses', () => {
    test.each([-1, -0.5, NaN, -Infinity, '2', null, true])('refuses a maxGuesses of %s', (value) => {
        expect(() => generate(4, asConfig({maxGuesses: value}))).toThrow(/maxGuesses/)
    })

    test.each([0, 1, 2, 50, Infinity])('accepts a maxGuesses of %s', (maxGuesses) => {
        expect(() => generate(3, {maxGuesses})).not.toThrow()
    })

    test('0 means no guess at all: it is not replaced by the default', () => {
        for (const seed of [1, 2, 3, 4, 5]) {
            seeded(seed)
            const puzzle = generate(6, {maxGuesses: 0}).toPuzzle()
            vi.restoreAllMocks()

            expect(solveFutoshiki(puzzle, {guesses: false}).unique, `seed ${seed}`).toBe(true)
        }
    })
})

describe('generate options - false and 0 are values, not missing options', () => {
    test('guesses: false gives a puzzle that the logic alone solves', () => {
        for (const seed of [1, 2, 3, 4, 5]) {
            seeded(seed)
            const puzzle = generate(6, {guesses: false}).toPuzzle()
            vi.restoreAllMocks()

            expect(solveFutoshiki(puzzle, {guesses: false}).unique, `seed ${seed}`).toBe(true)
        }
    })

    test('subsets: false gives a puzzle that the basic logic alone solves', () => {
        for (const seed of [1, 2, 3, 4, 5]) {
            seeded(seed)
            const puzzle = generate(6, {guesses: false, subsets: false}).toPuzzle()
            vi.restoreAllMocks()

            expect(solveFutoshiki(puzzle, {guesses: false, subsets: false}).unique, `seed ${seed}`).toBe(true)
        }
    })

    test('minDifficulty: 0 is the same as no minDifficulty', () => {
        seeded(9)
        const reference = generate(5, {maxGuesses: 2}).toPuzzle()
        vi.restoreAllMocks()

        seeded(9)
        expect(generate(5, {maxGuesses: 2, minDifficulty: 0}).toPuzzle()).toEqual(reference)
    })
})

describe('generate options - missing options take their default', () => {
    test('options that are undefined are the same as options that are not given', () => {
        seeded(5)
        const reference = generate(5, {maxGuesses: 2}).toPuzzle()
        vi.restoreAllMocks()

        seeded(5)
        const given = generate(5, asConfig({
            maxGuesses: 2,
            subsets: undefined,
            guesses: undefined,
            minDifficulty: undefined,
            maxAttempts: undefined,
            trackDeductions: undefined,
            clueWeight: {values: undefined, signs: undefined}
        })).toPuzzle()

        expect(given).toEqual(reference)
    })

    test('an empty config is the same as no config', () => {
        seeded(6)
        const reference = generate(5).toPuzzle()
        vi.restoreAllMocks()

        seeded(6)
        expect(generate(5, {}).toPuzzle()).toEqual(reference)
    })

    test('a clueWeight that is empty keeps both defaults', () => {
        seeded(7)
        const reference = generate(5).toPuzzle()
        vi.restoreAllMocks()

        seeded(7)
        expect(generate(5, {clueWeight: {}} as unknown as Partial<FutoshikiConfig>).toPuzzle()).toEqual(reference)
    })
})

describe('generate options - the config of the caller', () => {
    test('is never modified, even when it is frozen', () => {
        const config = Object.freeze({
            maxGuesses: 2,
            minDifficulty: 2,
            maxAttempts: 5,
            clueWeight: Object.freeze({values: 2, signs: 1})
        })
        const copy = structuredClone(config)

        expect(() => generate(5, config)).not.toThrow()
        expect(config).toEqual(copy)
    })

    test('can be used again: a first call does not change the defaults of the next ones', () => {
        seeded(3)
        const reference = generate(5).toPuzzle()
        vi.restoreAllMocks()

        generate(5, {clueWeight: {values: 1, signs: 5}})

        seeded(3)
        expect(generate(5).toPuzzle()).toEqual(reference)
    })
})

describe('generate options - the game is not changed when an option is rejected', () => {
    const invalid: [string, object][] = [
        ['a subsets that is not a boolean', {subsets: 'yes'}],
        ['a guesses that is not a boolean', {guesses: 1}],
        ['a trackDeductions that is not a boolean', {trackDeductions: 'no'}],
        ['a negative maxGuesses', {maxGuesses: -1}],
        ['a minDifficulty above 6', {minDifficulty: 7}],
        ['a maxAttempts of 0', {maxAttempts: 0}],
        ['a weight of 0 for the values', {clueWeight: {values: 0, signs: 1}}],
        ['a weight of NaN for the signs', {clueWeight: {values: 1, signs: NaN}}]
    ]

    test.each(invalid)('with %s', (_, config) => {
        const game = generate(4, {maxGuesses: 2})
        const before = game.toPuzzle()
        const events: unknown[] = []
        game.onChange(event => events.push(event))

        expect(() => game.generate(6, asConfig(config))).toThrow()

        expect(game.toPuzzle()).toEqual(before)
        expect(game.size).toBe(4)
        expect(events).toEqual([])
    })
})
