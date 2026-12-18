import {afterEach, describe, expect, test, vi} from 'vitest'
import {Futoshiki} from "../src/games/futoshiki/futoshiki"
import type {FutoshikiDeductionTechnique} from "../src/games/futoshiki/futoshiki.types"
import type {HintType} from "../src/core/types/solver.types"

/**
 * The hint of a game:
 *
 *   hint(): { row, col, value, kind } | null
 *
 *   - kind "wrong": a value written by the player is not the one of the solution. It comes first,
 *     and the hint is the first wrong cell in reading order, with the value of the solution.
 *   - kind "single", "inequality", "hidden single" or "subset": the next cell that the logic finds, without
 *     any guess. It is a cell that is still empty, with the value of the solution, and the kind is the technique.
 *   - null: no hint to give. The puzzle has no unique solution, the grid is complete, or the logic is stuck
 *     (the next step needs a guess).
 *
 * The hint never changes the game.
 */

const text = (...lines: string[]) => lines.join('\n')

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

// A puzzle with a unique solution, with the two last cells hidden.
// 1 2 3
// 2 3 1
// 3 1 2
const partial = () => new Futoshiki().parse(text(
    '1 2 3',
    '     ',
    '2 3 1',
    '     ',
    '3 _ _'
))

const TECHNIQUES = ['single', 'inequality', 'hidden single', 'subset']

/** Generates a game with a seeded Math.random. */
function generated(size: number, seed: number, config: Parameters<Futoshiki['generate']>[1]): Futoshiki {
    vi.spyOn(Math, 'random').mockImplementation(seededRandom(seed * 101 + size))
    const game = new Futoshiki().generate(size, config)
    vi.restoreAllMocks()

    return game
}

/** The games whose logic does not finish the grid: some cells need a guess. */
function needingGuess(size: number, count: number): Futoshiki[] {
    const games: Futoshiki[] = []

    for (let seed = 1; seed <= 200 && games.length < count; seed++) {
        const game = generated(size, seed, {maxGuesses: 3})

        if (game.hint() !== null) {
            // The grid is solved by the logic alone when following the hints reaches the end.
            const copy = new Futoshiki().fromPuzzle(game.toPuzzle())
            for (let step = 0; step < size * size; step++) {
                const hint = copy.hint()
                if (hint === null) break
                copy.setUserValue(hint.row, hint.col, hint.value)
            }
            if (!copy.isSolved()) games.push(game)
        }
    }

    return games
}

/** Plays the hints, one after the other, until there is none; gives the hints. */
function followHints(game: Futoshiki): HintType<FutoshikiDeductionTechnique>[] {
    const hints: HintType<FutoshikiDeductionTechnique>[] = []

    for (let step = 0; step < game.rows * game.cols; step++) {
        const hint = game.hint()
        if (hint === null) break

        hints.push(hint)
        game.setUserValue(hint.row, hint.col, hint.value)
    }

    return hints
}

afterEach(() => {
    vi.restoreAllMocks()
})

