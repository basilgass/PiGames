import {describe, expect, test, vi} from 'vitest'
import {Takuzu} from "../src/games/takuzu/takuzu"
import {solveTakuzu} from "../src/games/takuzu/takuzu.solver"
import type {TakuzuPuzzle} from "../src/games/takuzu/takuzu.types"
import {bruteForceTakuzu, isValidTakuzu, respectsGivens} from "./helpers/takuzuBruteForce"

/**
 * A generated puzzle must have exactly one solution, and the givens must be the smallest set that keeps it so.
 * The brute force is the judge for the small sizes; for the larger ones it would be too slow, and the solver
 * (already tested against the brute force) is used.
 *
 * Generating can be slow: the tests ask for a long time, and each one is run on its own.
 */
const SLOW = 60_000

const countGivens = (puzzle: TakuzuPuzzle) => puzzle.givens.flat().filter(v => v !== null).length

describe('Takuzu.generate - the game', () => {
    test('returns the game, with a grid of the right size', () => {
        const t = new Takuzu()

        expect(t.generate(4)).toBe(t)
        expect(t.getSize()).toEqual({rows: 4, cols: 4})
        expect(t.grid).toHaveLength(4)
    })

    test('replaces the previous game, and the values of the player are gone', () => {
        const t = new Takuzu().emptyGrid(6).setUserValue(0, 0, 1)

        t.generate(4)

        expect(t.getSize()).toEqual({rows: 4, cols: 4})
        expect(t.grid.flat().every(cell => cell.userValue === null)).toBe(true)
    })

    test('tells the listeners once, with a grid event', () => {
        const listener = vi.fn()
        const t = new Takuzu()
        t.onChange(listener)

        t.generate(4)

        expect(listener).toHaveBeenCalledTimes(1)
        expect(listener).toHaveBeenCalledWith({type: 'grid', size: {rows: 4, cols: 4}})
    })

    test.each([0, 2, 3, 5, 21, 4.5])('refuses the size %s, and keeps the game', (size) => {
        const t = new Takuzu().emptyGrid(6)

        expect(() => t.generate(size)).toThrow(RangeError)

        expect(t.getSize()).toEqual({rows: 6, cols: 6})
    })

    test('the generated puzzle can be saved and loaded', () => {
        const t = new Takuzu().generate(6)
        const puzzle = t.toPuzzle()

        expect(new Takuzu().fromPuzzle(puzzle).toPuzzle()).toEqual(puzzle)
        expect(new Takuzu().fromSnapshot(t.toSnapshot()).toPuzzle()).toEqual(puzzle)
    })

    test('hasUniqueSolution is true after a generation', () => {
        expect(new Takuzu().generate(6).hasUniqueSolution()).toBe(true)
    })

    test('two generations do not give the same puzzle', () => {
        const first = new Takuzu().generate(6).toPuzzle()
        const second = new Takuzu().generate(6).toPuzzle()

        expect(second).not.toEqual(first)
    }, SLOW)
})

describe('Takuzu.generate - the puzzle', () => {
    test.each([4, 6])('size %i: exactly one solution (brute force)', (size) => {
        for (let attempt = 0; attempt < 5; attempt++) {
            const puzzle = new Takuzu().generate(size).toPuzzle()

            expect(bruteForceTakuzu(puzzle.givens), `attempt ${attempt}`).toHaveLength(1)
        }
    }, SLOW)

    test.each([4, 6, 8])('size %i: the solver finds a valid solution that keeps the givens', (size) => {
        const puzzle = new Takuzu().generate(size).toPuzzle()
        const result = solveTakuzu(puzzle)

        expect(result.unique).toBe(true)
        expect(isValidTakuzu(result.solution!)).toBe(true)
        expect(respectsGivens(result.solution!, puzzle.givens)).toBe(true)
    }, SLOW)

    test.each([4, 6])('size %i: some cells are hidden, but not all', (size) => {
        const puzzle = new Takuzu().generate(size).toPuzzle()
        const givens = countGivens(puzzle)

        expect(givens).toBeGreaterThan(0)
        expect(givens).toBeLessThan(size * size)
    }, SLOW)

    // The generator keeps a given when the proof of uniqueness needs more guesses than the game allows
    // (see the limit in GameFacade): the puzzle is minimal for that limit, not for a solver without any limit.
    const GAME_MAX_GUESSES = 20

    test.each([4, 6])('size %i: no given can be removed (every given is needed)', (size) => {
        const puzzle = new Takuzu().generate(size).toPuzzle()

        puzzle.givens.forEach((line, row) => line.forEach((value, col) => {
            if (value === null) return

            const without = puzzle.givens.map(r => [...r])
            without[row][col] = null

            expect(
                solveTakuzu({rows: size, cols: size, givens: without}, {maxGuesses: GAME_MAX_GUESSES}).unique,
                `given (${row},${col})`
            ).toBe(false)
        }))
    }, SLOW)

    test('size 8: exactly one solution', () => {
        const puzzle = new Takuzu().generate(8).toPuzzle()

        expect(solveTakuzu(puzzle).unique).toBe(true)
    }, SLOW)

    test('size 10 can be generated', () => {
        const t = new Takuzu().generate(10)

        expect(t.getSize()).toEqual({rows: 10, cols: 10})
        expect(t.hasUniqueSolution()).toBe(true)
    }, SLOW)
})

describe('Takuzu.generate - the options', () => {
    // The solver of the generator works with the options: with `maxGuesses: 0`, the logic alone must be enough.
    test('maxGuesses: 0 gives a puzzle that the logic alone solves', () => {
        const puzzle = new Takuzu().generate(6, {maxGuesses: 0}).toPuzzle()

        const result = solveTakuzu(puzzle)

        expect(result.unique).toBe(true)
        expect(result.guesses).toBe(0)
    }, SLOW)

    test('maxGuesses: 0 still gives a puzzle with one solution (brute force)', () => {
        const puzzle = new Takuzu().generate(6, {maxGuesses: 0}).toPuzzle()

        expect(bruteForceTakuzu(puzzle.givens)).toHaveLength(1)
    }, SLOW)

    test('refuses a wrong minDifficulty or maxAttempts', () => {
        const t = new Takuzu()

        expect(() => t.generate(4, {minDifficulty: 7})).toThrow(RangeError)
        expect(() => t.generate(4, {minDifficulty: -1})).toThrow(RangeError)
        expect(() => t.generate(4, {maxAttempts: 0})).toThrow(RangeError)
        expect(() => t.generate(4, {maxAttempts: 21})).toThrow(RangeError)
    })
})
