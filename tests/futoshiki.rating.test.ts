import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest'
import {Futoshiki} from "../src/games/futoshiki/futoshiki"
import {FUTOSHIKI_PRESETS} from "../src/games/futoshiki/futoshiki.generator"
import {solveFutoshiki} from "../src/games/futoshiki/futoshiki.solver"
import {rateDifficulty} from "./helpers/rateDifficulty"
import {emptyPuzzle, puzzleOf} from "./helpers/puzzleBuilder"

/**
 * rateDifficulty(puzzle): the level of a puzzle, from 0 to 6, or null when it has not exactly one solution.
 *
 *   - L0: the basic logic is enough (singles, inequalities, hidden singles)
 *   - L1: the logic needs the subsets
 *   - L2 to L6: the search needs 1, 2, 3, 4, then 5 or more guesses
 */

// One puzzle for each level, found with generated grids (seeded) and rated by hand with the solver.
const level0 = () => puzzleOf(
    '_ _ _',
    '',
    '_>_ _',
    '',
    '_>_>_'
)

const level1 = () => puzzleOf(
    '_ _ _>_ _',
    '      v',
    '_>_>_ _ _',
    '',
    '_ _<_ _<_',
    '      v',
    '_ _ _<_>_',
    '        ^',
    '_>_ _ _ _'
)

const level2 = () => puzzleOf(
    '2 _ _ _',
    'v',
    '_ _<_<_',
    '',
    '_ _<_ _',
    '',
    '_ _ _>_'
)

const level3 = () => puzzleOf(
    '2<_ _ _ _',
    '      v',
    '_ _ 5 _ _',
    '        ^',
    '_ _ _ _>_',
    '',
    '_ _>_ _>_',
    '      v',
    '_<_<_ _ _'
)

const level4 = () => puzzleOf(
    '_>_ _ _ _',
    '      v',
    '_ _ 3 _ _',
    '^',
    '_ _>_ 3 _',
    '',
    '_ _ _ _>_',
    '    v ^ v',
    '_<_ _ _ _'
)

const level5 = () => puzzleOf(
    '2 _ _ _ _',
    '    v',
    '_ _<_ _<_',
    '',
    '_ _>_ 4 _',
    '  ^',
    '_ _>_ _ 3',
    '^',
    '_>_ _ _>_'
)

const level6 = () => puzzleOf(
    '3 _ _ _>_',
    '  v',
    '2 _ _>_ _',
    '^ ^     ^',
    '_ _ _ _ _',
    '  v',
    '_ _ _ _ _',
    '    v   ^',
    '_ _ _ _ _'
)

describe('rateDifficulty - levels', () => {
    test.each([
        [0, level0],
        [1, level1],
        [2, level2],
        [3, level3],
        [4, level4],
        [5, level5],
        [6, level6]
    ])('rates the known puzzle of level %i', (level, puzzle) => {
        expect(rateDifficulty(puzzle())).toBe(level)
    })

    test('L0 and L1 are solved without a guess, from L2 the level follows the guesses', () => {
        expect(solveFutoshiki(level0()).guesses).toBe(0)
        expect(solveFutoshiki(level1()).guesses).toBe(0)
        expect(solveFutoshiki(level2()).guesses).toBe(1)
        expect(solveFutoshiki(level3()).guesses).toBe(2)
        expect(solveFutoshiki(level4()).guesses).toBe(3)
        expect(solveFutoshiki(level5()).guesses).toBe(4)
    })

    test('the level never goes above 6, however many guesses are needed', () => {
        expect(solveFutoshiki(level6()).guesses).toBeGreaterThanOrEqual(5)
        expect(rateDifficulty(level6())).toBe(6)
    })
})

