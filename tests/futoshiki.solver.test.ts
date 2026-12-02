import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest'
import {Futoshiki} from "../src/futoshiki/futoshiki"
import {solveFutoshiki} from "../src/futoshiki/futoshiki.solver"
import type {FutoshikiInequalityType, FutoshikiPuzzle} from "../src/futoshiki/futoshiki.types"
import {bruteForceSolutions, isValidSolution} from "./helpers/bruteForce"
import {completePuzzle} from "./helpers/completePuzzle"

/**
 * Expected API of the solver:
 *
 *   solveFutoshiki(puzzle: FutoshikiPuzzle, config?: Partial<FutoshikiConfig>): { solution, unique, ambiguousCells, unresolved }
 *
 *   - no solution       : solution = null,           unique = false, unresolved = true,
 *                         ambiguousCells = [the cell where the contradiction was found, with a mask equal to 0]
 *   - several solutions : solution = the first found, unique = false, unresolved = false,
 *                         ambiguousCells = the cells that the logic could not determine the first time it got
 *                         stuck, so the cells that needed a guess (never empty, never a given); they are not
 *                         guaranteed to change between the solutions
 *   - one solution      : solution = that solution,  unique = true,  unresolved = false, ambiguousCells = []
 *   - search stopped    : solution = null,           unique = false, unresolved = true,  ambiguousCells = []
 *                         (guesses disabled while the logic is stuck, or maxGuesses reached);
 *                         "unique" is never claimed when the search did not go to the end
 *
 *   So unresolved is true whenever no solution was found, whether the puzzle is contradictory or the search
 *   was stopped. The two cases are told apart by ambiguousCells: one cell with a mask of 0, or empty.
 *
 * The solver must never alter the puzzle it receives.
 */

const puzzleOf = (...lines: string[]): FutoshikiPuzzle => new Futoshiki().parse(lines.join('\n')).toPuzzle()
const emptyPuzzle = (size: number): FutoshikiPuzzle => new Futoshiki().emptyGrid(size).toPuzzle()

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

function shuffled<T>(items: T[], random: () => number): T[] {
    const result = [...items]
    for (let i = result.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [result[i], result[j]] = [result[j], result[i]]
    }

    return result
}

// Known puzzles. Their uniqueness and solutions were checked with an independent reference solver.
const simple3x3 = () => puzzleOf(
    '_<2 _',
    '^ ^ v',
    '_ 3>_',
    '    ^',
    '3 1 _'
)
const simple3x3Solution = [
    [1, 2, 3],
    [2, 3, 1],
    [3, 1, 2]
]

const medium5x5 = () => puzzleOf(
    '_ _ _<_ _',
    '        ^',
    '3 _ 4 2 _',
    '',
    '1 _ _ _ 4',
    '      v',
    '_>_ 1 _ _',
    '  v',
    '_ _ _ _ _'
)
const medium5x5Solution = [
    [2, 5, 3, 4, 1],
    [3, 1, 4, 2, 5],
    [1, 3, 2, 5, 4],
    [5, 4, 1, 3, 2],
    [4, 2, 5, 1, 3]
]

const complex5x5 = () => puzzleOf(
    '_ _ _>_ _',
    '^',
    '_ 2>_ 4 _',
    '  ^',
    '_ _ _>_ _',
    '',
    '_ _<_ _ _',
    '        ^',
    '4<_ _ _ _'
)
const complex5x5Solution = [
    [2, 1, 5, 3, 4],
    [3, 2, 1, 4, 5],
    [5, 4, 3, 2, 1],
    [1, 3, 4, 5, 2],
    [4, 5, 2, 1, 3]
]

const extreme6x6 = () => puzzleOf(
    '_ _ _ _ 6 _',
    'v',
    '4 2 _ _ 1 _',
    '  v   v   v',
    '_ _ _ _ _ 5',
    '^',
    '_ _ _ _ _ _',
    '      v',
    '_ _ _<_ _<_',
    '          ^',
    '_ _ _ _ _ _'
)
const extreme6x6Solution = [
    [5, 3, 4, 1, 6, 2],
    [4, 2, 3, 5, 1, 6],
    [2, 1, 6, 3, 4, 5],
    [3, 4, 2, 6, 5, 1],
    [6, 5, 1, 4, 2, 3],
    [1, 6, 5, 2, 3, 4]
]

