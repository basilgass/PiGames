import {afterEach, describe, expect, test, vi} from 'vitest'
import {Futoshiki} from "../src/games/futoshiki/futoshiki"
import {solveFutoshiki} from "../src/games/futoshiki/futoshiki.solver"
import type {FutoshikiConfig, FutoshikiPuzzle} from "../src/games/futoshiki/futoshiki.types"
import {emptyPuzzle, puzzleOf} from "./helpers/puzzleBuilder"

/**
 * The deductions of the solver: the cells that the logic finds before any guess, in the order they are found.
 *
 *   solveFutoshiki(puzzle, {trackDeductions: true}).deductions
 *     -> { row, col, value, technique }[]
 *
 *   - empty unless trackDeductions is true: the generator calls the solver thousands of times
 *   - only the cells that are not given, each one once, with the value of the solution
 *   - the list stops at the first guess: what is found in a branch of a guess is never in the list,
 *     so a search with guesses and a search without guesses give the same list
 *   - technique: single, inequality, hidden single or subset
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

const track = {trackDeductions: true}
const key = (d: { row: number, col: number }) => `${d.row},${d.col}`
const emptyCells = (puzzle: FutoshikiPuzzle) => puzzle.givens.flat().filter(value => value === null).length
const needsGuess = (puzzle: FutoshikiPuzzle) => !solveFutoshiki(puzzle, {maxGuesses: 0}).unique

/** Generates puzzles with a seeded Math.random, and keeps the ones that match the filter. */
function generated(
    size: number,
    config: Partial<FutoshikiConfig>,
    wanted: (puzzle: FutoshikiPuzzle) => boolean,
    count: number
): FutoshikiPuzzle[] {
    const found: FutoshikiPuzzle[] = []

    for (let seed = 1; seed <= 200 && found.length < count; seed++) {
        vi.spyOn(Math, 'random').mockImplementation(seededRandom(seed * 101 + size))
        const puzzle = new Futoshiki().generate(size, config).toPuzzle()
        vi.restoreAllMocks()

        if (wanted(puzzle)) found.push(puzzle)
    }

    return found
}

afterEach(() => {
    vi.restoreAllMocks()
})

describe('deductions - the option', () => {
    test('is empty by default: the generator never pays for it', () => {
        expect(solveFutoshiki(puzzleOf('1 2 3', '     ', '2 3 1', '     ', '3 _ _')).deductions).toEqual([])
        expect(solveFutoshiki(emptyPuzzle(3)).deductions).toEqual([])
    })

    test('is empty when the option is false', () => {
        expect(solveFutoshiki(puzzleOf('1 2 3', '     ', '2 3 1', '     ', '3 _ _'), {trackDeductions: false}).deductions).toEqual([])
    })

    test('does not change the verdict of the solver', () => {
        for (const puzzle of generated(5, {maxGuesses: 2}, () => true, 6)) {
            const without = solveFutoshiki(puzzle)
            const tracked = solveFutoshiki(puzzle, track)

            expect(tracked.solution).toEqual(without.solution)
            expect(tracked.unique).toBe(without.unique)
            expect(tracked.unresolved).toBe(without.unresolved)
            expect(tracked.ambiguousCells).toEqual(without.ambiguousCells)
        }
    })

    test('does not alter the puzzle', () => {
        const puzzle = puzzleOf('1 2 3', '     ', '2 3 1', '     ', '3 _ _')
        const before = structuredClone(puzzle)
        solveFutoshiki(puzzle, track)

        expect(puzzle).toEqual(before)
    })
})

describe('deductions - what the list holds', () => {
    test('lists the cells found by the logic, with their technique', () => {
        const result = solveFutoshiki(puzzleOf('1 2 3', '     ', '2 3 1', '     ', '3 _ _'), track)

        expect(result.deductions).toHaveLength(2)
        expect(result.deductions.map(d => `${key(d)}=${d.value}:${d.technique}`).sort())
            .toEqual(['2,1=1:single', '2,2=2:single'])
    })

    test('never lists a cell that is given', () => {
        const puzzle = puzzleOf('1 2 3', '     ', '2 3 1', '     ', '3 _ _')

        for (const d of solveFutoshiki(puzzle, track).deductions) {
            expect(puzzle.givens[d.row][d.col], `cell ${key(d)}`).toBeNull()
        }
    })

    test('a complete grid has nothing to deduce', () => {
        expect(solveFutoshiki(puzzleOf('1 2 3', '     ', '2 3 1', '     ', '3 1 2'), track).deductions).toEqual([])
    })

    test('a puzzle with no solution is still refused when the deductions are tracked', () => {
        // Two 1 in the first row: the contradiction is found at once.
        const result = solveFutoshiki(puzzleOf('1 1 _', '     ', '_ _ _', '     ', '_ _ _'), track)

        expect(result.solution).toBeNull()
        expect(result.unique).toBe(false)
    })

    // The first deduction of each technique, on puzzles found by a search: they need not be unique.
    test.each<[string, string[], { row: number, col: number, value: number, technique: string }]>([
        ['a single: the only value left in the cell', [
            '_ _ 2 4',
            'v      ',
            '1<_ _ _',
            '       ',
            '_ _ _ _',
            '       ',
            '_ _ _ _'
        ], {row: 0, col: 0, value: 3, technique: 'single'}],
        ['an inequality: the greater cell of a given value', [
            '_ _ _ _',
            '  ^    ',
            '_ _ _ _',
            '       ',
            '2 _ _ _',
            'v      ',
            '_ _ _ _'
        ], {row: 3, col: 0, value: 1, technique: 'inequality'}],
        ['a hidden single: the only cell of the line that can hold the value', [
            '_ _ _ _',
            '    ^  ',
            '_ _ _ _',
            '       ',
            '_ _ _ _',
            '      v',
            '_<_ 2 _'
        ], {row: 3, col: 1, value: 4, technique: 'hidden single'}],
        ['a subset: cells sharing the same candidates', [
            '_ _ _ _<_',
            '^     v  ',
            '_ _ _ _ _',
            '  ^      ',
            '_ _ 4 5>1',
            '         ',
            '_ _ _ _<5',
            '         ',
            '_ _ _ 4 _'
        ], {row: 4, col: 4, value: 2, technique: 'subset'}],
    ])('the first deduction is %s', (_, lines, expected) => {
        const result = solveFutoshiki(puzzleOf(...lines), {maxGuesses: 0, ...track})

        expect(result.deductions[0]).toEqual(expected)
    })

    test('the technique is always one of the four techniques', () => {
        for (const puzzle of generated(6, {maxGuesses: 3}, () => true, 10)) {
            for (const d of solveFutoshiki(puzzle, track).deductions) {
                expect(['single', 'inequality', 'hidden single', 'subset']).toContain(d.technique)
            }
        }
    })

    test('without the subsets, the technique "subset" is never used', () => {
        for (const puzzle of generated(7, {maxGuesses: 3}, () => true, 8)) {
            for (const d of solveFutoshiki(puzzle, {subsets: false, ...track}).deductions) {
                expect(d.technique).not.toBe('subset')
            }
        }
    })
})

