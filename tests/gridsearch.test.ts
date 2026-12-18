import {describe, expect, test} from 'vitest'
import {GridSearch} from "../src/core/game.search"
import {UnsolvableError} from "../src/core/game.errors"
import {bits} from "../src/helpers/bits"
import type {RowCol, SolverConfig} from "../src/core/types/game.types"
import type {SolveLevel} from "../src/core/types/solver.types"

/**
 * `GridSearch` is tested on its own, with a game that is as small as possible: a 2x2 latin square (the values 1 and 2,
 * every value once in each row and each column). Its logic is one technique (`single`: a solved cell removes its
 * value from its row and its column), and an optional level (`extra`) that does nothing but counts its calls.
 * The games (Futoshiki, Takuzu) have their own tests: here, only the search is checked.
 */

type MiniTechnique = 'single' | 'extra'

interface MiniConfig extends SolverConfig {
    extra: boolean
}

/** What the restoration of a grid does, to check how the search reacts to an error. */
type RestoreBehaviour = 'works' | 'contradicts once' | 'breaks'

class MiniSearch extends GridSearch<MiniTechnique, MiniConfig> {
    /** How many times the level `extra` was tried. */
    extraCalls = 0
    /** How many times a grid was restored after a guess. */
    restoreCalls = 0

    constructor(givens: (number | null)[][], config: Partial<MiniConfig> = {}, readonly restore: RestoreBehaviour = 'works') {
        super({rows: 2, cols: 2}, givens, {maxGuesses: Infinity, trackDeductions: false, extra: false, ...config})
    }

    protected override _fullMask(): number {
        return bits.full(2)
    }

    protected override _initialize(grid: number[][]): void {
        this._technique = 'single'
        this._candidates = grid.map(row => [...row])
    }