describe('solveFutoshiki - known puzzles', () => {
    test.each([
        ['simple 3x3', simple3x3, simple3x3Solution],
        ['medium 5x5', medium5x5, medium5x5Solution],
        ['complex 5x5', complex5x5, complex5x5Solution],
        ['extreme 6x6', extreme6x6, extreme6x6Solution]
    ])('finds the unique solution of the %s puzzle', (_, puzzle, solution) => {
        expect(solveFutoshiki(puzzle())).toEqual({solution, unique: true, ambiguousCells: [], unresolved: false})
    })
})

describe('solveFutoshiki - several solutions', () => {
    test('a 2x2 grid with no clue is ambiguous everywhere', () => {
        const result = solveFutoshiki(emptyPuzzle(2))

        expect(result.unique).toBe(false)
        expect(isValidSolution(emptyPuzzle(2), result.solution)).toBe(true)
        expect(result.ambiguousCells).toHaveLength(4)
    })

    test('a single sign can make a puzzle unique', () => {
        expect(solveFutoshiki(puzzleOf('_ _', '   ', '_ _')).unique).toBe(false)
        expect(solveFutoshiki(puzzleOf('_<_', '   ', '_ _')).unique).toBe(true)
    })

    test.each([
        ['a 3x3 with one given', () => puzzleOf('1 _ _', '     ', '_ _ _', '     ', '_ _ _')],
        ['a 4x4 with no clue', () => emptyPuzzle(4)],
        ['a 3x3 with a single sign', () => puzzleOf('_<_ _', '     ', '_ _ _', '     ', '_ _ _')]
    ])('reports valid ambiguous cells for %s', (_, puzzle) => {
        const p = puzzle()
        const result = solveFutoshiki(p)
        const all = bruteForceSolutions(p, 100000)

        expect(result.unique).toBe(false)
        expect(isValidSolution(p, result.solution)).toBe(true)
        expect(result.ambiguousCells.length).toBeGreaterThan(0)

        for (const {row, col} of result.ambiguousCells) {
            // A given is never ambiguous, and the value of an ambiguous cell really changes between solutions.
            expect(p.givens[row][col]).toBe(0)
            expect(new Set(all.map(solution => solution[row][col])).size).toBeGreaterThan(1)
        }
    })

    test('ambiguous cells have no duplicate', () => {
        const cells = solveFutoshiki(emptyPuzzle(4)).ambiguousCells.map(({row, col}) => `${row},${col}`)

        expect(new Set(cells).size).toBe(cells.length)
    })
})

describe('solveFutoshiki - no solution', () => {
    test.each([
        ['the same given twice in a row', () => puzzleOf('1 1 _', '     ', '_ _ _', '     ', '_ _ _')],
        ['a sign contradicted by two givens', () => puzzleOf('2<1', '   ', '_ _')],
        ['a cycle of signs', () => puzzleOf('_<_', 'v ^', '_>_')]
    ])('reports no solution for %s', (_, puzzle) => {
        const p = puzzle()
        const result = solveFutoshiki(p)

        expect(result.solution).toBeNull()
        expect(result.unique).toBe(false)

        // The contradiction is reported with one cell of the grid, and an empty mask.
        expect(result.ambiguousCells).toHaveLength(1)
        const {row, col, mask} = result.ambiguousCells[0]
        expect(row).toBeGreaterThanOrEqual(0)
        expect(row).toBeLessThan(p.size)
        expect(col).toBeGreaterThanOrEqual(0)
        expect(col).toBeLessThan(p.size)
        expect(mask).toBe(0)
    })
})

describe('solveFutoshiki - puzzles built like a generator does', () => {
    test('a complete grid has exactly one solution: itself', () => {
        for (const size of [2, 3, 4, 5, 6, 9]) {
            const puzzle = completePuzzle(size)
            const result = solveFutoshiki(puzzle)

            expect(result.unique).toBe(true)
            expect(result.solution).toEqual(puzzle.givens)
        }
    })

    test('removing one given from a complete grid keeps the solution unique', () => {
        const puzzle = completePuzzle(5)
        const expected = puzzle.givens.map(row => [...row])
        puzzle.givens[2][3] = 0

        const result = solveFutoshiki(puzzle)

        expect(result.unique).toBe(true)
        expect(result.solution).toEqual(expected)
    })

    test('all the signs of a generated grid, with no given, are satisfiable', () => {
        for (const size of [2, 3, 4, 5, 6]) {
            const puzzle = completePuzzle(size)
            puzzle.givens = puzzle.givens.map(row => row.map(() => 0))

            expect(isValidSolution(puzzle, solveFutoshiki(puzzle).solution)).toBe(true)
        }
    })
})