describe('hint - the logic', () => {
    test('gives a cell that is empty, with the value of the solution', () => {
        const game = partial()
        const hint = game.hint()!

        expect(game.getCellValue(game.grid[hint.row][hint.col])).toBeNull()
        expect(hint.value).toBe(game.getSolution()![hint.row][hint.col])
    })

    test('gives the technique as the kind', () => {
        expect(partial().hint()!.kind).toBe('single')
    })

    test('never gives a cell of the puzzle', () => {
        const game = partial()
        const hint = game.hint()!

        expect(game.isGiven(hint.row, hint.col)).toBe(false)
    })

    test('is the same one when it is asked twice: it does not change the game', () => {
        const game = partial()
        const first = game.hint()
        const snapshot = game.toSnapshot()

        expect(game.hint()).toEqual(first)
        expect(game.toSnapshot()).toEqual(snapshot)
    })

    test('does not touch the values, the notes or the contradictions of the player', () => {
        const game = partial()
        game.setUserValue(2, 1, 1)
        game.toggleUserCandidate(2, 2, 2)
        const snapshot = game.toSnapshot()
        const flags = game.grid.map(row => row.map(cell => ({...cell.contradiction})))

        game.hint()

        expect(game.toSnapshot()).toEqual(snapshot)
        expect(game.grid.map(row => row.map(cell => ({...cell.contradiction})))).toEqual(flags)
    })

    test('skips the cells that the player has already filled', () => {
        const game = partial()
        const first = game.hint()!
        game.setUserValue(first.row, first.col, first.value)

        const second = game.hint()!

        expect(`${second.row},${second.col}`).not.toBe(`${first.row},${first.col}`)
        expect(game.getCellValue(game.grid[second.row][second.col])).toBeNull()
    })

    test('works when the player fills the cells in another order', () => {
        const game = partial()
        // The player starts with the last cell: the hint is then the other one.
        game.setUserValue(2, 2, 2)
        const hint = game.hint()!

        expect(hint).toMatchObject({row: 2, col: 1, value: 1})
    })

    test('is null when the grid is complete', () => {
        const game = partial()
        game.setUserValue(2, 1, 1)
        game.setUserValue(2, 2, 2)

        expect(game.isSolved()).toBe(true)
        expect(game.hint()).toBeNull()
    })

    test('is null when the puzzle has no unique solution', () => {
        expect(new Futoshiki().emptyGrid(3).hint()).toBeNull()
        expect(new Futoshiki().parse(text('1 1 _', '     ', '_ _ _', '     ', '_ _ _')).hint()).toBeNull()
    })
})

describe('hint - a wrong value comes first', () => {
    test('gives the wrong cell, with the value of the solution', () => {
        const game = partial()
        game.setUserValue(2, 1, 2)

        expect(game.hint()).toEqual({row: 2, col: 1, value: 1, kind: 'wrong'})
    })

    test('comes before a logical hint, even when the other cell could be found', () => {
        const game = partial()
        game.setUserValue(2, 1, 3)

        expect(game.hint()!.kind).toBe('wrong')
    })

    test('is the first wrong cell in reading order when there are several', () => {
        const game = partial()
        game.setUserValue(2, 2, 1)
        game.setUserValue(2, 1, 2)

        expect(game.hint()).toMatchObject({row: 2, col: 1, kind: 'wrong'})
    })

    test('is found for a value that breaks no rule: only the solution tells', () => {
        const game = new Futoshiki().parse(text('1 2 _', '     ', '2 _ _', '     ', '_ _ _'))
        game.setUserValue(1, 2, 3)

        expect(game.validateUserValues()).toEqual([])
        expect(game.hint()).toMatchObject({row: 1, col: 2, kind: 'wrong', value: 1})
    })

    test('goes away when the value is corrected', () => {
        const game = partial()
        game.setUserValue(2, 1, 2)
        expect(game.hint()!.kind).toBe('wrong')

        game.setUserValue(2, 1, 1)

        expect(game.hint()).toMatchObject({row: 2, col: 2})
        expect(game.hint()!.kind).not.toBe('wrong')
    })

    test('goes away when the value is cleared', () => {
        const game = partial()
        game.setUserValue(2, 1, 2)
        game.clearUserValue(2, 1)

        expect(game.hint()!.kind).not.toBe('wrong')
    })
})

describe('hint - following the hints', () => {
    test.each([4, 5, 6, 7])('a puzzle solved by the logic alone, size %i: the hints lead to the solution', (size) => {
        for (let seed = 1; seed <= 4; seed++) {
            const game = generated(size, seed, {maxGuesses: 0})
            const hints = followHints(game)

            expect(game.isSolved(), `seed ${seed}`).toBe(true)
            expect(hints.length, `seed ${seed}`).toBeGreaterThan(0)
        }
    })

    test('every hint is a right value on an empty cell, and the kind is a technique', () => {
        const game = generated(6, 3, {maxGuesses: 0})
        const solution = game.getSolution()!

        for (const hint of followHints(game)) {
            expect(hint.value).toBe(solution[hint.row][hint.col])
            expect(TECHNIQUES).toContain(hint.kind)
        }
    })

    test('the number of hints is the number of empty cells', () => {
        const game = generated(6, 5, {maxGuesses: 0})
        const empty = game.grid.flat().filter(cell => cell.given === null).length

        expect(followHints(game)).toHaveLength(empty)
    })

    test('never gives the same cell twice', () => {
        const hints = followHints(generated(7, 2, {maxGuesses: 0}))
        const cells = hints.map(hint => `${hint.row},${hint.col}`)

        expect(new Set(cells).size).toBe(cells.length)
    })

    test('a player who fills the cells in the reverse order still gets right hints', () => {
        const game = generated(6, 4, {maxGuesses: 0})
        const solution = game.getSolution()!
        const empty = game.grid.flat().filter(cell => cell.given === null)

        // The player writes half of the cells, starting from the end: the hints must stay right.
        for (const cell of empty.slice().reverse().slice(0, Math.floor(empty.length / 2))) {
            game.setUserValue(cell.row, cell.col, solution[cell.row][cell.col])
        }

        for (const hint of followHints(game)) {
            expect(hint.value).toBe(solution[hint.row][hint.col])
            expect(hint.kind).not.toBe('wrong')
        }
        expect(game.isSolved()).toBe(true)
    })
})