describe('deductions - a puzzle solved by the logic alone', () => {
    const puzzles = () => generated(6, {maxGuesses: 0}, () => true, 8)

    test('lists every empty cell once, with the value of the solution', () => {
        for (const puzzle of puzzles()) {
            const result = solveFutoshiki(puzzle, track)
            const solution = result.solution!

            expect(result.unique).toBe(true)
            expect(result.deductions).toHaveLength(emptyCells(puzzle))
            expect(new Set(result.deductions.map(key)).size).toBe(result.deductions.length)
            for (const d of result.deductions) expect(d.value, `cell ${key(d)}`).toBe(solution[d.row][d.col])
        }
    })

    test('every deduction is still found when the cells before it are given', () => {
        // The logic only goes forward: the cell of the step k is found again when the cells before it are given.
        for (const puzzle of puzzles().slice(0, 3)) {
            const {deductions} = solveFutoshiki(puzzle, track)

            for (let k = 1; k < deductions.length; k++) {
                const known = structuredClone(puzzle)
                deductions.slice(0, k).forEach(d => { known.givens[d.row][d.col] = d.value })

                const again = solveFutoshiki(known, {maxGuesses: 0, ...track}).deductions
                const next = deductions[k]

                expect(again.some(d => key(d) === key(next) && d.value === next.value), `step ${k}`).toBe(true)
            }
        }
    })
})

describe('deductions - a puzzle that needs a guess', () => {
    const puzzles = () => generated(6, {maxGuesses: 3}, needsGuess, 6)

    test('the generator did find puzzles of this kind', () => {
        expect(puzzles().length).toBeGreaterThan(0)
    })

    test('lists only what the logic found before the first guess: right values, no cell twice, not every cell', () => {
        for (const puzzle of puzzles()) {
            const result = solveFutoshiki(puzzle, track)
            const solution = result.solution!

            expect(result.unique).toBe(true)
            expect(new Set(result.deductions.map(key)).size).toBe(result.deductions.length)
            for (const d of result.deductions) expect(d.value, `cell ${key(d)}`).toBe(solution[d.row][d.col])
            expect(result.deductions.length).toBeLessThan(emptyCells(puzzle))
        }
    })

    test('is the same list as the one of a search that never guesses', () => {
        for (const puzzle of puzzles()) {
            const complete = solveFutoshiki(puzzle, track).deductions
            const logicOnly = solveFutoshiki(puzzle, {maxGuesses: 0, ...track}).deductions

            expect(complete).toEqual(logicOnly)
        }
    })

    test('a search that never guesses keeps the list, although it does not finish', () => {
        for (const puzzle of puzzles()) {
            const result = solveFutoshiki(puzzle, {maxGuesses: 0, ...track})

            expect(result.unique).toBe(false)
            expect(result.unresolved).toBe(true)
            expect(result.deductions.length).toBeGreaterThan(0)
        }
    })

    test('the list is not changed by the limit of guesses', () => {
        for (const puzzle of puzzles()) {
            expect(solveFutoshiki(puzzle, {maxGuesses: 1, ...track}).deductions)
                .toEqual(solveFutoshiki(puzzle, {maxGuesses: 0, ...track}).deductions)
        }
    })

    test('the cells that the logic did not find are the ones that need the guess', () => {
        for (const puzzle of puzzles()) {
            const {deductions} = solveFutoshiki(puzzle, track)
            const found = new Set(deductions.map(key))
            const left = puzzle.givens.flatMap((line, row) => line.map((value, col) => ({row, col, value})))
                .filter(cell => cell.value === null && !found.has(key(cell)))

            // Some cells are left for the guess: a puzzle that the logic solves would not need it.
            expect(left.length).toBeGreaterThan(0)
        }
    })
})