describe('solveFutoshiki - performance guard', () => {
    test('stops at the second solution of a 9x9 grid with no clue', () => {
        // This grid has an astronomical number of solutions: enumerating them would never finish.
        const puzzle = emptyPuzzle(9)
        const result = solveFutoshiki(puzzle)

        expect(result.unique).toBe(false)
        expect(isValidSolution(puzzle, result.solution)).toBe(true)
    })
})

describe('solveFutoshiki - does not alter its input', () => {
    test('leaves the puzzle untouched', () => {
        const puzzle = medium5x5()
        const before = structuredClone(puzzle)

        solveFutoshiki(puzzle)

        expect(puzzle).toEqual(before)
    })

    test('returns a new array, not a part of the puzzle', () => {
        const puzzle = simple3x3()
        const {solution} = solveFutoshiki(puzzle)

        expect(solution).not.toBe(puzzle.givens)
        expect(puzzle.givens).toEqual([[0, 2, 0], [0, 3, 0], [3, 1, 0]])
    })

    test('gives the same answer when called twice', () => {
        const puzzle = medium5x5()

        expect(solveFutoshiki(puzzle)).toEqual(solveFutoshiki(puzzle))
    })
})

describe('solveFutoshiki - compared with a brute force solver', () => {
    // Math.random is replaced by a seeded generator: the grids are random, but a failure can be replayed.
    beforeEach(() => {
        vi.spyOn(Math, 'random').mockImplementation(seededRandom(12345))
    })
    afterEach(() => {
        vi.restoreAllMocks()
    })

    /** Checks the whole answer of the solver against the brute force solver. */
    function expectSameAnswer(puzzle: FutoshikiPuzzle, context: string) {
        const expected = bruteForceSolutions(puzzle, 2)
        const result = solveFutoshiki(puzzle)

        expect(result.unique, `unique - ${context}`).toBe(expected.length === 1)
        expect(result.solution === null, `no solution - ${context}`).toBe(expected.length === 0)

        if (expected.length === 0) {
            expect(result.ambiguousCells, `contradiction cell - ${context}`).toHaveLength(1)
            expect(result.ambiguousCells[0].mask, `contradiction mask - ${context}`).toBe(0)
            return
        }

        expect(isValidSolution(puzzle, result.solution), `valid solution - ${context}`).toBe(true)

        if (expected.length === 1) {
            expect(result.solution, `unique solution - ${context}`).toEqual(expected[0])
            expect(result.ambiguousCells, `ambiguous cells - ${context}`).toEqual([])
        } else {
            expect(result.ambiguousCells.length, `ambiguous cells - ${context}`).toBeGreaterThan(0)
        }
    }

    test.each([3, 4, 5])('follows a generator on grids of size %i: every removal gives the same answer', (size) => {
        for (let seed = 1; seed <= 15; seed++) {
            const random = seededRandom(seed)
            const puzzle = completePuzzle(size)

            // Every given and every displayed sign is an element a generator could remove.
            const elements: (() => void)[] = []
            for (let row = 0; row < size; row++) {
                for (let col = 0; col < size; col++) {
                    elements.push(() => puzzle.givens[row][col] = 0)
                    if (col < size - 1) elements.push(() => puzzle.inequalities.right[row][col] = null)
                    if (row < size - 1) elements.push(() => puzzle.inequalities.bottom[row][col] = null)
                }
            }

            let removed = 0
            for (const remove of shuffled(elements, random)) {
                remove()
                removed++

                expectSameAnswer(puzzle, `size ${size}, seed ${seed}, ${removed} elements removed`)
            }
        }
    }, 60000)

    test.each([2, 3, 4])('agrees on random puzzles of size %i, including contradictory ones', (size) => {
        const signs: FutoshikiInequalityType[] = ['<', '>']

        for (let seed = 1; seed <= 150; seed++) {
            const random = seededRandom(seed)
            const puzzle = emptyPuzzle(size)

            for (let row = 0; row < size; row++) {
                for (let col = 0; col < size; col++) {
                    if (random() < 0.3) puzzle.givens[row][col] = 1 + Math.floor(random() * size)
                    if (col < size - 1 && random() < 0.3) puzzle.inequalities.right[row][col] = signs[Math.floor(random() * 2)]
                    if (row < size - 1 && random() < 0.3) puzzle.inequalities.bottom[row][col] = signs[Math.floor(random() * 2)]
                }
            }

            expectSameAnswer(puzzle, `size ${size}, seed ${seed}`)
        }
    }, 60000)
})