describe('hint - a puzzle that needs a guess', () => {
    test('the generator did find puzzles of this kind', () => {
        expect(needingGuess(6, 3).length).toBeGreaterThan(0)
    })

    test('the hints stay right, and stop before the end when the logic is stuck', () => {
        for (const game of needingGuess(6, 4)) {
            const solution = game.getSolution()!
            const hints = followHints(game)

            for (const hint of hints) expect(hint.value).toBe(solution[hint.row][hint.col])

            expect(hints.length).toBeGreaterThan(0)
            expect(game.isSolved()).toBe(false)
            expect(game.hint()).toBeNull()
        }
    })

    test('when the logic is stuck, nothing is wrong: the player only needs a guess', () => {
        for (const game of needingGuess(6, 3)) {
            followHints(game)

            expect(game.checkUserValues()).toEqual([])
        }
    })

    test('there are still empty cells when the hints stop', () => {
        for (const game of needingGuess(6, 3)) {
            followHints(game)

            expect(game.grid.flat().some(cell => game.getCellValue(cell) === null)).toBe(true)
        }
    })
})

describe('hint - after a guess of the player', () => {
    /** The player writes the right value in the first empty cell, as a guess that turns out to be good. */
    function guess(game: Futoshiki) {
        const solution = game.getSolution()!
        const empty = game.grid.flat().find(cell => game.getCellValue(cell) === null)!

        game.setUserValue(empty.row, empty.col, solution[empty.row][empty.col])
    }

    test('the values of the player are used: a right guess lets the logic go on', () => {
        const games = needingGuess(6, 4)
        expect(games.length).toBeGreaterThan(0)

        const unlocked = games.filter(game => {
            followHints(game)
            expect(game.hint()).toBeNull()

            guess(game)

            return game.hint() !== null || game.isSolved()
        })

        expect(unlocked.length).toBeGreaterThan(0)
    })

    test('hints and guesses alternate until the puzzle is solved, and no hint is ever wrong', () => {
        for (const game of needingGuess(6, 3)) {
            const solution = game.getSolution()!

            for (let step = 0; step < game.rows * game.cols && !game.isSolved(); step++) {
                const hint = game.hint()

                if (hint === null) {
                    guess(game)
                } else {
                    expect(hint.kind).not.toBe('wrong')
                    expect(hint.value).toBe(solution[hint.row][hint.col])
                    game.setUserValue(hint.row, hint.col, hint.value)
                }
            }

            expect(game.isSolved()).toBe(true)
        }
    })
})

describe('hint - after the puzzle changes', () => {
    test('follows a new puzzle: the hint of the previous one is forgotten', () => {
        const game = partial()
        const before = game.hint()
        expect(before).not.toBeNull()

        game.parse(text('1 2 3', '     ', '2 _ 1', '     ', '3 1 2'))

        expect(game.hint()).toMatchObject({row: 1, col: 1, value: 3})
    })

    test('follows a sign or a given that is changed', () => {
        const game = partial()
        game.setGiven(2, 1, 1)

        expect(game.hint()).toMatchObject({row: 2, col: 2, value: 2})
    })

    test('works on a game restored from a snapshot, with its values', () => {
        const source = partial()
        source.setUserValue(2, 1, 1)
        const restored = new Futoshiki().fromSnapshot(source.toSnapshot())

        expect(restored.hint()).toMatchObject({row: 2, col: 2, value: 2})
    })
})
