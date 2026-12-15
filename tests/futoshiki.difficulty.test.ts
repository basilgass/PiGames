import {beforeEach, describe, expect, test, vi} from 'vitest'
import {Futoshiki} from "../src/games/futoshiki/futoshiki"
import {FUTOSHIKI_PRESETS} from "../src/games/futoshiki/futoshiki.generator"
import {rateDifficulty} from "./helpers/rateDifficulty"
import * as solver from "../src/games/futoshiki/futoshiki.solver"
import {emptyPuzzle, puzzleOf} from "./helpers/puzzleBuilder"

/**
 * game.getDifficulty(): the level of the puzzle (0 to 6) or null, read from the search that gives the solution.
 * The search is made once, and kept until the puzzle changes.
 */

// The solver is wrapped to count its calls: the real one is still the one that runs.
vi.mock("../src/games/futoshiki/futoshiki.solver", async (importOriginal) => {
    const actual = await importOriginal<typeof import("../src/games/futoshiki/futoshiki.solver")>()
    return {...actual, solveFutoshiki: vi.fn(actual.solveFutoshiki)}
})

const searches = () => vi.mocked(solver.solveFutoshiki).mock.calls.length

// One puzzle for each level (the same as in futoshiki.rating.test.ts).
const levels = [
    () => puzzleOf('_ _ _', '', '_>_ _', '', '_>_>_'),
    () => puzzleOf('_ _ _>_ _', '      v', '_>_>_ _ _', '', '_ _<_ _<_', '      v', '_ _ _<_>_', '        ^', '_>_ _ _ _'),
    () => puzzleOf('2 _ _ _', 'v', '_ _<_<_', '', '_ _<_ _', '', '_ _ _>_'),
    () => puzzleOf('2<_ _ _ _', '      v', '_ _ 5 _ _', '        ^', '_ _ _ _>_', '', '_ _>_ _>_', '      v', '_<_<_ _ _'),
    () => puzzleOf('_>_ _ _ _', '      v', '_ _ 3 _ _', '^', '_ _>_ 3 _', '', '_ _ _ _>_', '    v ^ v', '_<_ _ _ _'),
    () => puzzleOf('2 _ _ _ _', '    v', '_ _<_ _<_', '', '_ _>_ 4 _', '  ^', '_ _>_ _ 3', '^', '_>_ _ _>_'),
    () => puzzleOf('3 _ _ _>_', '  v', '2 _ _>_ _', '^ ^     ^', '_ _ _ _ _', '  v', '_ _ _ _ _', '    v   ^', '_ _ _ _ _')
]

// The braces matter: a function that is returned by beforeEach is called after the test, as a cleanup.
beforeEach(() => {
    vi.mocked(solver.solveFutoshiki).mockClear()
})

describe('getDifficulty - the level', () => {
    test.each(levels.map((puzzle, level) => [level, puzzle] as const))('gives %i for the known puzzle of this level', (level, puzzle) => {
        expect(new Futoshiki().fromPuzzle(puzzle()).getDifficulty()).toBe(level)
    })

    test('is the same as rateDifficulty on the puzzle of the game', () => {
        for (const puzzle of levels) {
            const game = new Futoshiki().fromPuzzle(puzzle())

            expect(game.getDifficulty()).toBe(rateDifficulty(game.toPuzzle()))
        }
    })

    test('is null when the puzzle has several solutions', () => {
        expect(new Futoshiki().fromPuzzle(emptyPuzzle(3)).getDifficulty()).toBeNull()
    })

    test('is null when the puzzle has no solution', () => {
        expect(new Futoshiki().fromPuzzle(puzzleOf('1 1 _', '', '_ _ _', '', '_ _ _')).getDifficulty()).toBeNull()
    })

    test('works on a puzzle that was read with parse', () => {
        const game = new Futoshiki().parse(['2 _ _ _', 'v      ', '_ _<_<_', '       ', '_ _<_ _', '       ', '_ _ _>_'].join('\n'))

        expect(game.getDifficulty()).toBe(2)
    })

    test('a puzzle that was generated has at least the level asked', () => {
        for (let i = 0; i < 5; i++) {
            expect(new Futoshiki().generate(7, FUTOSHIKI_PRESETS.expert).getDifficulty()).toBeGreaterThanOrEqual(2)
        }
    })
})