describe('solveFutoshiki - maxGuesses', () => {
    /** A minimal puzzle (unique, no clue can be removed) that cannot be solved without any guess. */
    function puzzleNeedingGuess(): FutoshikiPuzzle {
        for (let seed = 1; seed <= 200; seed++) {
            const random = seededRandom(seed)
            const puzzle = completePuzzle(6)
            const removals: (() => void)[] = []

            for (let row = 0; row < 6; row++) {
                for (let col = 0; col < 6; col++) {
                    removals.push(() => { puzzle.givens[row][col] = 0 })
                    if (col < 5) removals.push(() => { puzzle.inequalities.right[row][col] = null })
                    if (row < 5) removals.push(() => { puzzle.inequalities.bottom[row][col] = null })
                }
            }

            for (const remove of shuffled(removals, random)) {
                const before = structuredClone(puzzle)
                remove()
                if (!solveFutoshiki(puzzle, {guesses: false}).unique && !solveFutoshiki(puzzle).unique) {
                    Object.assign(puzzle, before)
                }
            }

            if (solveFutoshiki(puzzle).unique && solveFutoshiki(puzzle, {guesses: false}).unresolved) return puzzle
        }

        throw new Error('no puzzle needing a guess was found')
    }

    test('the default (no limit) gives the same answer as an explicit Infinity', () => {
        const puzzle = puzzleNeedingGuess()

        expect(solveFutoshiki(puzzle, {maxGuesses: Infinity})).toEqual(solveFutoshiki(puzzle))
    })

    test('maxGuesses 0 on a puzzle that needs a guess: not proven, never "unique"', () => {
        const result = solveFutoshiki(puzzleNeedingGuess(), {maxGuesses: 0})

        expect(result.unique).toBe(false)
        expect(result.unresolved).toBe(true)
    })

    test('an ambiguous puzzle is never reported unique when the limit is reached', () => {
        const result = solveFutoshiki(emptyPuzzle(4), {maxGuesses: 1})

        expect(result.unique).toBe(false)
    })

    test('a puzzle solved without any guess is not affected by maxGuesses 0', () => {
        const puzzle = completePuzzle(4)

        expect(solveFutoshiki(puzzle, {maxGuesses: 0})).toEqual(solveFutoshiki(puzzle))
    })

    test('a limit large enough gives the full answer', () => {
        const puzzle = puzzleNeedingGuess()

        expect(solveFutoshiki(puzzle, {maxGuesses: 1000})).toEqual(solveFutoshiki(puzzle))
    })

    test.each([0, 1, 2, 3])('maxGuesses %i: "unique" is always true (checked with the brute force)', (maxGuesses) => {
        for (let seed = 1; seed <= 150; seed++) {
            const random = seededRandom(seed)
            const size = 3 + (seed % 3)
            const puzzle = completePuzzle(size)

            for (let row = 0; row < size; row++) {
                for (let col = 0; col < size; col++) {
                    if (random() < 0.6) puzzle.givens[row][col] = 0
                    if (random() < 0.5) puzzle.inequalities.right[row][col] = null
                    if (random() < 0.5) puzzle.inequalities.bottom[row][col] = null
                }
            }

            const result = solveFutoshiki(puzzle, {maxGuesses})

            if (result.unique) {
                expect(bruteForceSolutions(puzzle, 2), `seed ${seed}`).toHaveLength(1)
                expect(isValidSolution(puzzle, result.solution), `seed ${seed}`).toBe(true)
            }
        }
    }, 60000)

    test('the generator still gives unique puzzles with a low limit', () => {
        for (let seed = 1; seed <= 10; seed++) {
            vi.spyOn(Math, 'random').mockImplementation(seededRandom(seed))
            const puzzle = new Futoshiki().generate(5, {maxGuesses: 2}).toPuzzle()

            expect(solveFutoshiki(puzzle).unique, `seed ${seed}`).toBe(true)
            expect(bruteForceSolutions(puzzle, 2), `seed ${seed}`).toHaveLength(1)
        }
    }, 60000)
})
