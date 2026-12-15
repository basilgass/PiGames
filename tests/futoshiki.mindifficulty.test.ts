import {afterEach, describe, expect, test, vi} from 'vitest'
import {Futoshiki} from "../src/games/futoshiki/futoshiki"
import {FUTOSHIKI_PRESETS} from "../src/games/futoshiki/futoshiki.generator"
import {solveFutoshiki} from "../src/games/futoshiki/futoshiki.solver"
import {rateDifficulty} from "./helpers/rateDifficulty"
import type {FutoshikiConfig, FutoshikiPuzzle} from "../src/games/futoshiki/futoshiki.types"

/**
 * minDifficulty: the generator makes new puzzles until one is rated at least that level, then gives it.
 * The number of attempts is limited: when the level is not reached, the best puzzle is given.
 *
 * A seeded Math.random makes every attempt reproducible: with the same seed, `generate` without
 * `minDifficulty` gives the first attempt of `generate` with it.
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

const generate = (size: number, config?: Partial<FutoshikiConfig>): Futoshiki => new Futoshiki().generate(size, config)

const rating = (game: Futoshiki) => rateDifficulty(game.toPuzzle())

const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8]
const MANY_SEEDS = Array.from({length: 30}, (_, i) => i + 100)

afterEach(() => vi.restoreAllMocks())

describe('minDifficulty - reaching the level', () => {
    test.each([1, 2, 3])('gives a puzzle of at least L%i on a 7x7 with 2 guesses at most', (minDifficulty) => {
        for (const seed of SEEDS) {
            seeded(seed)

            const game = generate(7, {maxGuesses: 2, minDifficulty})

            expect(rating(game), `seed ${seed}`).toBeGreaterThanOrEqual(minDifficulty)
        }
    })

    test('gives a puzzle of at least L1 when the logic alone is allowed', () => {
        for (const seed of SEEDS) {
            seeded(seed)

            const game = generate(7, {maxGuesses: 0, subsets: true, minDifficulty: 1})

            expect(rating(game), `seed ${seed}`).toBeGreaterThanOrEqual(1)
            expect(rating(game), `seed ${seed}`).toBeLessThanOrEqual(1)
        }
    })

    test.each(['hard', 'expert'] as const)('the preset %s reaches its level on a 7x7', (name) => {
        const minDifficulty = FUTOSHIKI_PRESETS[name].minDifficulty!

        for (const seed of SEEDS) {
            seeded(seed)

            expect(rating(generate(7, FUTOSHIKI_PRESETS[name])), `seed ${seed}`).toBeGreaterThanOrEqual(minDifficulty)
        }
    })

    test('the puzzle still has exactly one solution', () => {
        for (const seed of SEEDS) {
            seeded(seed)

            const puzzle = generate(6, {maxGuesses: 2, minDifficulty: 2}).toPuzzle()

            expect(solveFutoshiki(puzzle).unique, `seed ${seed}`).toBe(true)
        }
    })

    test('the puzzle is the one that the game holds, whatever the number of attempts', () => {
        seeded(3)
        const game = generate(6, {maxGuesses: 2, minDifficulty: 2})
        const puzzle: FutoshikiPuzzle = game.toPuzzle()

        expect(new Futoshiki().fromPuzzle(puzzle).toPuzzle()).toEqual(puzzle)
        expect(game.getSolution()).not.toBeNull()
    })
})

describe('minDifficulty - without effect', () => {
    test.each([undefined, 0])('minDifficulty %s gives the same puzzle as no option', (minDifficulty) => {
        seeded(11)
        const reference = generate(6, {maxGuesses: 2}).toPuzzle()

        vi.restoreAllMocks()
        seeded(11)
        const given = generate(6, {maxGuesses: 2, minDifficulty}).toPuzzle()

        expect(given).toEqual(reference)
    })

    test('a level that the first puzzle already reaches gives the first puzzle', () => {
        seeded(21)
        const first = generate(7, {maxGuesses: 2})
        const level = rating(first)!

        vi.restoreAllMocks()
        seeded(21)
        const same = generate(7, {maxGuesses: 2, minDifficulty: level})

        expect(same.toPuzzle()).toEqual(first.toPuzzle())
    })
})

describe('minDifficulty - level out of reach', () => {
    test('ends and gives a puzzle with one solution when the level cannot be reached', () => {
        // A 3x3 never needs 3 guesses.
        for (const seed of SEEDS) {
            seeded(seed)

            const puzzle = generate(3, {maxGuesses: 2, minDifficulty: 3}).toPuzzle()

            expect(solveFutoshiki(puzzle).unique, `seed ${seed}`).toBe(true)
        }
    })

    test('gives the best attempt, never a worse one than the first', () => {
        for (const seed of SEEDS) {
            seeded(seed)
            const firstRating = rating(generate(5, {maxGuesses: 2}))!

            vi.restoreAllMocks()
            seeded(seed)
            const rated = rating(generate(5, {maxGuesses: 2, minDifficulty: 3}))!

            expect(rated, `seed ${seed}`).toBeGreaterThanOrEqual(firstRating)
        }
    })

    // With the same seed, the first attempts of `generate` with a level are the puzzles of the successive
    // calls of `generate` without it. The game must hold the best of them, not the last one. A 4x4 never reaches
    // L3, so every attempt is made.
    test('the game holds the best attempt, not the last one', () => {
        for (const seed of MANY_SEEDS) {
            seeded(seed)
            const firstFive = Array.from({length: 5}, () => rating(generate(4, {maxGuesses: 2}))!)

            vi.restoreAllMocks()
            seeded(seed)
            const game = generate(4, {maxGuesses: 2, minDifficulty: 3})

            expect(rating(game), `seed ${seed}`).toBeGreaterThanOrEqual(Math.max(...firstFive))
        }
    })

    test('makes new attempts: some seeds give a better puzzle than their first attempt', () => {
        let better = 0

        for (const seed of SEEDS) {
            seeded(seed)
            const firstRating = rating(generate(5, {maxGuesses: 2}))!

            vi.restoreAllMocks()
            seeded(seed)
            const rated = rating(generate(5, {maxGuesses: 2, minDifficulty: 3}))!

            if (rated > firstRating) better++
        }

        expect(better).toBeGreaterThan(0)
    })
})

describe('maxAttempts', () => {
    // A 4x4 never reaches L3, so every allowed attempt is made. With the same seed, the attempts are the puzzles of
    // the successive calls of `generate` without a level: the result must be the first best one of them.
    const expectedBest = (seed: number, attempts: number) => {
        seeded(seed)

        let best: FutoshikiPuzzle | null = null
        let bestRating = -1

        for (let i = 0; i < attempts; i++) {
            const puzzle = generate(4, {maxGuesses: 2}).toPuzzle()
            const level = rateDifficulty(puzzle)!

            if (level > bestRating) {
                bestRating = level
                best = puzzle
            }
        }

        vi.restoreAllMocks()
        return best!
    }

    test.each([1, 2, 3, 5, 10])('makes exactly %i attempts when the level is out of reach', (maxAttempts) => {
        for (const seed of MANY_SEEDS) {
            const expected = expectedBest(seed, maxAttempts)

            seeded(seed)
            const given = generate(4, {maxGuesses: 2, minDifficulty: 3, maxAttempts}).toPuzzle()
            vi.restoreAllMocks()

            expect(given, `seed ${seed}`).toEqual(expected)
        }
    })

    test('1 attempt gives the first puzzle, as without a level', () => {
        for (const seed of SEEDS) {
            seeded(seed)
            const first = generate(5, {maxGuesses: 2}).toPuzzle()

            vi.restoreAllMocks()
            seeded(seed)
            const given = generate(5, {maxGuesses: 2, minDifficulty: 3, maxAttempts: 1}).toPuzzle()
            vi.restoreAllMocks()

            expect(given, `seed ${seed}`).toEqual(first)
        }
    })

    test('stops at the first attempt that reaches the level, whatever the limit', () => {
        seeded(21)
        const first = generate(7, {maxGuesses: 2})
        const level = rating(first)!

        vi.restoreAllMocks()
        seeded(21)
        const same = generate(7, {maxGuesses: 2, minDifficulty: level, maxAttempts: 20})

        expect(same.toPuzzle()).toEqual(first.toPuzzle())
    })

    test('the default limit is 10 attempts', () => {
        for (const seed of MANY_SEEDS.slice(0, 8)) {
            const expected = expectedBest(seed, 10)

            seeded(seed)
            const given = generate(4, {maxGuesses: 2, minDifficulty: 3}).toPuzzle()
            vi.restoreAllMocks()

            expect(given, `seed ${seed}`).toEqual(expected)
        }
    })
})

describe('minDifficulty and maxAttempts - invalid values', () => {
    test.each([-1, 7, 1.5, NaN, Infinity])('rejects a minDifficulty of %s', (minDifficulty) => {
        expect(() => generate(5, {minDifficulty})).toThrow(RangeError)
        expect(() => generate(5, {minDifficulty})).toThrow(/difficulty must be an integer between 0 and 6/)
    })

    test.each([0, -1, 21, 2.5, NaN, Infinity])('rejects a maxAttempts of %s', (maxAttempts) => {
        expect(() => generate(5, {maxAttempts})).toThrow(RangeError)
        expect(() => generate(5, {maxAttempts})).toThrow(/attempts must be an integer between 1 and 20/)
    })

    test.each([0, 1, 6])('accepts a minDifficulty of %i', (minDifficulty) => {
        expect(() => generate(3, {minDifficulty, maxAttempts: 2})).not.toThrow()
    })

    test.each([1, 20])('accepts a maxAttempts of %i', (maxAttempts) => {
        expect(() => generate(3, {maxAttempts})).not.toThrow()
    })

    test('the game is not changed when an option is rejected', () => {
        const game = generate(4, {maxGuesses: 2})
        const before = game.toPuzzle()
        const events: unknown[] = []
        game.onChange(event => events.push(event))

        expect(() => game.generate(6, {minDifficulty: 9})).toThrow(RangeError)
        expect(() => game.generate(6, {maxAttempts: 0})).toThrow(RangeError)

        expect(game.toPuzzle()).toEqual(before)
        expect(events).toEqual([])
    })
})