describe('getDifficulty - the search is made once', () => {
    test('a second call does not search again', () => {
        const game = new Futoshiki().fromPuzzle(levels[3]())
        vi.mocked(solver.solveFutoshiki).mockClear()

        game.getDifficulty()
        game.getDifficulty()

        expect(searches()).toBe(1)
    })

    test('the solution and the level share the same search', () => {
        const game = new Futoshiki().fromPuzzle(levels[3]())
        vi.mocked(solver.solveFutoshiki).mockClear()

        game.getSolution()
        game.getDifficulty()
        game.isSolved()

        expect(searches()).toBe(1)
    })

    test('the level first, then the solution: still one search', () => {
        const game = new Futoshiki().fromPuzzle(levels[3]())
        vi.mocked(solver.solveFutoshiki).mockClear()

        game.getDifficulty()
        game.getSolution()

        expect(searches()).toBe(1)
    })

    test('what the player enters does not change the level, nor start a search', () => {
        const game = new Futoshiki().fromPuzzle(levels[2]())
        const level = game.getDifficulty()
        vi.mocked(solver.solveFutoshiki).mockClear()

        game.setUserValue(0, 1, 3)
        game.toggleUserCandidate(0, 2, 1)

        expect(game.getDifficulty()).toBe(level)
        expect(searches()).toBe(0)
    })
})

describe('getDifficulty - the puzzle changes', () => {
    test.each([
        ['clearGiven', (game: Futoshiki) => game.clearGiven(1, 1)],
        ['setGiven', (game: Futoshiki) => game.setGiven(0, 0, 2)],
        ['setSign', (game: Futoshiki) => game.setSign(0, 0, null, 'right')]
    ])('%s forgets the level: a new search follows the new puzzle', (_, change) => {
        const game = new Futoshiki().fromPuzzle(levels[1]())
        game.getDifficulty()
        vi.mocked(solver.solveFutoshiki).mockClear()

        change(game)
        const level = game.getDifficulty()

        expect(searches()).toBe(1)
        expect(level).toBe(rateDifficulty(game.toPuzzle()))
    })

    test('a new grid gives its own level', () => {
        const game = new Futoshiki().fromPuzzle(levels[0]())
        expect(game.getDifficulty()).toBe(0)

        game.fromPuzzle(levels[3]())

        expect(game.getDifficulty()).toBe(3)
    })

    test('null for a puzzle without a unique solution, then a level again for the next grid', () => {
        const game = new Futoshiki().fromPuzzle(emptyPuzzle(3))
        expect(game.getDifficulty()).toBeNull()

        game.fromPuzzle(levels[0]())

        expect(game.getDifficulty()).toBe(0)
    })

    test('the level goes back to null when the puzzle loses its unique solution', () => {
        const game = new Futoshiki().fromPuzzle(levels[0]())
        expect(game.getDifficulty()).toBe(0)

        game.clearGiven(2, 0)
        game.setSign(2, 0, null, 'right')
        game.setSign(2, 1, null, 'right')

        expect(game.getDifficulty()).toBe(rateDifficulty(game.toPuzzle()))
    })
})

describe('getDifficulty - it reads, it does not change', () => {
    test('emits no event and does not touch the history', () => {
        const game = new Futoshiki().fromPuzzle(levels[2]())
        game.setUserValue(0, 1, 3)
        const events: unknown[] = []
        game.onChange(event => events.push(event))

        game.getDifficulty()

        expect(events).toEqual([])
        expect(game.canUndo()).toBe(true)
        expect(game.canRedo()).toBe(false)
    })

    test('does not change the puzzle', () => {
        const game = new Futoshiki().fromPuzzle(levels[3]())
        const before = JSON.stringify(game.toPuzzle())

        game.getDifficulty()

        expect(JSON.stringify(game.toPuzzle())).toBe(before)
    })
})
