import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest'
import {Takuzu} from "../src/games/takuzu/takuzu"
import {Futoshiki} from "../src/games/futoshiki/futoshiki"
import {Tectonic} from "../src/games/tectonic/tectonic"
import {TAKUZU_PRESETS} from "../src/games/takuzu/takuzu.generator"
import {FUTOSHIKI_PRESETS} from "../src/games/futoshiki/futoshiki.generator"
import {TECTONIC_PRESETS} from "../src/games/tectonic/tectonic.generator"
import {solveTakuzu} from "../src/games/takuzu/takuzu.solver"
import {solveFutoshiki} from "../src/games/futoshiki/futoshiki.solver"
import {solveTectonic} from "../src/games/tectonic/tectonic.solver"

/**
 * What the presets of every game promise. `maxGuesses` is a ceiling: the game gives 20 when a preset does not say, so
 * a preset that must give a puzzle for the logic alone has to say `maxGuesses: 0`, and the puzzles of the first levels
 * are checked here: they are solved without any guess.
 *
 * The puzzles are made with a seeded `Math.random`, so a failure can always be reproduced.
 */

/** Small deterministic random generator. */
function seededRandom(seed: number): () => number {
    let a = seed

    return () => {
        a = (a + 0x6D2B79F5) | 0
        let t = Math.imul(a ^ (a >>> 15), 1 | a)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t

        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

beforeEach(() => {
    vi.spyOn(Math, 'random').mockImplementation(seededRandom(20261223))
})

afterEach(() => {
    vi.restoreAllMocks()
})

const PUZZLES = 6

describe('the presets of Takuzu', () => {
    test.each([8, 10])('easy and medium give puzzles solved by the logic alone (size %i)', (size) => {
        for (const preset of ['easy', 'medium'] as const) {
            for (let i = 0; i < PUZZLES; i++) {
                const puzzle = new Takuzu().generate(size, TAKUZU_PRESETS[preset]).toPuzzle()
                const result = solveTakuzu(puzzle, {maxGuesses: 0})

                expect(result.unique, `${preset} ${size} #${i}`).toBe(true)
                expect(result.guesses).toBe(0)
            }
        }
    })

    test.each([8, 10])('hard needs two guesses at most, and expert four (size %i)', (size) => {
        for (const [preset, limit] of [['hard', 2], ['expert', 4]] as const) {
            for (let i = 0; i < PUZZLES; i++) {
                const puzzle = new Takuzu().generate(size, TAKUZU_PRESETS[preset]).toPuzzle()
                const result = solveTakuzu(puzzle)

                expect(result.unique, `${preset} ${size} #${i}`).toBe(true)
                expect(result.guesses, `${preset} ${size} #${i}`).toBeLessThanOrEqual(limit)
            }
        }
    }, 30000)
})

describe('the presets of Futoshiki', () => {
    test.each([5, 7])('easy, medium and hard give puzzles solved by the logic alone (size %i)', (size) => {
        for (const preset of ['easy', 'medium', 'hard'] as const) {
            for (let i = 0; i < PUZZLES; i++) {
                const puzzle = new Futoshiki().generate(size, FUTOSHIKI_PRESETS[preset]).toPuzzle()
                const result = solveFutoshiki(puzzle, {maxGuesses: 0})

                expect(result.unique, `${preset} ${size} #${i}`).toBe(true)
                expect(result.guesses).toBe(0)
            }
        }
    }, 30000)

    test.each([5, 7])('easy is solved without the subsets (size %i)', (size) => {
        for (let i = 0; i < PUZZLES; i++) {
            const puzzle = new Futoshiki().generate(size, FUTOSHIKI_PRESETS.easy).toPuzzle()

            expect(solveFutoshiki(puzzle, {maxGuesses: 0, subsets: false}).unique, `easy ${size} #${i}`).toBe(true)
        }
    })

    test.each([5, 7])('expert needs two guesses at most (size %i)', (size) => {
        for (let i = 0; i < PUZZLES; i++) {
            const puzzle = new Futoshiki().generate(size, FUTOSHIKI_PRESETS.expert).toPuzzle()
            const result = solveFutoshiki(puzzle)

            expect(result.unique, `expert ${size} #${i}`).toBe(true)
            expect(result.guesses, `expert ${size} #${i}`).toBeLessThanOrEqual(2)
        }
    }, 30000)
})

describe('the presets of Tectonic', () => {
    const generate = (preset: keyof typeof TECTONIC_PRESETS, size: number) =>
        new Tectonic().generate({rows: size, cols: size}, TECTONIC_PRESETS[preset]).toPuzzle()

    test.each([8, 12])('easy and medium give puzzles solved by the logic alone (size %i)', (size) => {
        for (const preset of ['easy', 'medium'] as const) {
            for (let i = 0; i < PUZZLES; i++) {
                const puzzle = generate(preset, size)
                const result = solveTectonic(puzzle, {maxGuesses: 0})

                expect(result.unique, `${preset} ${size} #${i}`).toBe(true)
                expect(result.guesses).toBe(0)
            }
        }
    }, 60000)

    test.each([8, 12])('hard needs two guesses at most, and expert four (size %i)', (size) => {
        for (const [preset, limit] of [['hard', 2], ['expert', 4]] as const) {
            for (let i = 0; i < PUZZLES; i++) {
                const result = solveTectonic(generate(preset, size))

                expect(result.unique, `${preset} ${size} #${i}`).toBe(true)
                expect(result.guesses, `${preset} ${size} #${i}`).toBeLessThanOrEqual(limit)
            }
        }
    }, 60000)

    test.each([8, 12])('expert asks for a guess in most of its puzzles (size %i)', (size) => {
        let needGuess = 0

        for (let i = 0; i < PUZZLES; i++) {
            if (solveTectonic(generate('expert', size), {maxGuesses: 0}).unresolved) needGuess++
        }

        // Measured: every puzzle of the preset (the level 2 is asked, and the logic alone gives 2 at most)
        expect(needGuess).toBeGreaterThanOrEqual(PUZZLES - 1)
    }, 60000)

    test('the level grows from the easy puzzles to the expert ones', () => {
        const levels = {easy: 0, medium: 0, hard: 0, expert: 0}

        for (const preset of Object.keys(levels) as (keyof typeof levels)[]) {
            for (let i = 0; i < PUZZLES; i++) levels[preset] += solveTectonic(generate(preset, 10)).difficultyRating ?? 0
        }

        // Measured at 10x10 and 12x12: easy and medium about 1, hard 1.5 to 3, expert 3.5 to 4.5
        expect(levels.easy).toBeLessThanOrEqual(levels.hard)
        expect(levels.medium).toBeLessThanOrEqual(levels.hard)
        expect(levels.hard).toBeLessThan(levels.expert)
    }, 60000)
})