    protected override _levels(): SolveLevel<MiniTechnique, MiniConfig>[] {
        return [
            {steps: [{technique: 'single', run: () => this.#single()}]},
            {enabledBy: 'extra', steps: [{technique: 'extra', run: () => { this.extraCalls++; return false }}]}
        ]
    }

    protected override _isResolved(): boolean {
        const cells = this._candidates.flat()
        if (!cells.every(mask => bits.isSingle(mask))) return false

        const [a, b, c, d] = cells
        return a !== b && c !== d && a !== c && b !== d
    }

    protected override _chooseGuessCell(): RowCol | null {
        for (let row = 0; row < 2; row++) {
            for (let col = 0; col < 2; col++) {
                if (!bits.isSingle(this._candidates[row][col])) return {row, col}
            }
        }

        return null
    }

    protected override _restoreGrid(grid: number[][], row: number, col: number, value: number): void {
        this.restoreCalls++

        if (this.restore === 'breaks') throw new Error('boom')
        if (this.restore === 'contradicts once' && this.restoreCalls === 1) throw new UnsolvableError({row, col})

        this._candidates = grid.map(line => [...line])
        this._candidates[row][col] = bits.bit(value)
    }

    protected override _rating(): number {
        return this._guesses
    }

    /** A solved cell removes its value from the other cells of its row and of its column. */
    #single(): boolean {
        let changed = false

        for (let row = 0; row < 2; row++) {
            for (let col = 0; col < 2; col++) {
                const mask = this._candidates[row][col]
                if (!bits.isSingle(mask)) continue

                for (const [otherRow, otherCol] of [[row, 1 - col], [1 - row, col]]) {
                    const current = this._candidates[otherRow][otherCol]
                    const next = bits.difference(current, mask)
                    if (next === current) continue

                    if (next === 0) throw new UnsolvableError({row: otherRow, col: otherCol})

                    this._candidates[otherRow][otherCol] = next
                    changed = true

                    if (bits.isSingle(next) && this._config.trackDeductions && this._guesses === 0) {
                        this._deductions.push({row: otherRow, col: otherCol, value: bits.single(next), technique: this._technique})
                    }
                }
            }
        }

        return changed
    }
}

const EMPTY = [[null, null], [null, null]]
const ONE_GIVEN = [[1, null], [null, null]]

describe('GridSearch - the answer', () => {
    test('a puzzle that the logic solves: one solution, no guess', () => {
        const result = new MiniSearch(ONE_GIVEN).run()

        expect(result.solution).toEqual([[1, 2], [2, 1]])
        expect(result.unique).toBe(true)
        expect(result.unresolved).toBe(false)
        expect(result.guesses).toBe(0)
        expect(result.ambiguousCells).toEqual([])
        expect(result.difficultyRating).toBe(0)
    })

    test('a puzzle with two solutions: the first one, not unique, and the cells that needed a guess', () => {
        const result = new MiniSearch(EMPTY).run()

        expect(result.solution).toEqual([[1, 2], [2, 1]])
        expect(result.unique).toBe(false)
        expect(result.unresolved).toBe(false)
        expect(result.guesses).toBe(1)
        expect(result.difficultyRating).toBeNull()
        expect(result.ambiguousCells).toHaveLength(4)
        expect(result.ambiguousCells.every(cell => cell.value === bits.full(2))).toBe(true)
    })

    test('a puzzle with no solution: unresolved, with the cell of the contradiction and a mask of 0', () => {
        const result = new MiniSearch([[1, 1], [null, null]]).run()

        expect(result.solution).toBeNull()
        expect(result.unique).toBe(false)
        expect(result.unresolved).toBe(true)
        expect(result.ambiguousCells).toEqual([{row: 0, col: 1, value: 0}])
        expect(result.difficultyRating).toBeNull()
    })

    test('the given grid is copied: the puzzle is never modified', () => {
        const givens = [[1, null], [null, null]]
        new MiniSearch(givens).run()

        expect(givens).toEqual([[1, null], [null, null]])
    })
})

describe('GridSearch - the limit of guesses', () => {
    test('maxGuesses 0: the logic alone, so a puzzle that needs a guess is unresolved and never unique', () => {
        const result = new MiniSearch(EMPTY, {maxGuesses: 0}).run()

        expect(result.unique).toBe(false)
        expect(result.unresolved).toBe(true)
        expect(result.solution).toBeNull()
        expect(result.guesses).toBe(0)
    })

    test('maxGuesses 0 still solves a puzzle that the logic solves', () => {
        const result = new MiniSearch(ONE_GIVEN, {maxGuesses: 0}).run()

        expect(result.unique).toBe(true)
        expect(result.solution).toEqual([[1, 2], [2, 1]])
    })

    test('a search that stops at the limit never claims that the puzzle is unique', () => {
        const result = new MiniSearch(EMPTY, {maxGuesses: 1}).run()

        // One guess is allowed, and it is enough to find both solutions: the search is complete, so it is "not unique".
        expect(result.unique).toBe(false)
        expect(result.guesses).toBe(1)
    })
})

describe('GridSearch - the levels', () => {
    test('a level with an option is skipped when the option is off', () => {
        const search = new MiniSearch(EMPTY, {extra: false})
        search.run()

        expect(search.extraCalls).toBe(0)
    })

    test('a level with an option is tried when the option is on, and the grid is stuck', () => {
        const search = new MiniSearch(EMPTY, {extra: true})
        search.run()

        expect(search.extraCalls).toBeGreaterThan(0)
    })

    test('the next levels are not tried when the grid is resolved between two levels', () => {
        const search = new MiniSearch(ONE_GIVEN, {extra: true})
        const result = search.run()

        expect(result.unique).toBe(true)
        expect(search.extraCalls).toBe(0)
    })
})

describe('GridSearch - the deductions', () => {
    test('trackDeductions lists the cells found by the logic, with their technique, and never a given', () => {
        const result = new MiniSearch(ONE_GIVEN, {trackDeductions: true}).run()

        expect(result.deductions).toEqual([
            {row: 0, col: 1, value: 2, technique: 'single'},
            {row: 1, col: 0, value: 2, technique: 'single'},
            {row: 1, col: 1, value: 1, technique: 'single'}
        ])
    })

    test('nothing is listed without the option', () => {
        expect(new MiniSearch(ONE_GIVEN).run().deductions).toEqual([])
    })

    test('nothing is recorded after the first guess', () => {
        const result = new MiniSearch(EMPTY, {trackDeductions: true}).run()

        expect(result.deductions).toEqual([])
    })
})

describe('GridSearch - an error while a grid is restored', () => {
    test('a contradiction ends the branch like any other: the other values of the cell are still tried', () => {
        // The first branch (the cell gets 1) is a contradiction when the grid is restored: the branch of 2 is still a solution.
        const search = new MiniSearch(EMPTY, {}, 'contradicts once')
        const result = search.run()

        expect(search.restoreCalls).toBe(2)
        expect(result.solution).toEqual([[2, 1], [1, 2]])
        expect(result.unique).toBe(true)
    })

    test('any other error is thrown as it is', () => {
        expect(() => new MiniSearch(EMPTY, {}, 'breaks').run()).toThrow('boom')
    })
})