describe('SolverResult.difficultyRating', () => {
    const fixtures = [level0, level1, level2, level3, level4, level5, level6]

    test.each(fixtures.map((puzzle, level) => [level, puzzle] as const))(
        'gives the level %i from a single search, as rateDifficulty does',
        (level, puzzle) => {
            expect(solveFutoshiki(puzzle()).difficultyRating).toBe(level)
            expect(rateDifficulty(puzzle())).toBe(level)
        }
    )

    test('is null when the puzzle has several solutions or none', () => {
        expect(solveFutoshiki(emptyPuzzle(3)).difficultyRating).toBeNull()
        expect(solveFutoshiki(puzzleOf('1 1 _', '', '_ _ _', '', '_ _ _')).difficultyRating).toBeNull()
    })

    test('is null when the search stopped early', () => {
        expect(solveFutoshiki(level3(), {maxGuesses: 1}).difficultyRating).toBeNull()
        expect(solveFutoshiki(level1(), {maxGuesses: 0, subsets: false}).difficultyRating).toBeNull()
    })

    test('is given when the search is limited but goes to the end', () => {
        expect(solveFutoshiki(level3(), {maxGuesses: 2}).difficultyRating).toBe(3)
        expect(solveFutoshiki(level0(), {maxGuesses: 0, subsets: false}).difficultyRating).toBe(0)
    })

    test('counts the subsets as soon as one of them changes a candidate', () => {
        expect(solveFutoshiki(level1(), {maxGuesses: 0}).difficultyRating).toBe(1)
    })

    test('depends on the options: without subsets a guess replaces them', () => {
        expect(solveFutoshiki(level1(), {subsets: false}).difficultyRating).toBeGreaterThanOrEqual(2)
    })
})

describe('rateDifficulty - puzzles without one solution', () => {
    test('returns null for a puzzle with several solutions', () => {
        expect(rateDifficulty(emptyPuzzle(3))).toBeNull()
        expect(rateDifficulty(puzzleOf('_ _ _', '', '_ _ _', '', '_ _ _'))).toBeNull()
    })

    test('returns null for a puzzle with no solution', () => {
        expect(rateDifficulty(puzzleOf('1 1 _', '', '_ _ _', '', '_ _ _'))).toBeNull()
        expect(rateDifficulty(puzzleOf('_<_ _', 'v ^', '_>_ _', '', '_ _ _'))).toBeNull()
    })
})

describe('rateDifficulty - general behaviour', () => {
    test('does not modify the puzzle', () => {
        const puzzle = level2()
        const copy = JSON.parse(JSON.stringify(puzzle))

        rateDifficulty(puzzle)

        expect(puzzle).toEqual(copy)
    })

    test('gives the same level twice', () => {
        expect(rateDifficulty(level3())).toBe(rateDifficulty(level3()))
    })

    test('works on the puzzle of a game', () => {
        const game = new Futoshiki().parse([
            '2 _ _ _',
            'v      ',
            '_ _<_<_',
            '       ',
            '_ _<_ _',
            '       ',
            '_ _ _>_'
        ].join('\n'))

        expect(rateDifficulty(game.toPuzzle())).toBe(2)
    })
})

describe('rateDifficulty - generated puzzles follow the options of the generator', () => {
    let spy: ReturnType<typeof vi.spyOn>

    beforeEach(() => {
        let a = 20260512
        spy = vi.spyOn(Math, 'random').mockImplementation(() => {
            a = (a + 0x6D2B79F5) | 0
            let t = Math.imul(a ^ (a >>> 15), 1 | a)
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296
        })
    })

    afterEach(() => spy.mockRestore())

    const rateOfMany = (config: Parameters<Futoshiki['generate']>[1], size = 5, count = 8) =>
        Array.from({length: count}, () => rateDifficulty(new Futoshiki().generate(size, config).toPuzzle()))

    test('without guesses and without subsets, every puzzle is L0', () => {
        expect(rateOfMany({maxGuesses: 0, subsets: false}).every(level => level === 0)).toBe(true)
    })

    test('without guesses, every puzzle is L0 or L1', () => {
        expect(rateOfMany({maxGuesses: 0}).every(level => level === 0 || level === 1)).toBe(true)
    })

    test.each([1, 2, 3])('with maxGuesses %i, no puzzle is above the level maxGuesses + 1', (maxGuesses) => {
        const levels = rateOfMany({maxGuesses})

        expect(levels.every(level => level !== null && level <= maxGuesses + 1)).toBe(true)
    })

    test.each(Object.keys(FUTOSHIKI_PRESETS) as (keyof typeof FUTOSHIKI_PRESETS)[])(
        'a puzzle of the preset %s is rated (it has one solution)',
        (name) => {
            expect(rateOfMany(FUTOSHIKI_PRESETS[name], 5, 4).every(level => level !== null)).toBe(true)
        }
    )
})
