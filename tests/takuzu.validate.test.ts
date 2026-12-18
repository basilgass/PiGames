import {describe, expect, test} from 'vitest'
import {Takuzu} from "../src/games/takuzu/takuzu"
import {gridFromText} from "./helpers/takuzuBruteForce"

/**
 * The game is built with `fromPuzzle`, which does not solve anything: only the validation is under test.
 * Grids are written with `0`, `1` and `_` (an empty cell).
 */

const NO_GIVENS_4 = ['____', '____', '____', '____']
const NO_GIVENS_6 = ['______', '______', '______', '______', '______', '______']

/** A game with the given cells and the values of the player. */
function game(givens: string[], played: string[] = []): Takuzu {
    const t = new Takuzu().fromPuzzle({rows: givens.length, cols: givens.length, givens: gridFromText(...givens)})

    played.forEach((line, row) => line.split('').forEach((c, col) => {
        if (c !== '_') t.setUserValue(row, col, Number(c))
    }))

    return t
}

/** The cells in contradiction, as a sorted list of "row,col". */
const flagged = (t: Takuzu) => t.validateUserValues().map(cell => `${cell.row},${cell.col}`).sort()
const cells = (...list: [number, number][]) => list.map(([r, c]) => `${r},${c}`).sort()

describe('Takuzu.validateUserValues - no contradiction', () => {
    test.each([4, 6])('an empty grid of size %i has no contradiction', (size) => {
        const t = new Takuzu().emptyGrid(size)

        expect(t.validateUserValues()).toEqual([])
    })

    test('a grid without any value of the player has no contradiction', () => {
        expect(flagged(game(['0_1_', '_1__', '____', '____']))).toEqual([])
    })

    test('a correct partial grid has no contradiction', () => {
        expect(flagged(game(NO_GIVENS_4, ['01__', '__10', '____', '____']))).toEqual([])
    })

    test('a complete correct grid has no contradiction', () => {
        expect(flagged(game(NO_GIVENS_4, ['0011', '1100', '0101', '1010']))).toEqual([])
    })

    test('two incomplete rows that look alike are not a contradiction', () => {
        // Compared as text without the empty cells, '1__0' and '_10_' would both read '10'.
        expect(flagged(game(NO_GIVENS_4, ['1__0', '_10_', '____', '____']))).toEqual([])
    })

    test('two incomplete identical rows are not a contradiction', () => {
        expect(flagged(game(NO_GIVENS_4, ['01__', '01__', '____', '____']))).toEqual([])
    })

    test('two incomplete columns that look alike are not a contradiction', () => {
        expect(flagged(game(NO_GIVENS_4, ['1___', '_1__', '_1__', '0___']))).toEqual([])
    })
})

describe('Takuzu.validateUserValues - three in a row', () => {
    test('three 0 side by side in a row', () => {
        expect(flagged(game(NO_GIVENS_6, ['000___']))).toEqual(cells([0, 0], [0, 1], [0, 2]))
    })

    test('three 1 side by side in a row', () => {
        expect(flagged(game(NO_GIVENS_6, ['_111__']))).toEqual(cells([0, 1], [0, 2], [0, 3]))
    })

    test('three 0 one above the other, in a column', () => {
        expect(flagged(game(NO_GIVENS_6, ['_____0', '_____0', '_____0']))).toEqual(cells([0, 5], [1, 5], [2, 5]))
    })

    test('three 1 one above the other, in a column', () => {
        expect(flagged(game(NO_GIVENS_6, ['_1____', '_1____', '_1____']))).toEqual(cells([0, 1], [1, 1], [2, 1]))
    })

    test('the three cells can be a given cell and cells of the player', () => {
        const t = game(['0_____', '______', '______', '______', '______', '______'], ['_00___'])

        expect(flagged(t)).toEqual(cells([0, 0], [0, 1], [0, 2]))
    })

    test('two side by side are fine', () => {
        expect(flagged(game(NO_GIVENS_6, ['00_11_']))).toEqual([])
    })

    test('a third value that is different is fine', () => {
        expect(flagged(game(NO_GIVENS_6, ['001___', '1_____']))).toEqual([])
    })
})

describe('Takuzu.validateUserValues - too many of one value', () => {
    test('too many 0 in a row: every 0 of the row is flagged', () => {
        expect(flagged(game(NO_GIVENS_4, ['0100']))).toEqual(cells([0, 0], [0, 2], [0, 3]))
    })

    test('too many 1 in a row', () => {
        expect(flagged(game(NO_GIVENS_4, ['1011']))).toEqual(cells([0, 0], [0, 2], [0, 3]))
    })

    test('too many 0 in a column', () => {
        expect(flagged(game(NO_GIVENS_4, ['0___', '1___', '0___', '0___']))).toEqual(cells([0, 0], [2, 0], [3, 0]))
    })

    test('too many 1 in a column', () => {
        expect(flagged(game(NO_GIVENS_4, ['_1__', '_0__', '_1__', '_1__']))).toEqual(cells([0, 1], [2, 1], [3, 1]))
    })

    test('exactly half is fine', () => {
        expect(flagged(game(NO_GIVENS_4, ['0101', '____', '____', '____']))).toEqual([])
    })
})

describe('Takuzu.validateUserValues - identical lines', () => {
    test('two identical complete rows: all the cells of both rows are flagged', () => {
        const t = game(NO_GIVENS_4, ['0101', '0101'])

        expect(flagged(t)).toEqual(cells(
            [0, 0], [0, 1], [0, 2], [0, 3],
            [1, 0], [1, 1], [1, 2], [1, 3]
        ))
    })

    test('two identical complete columns: all the cells of both columns are flagged', () => {
        const t = game(NO_GIVENS_4, ['0_0_', '1_1_', '0_0_', '1_1_'])

        expect(flagged(t)).toEqual(cells(
            [0, 0], [1, 0], [2, 0], [3, 0],
            [0, 2], [1, 2], [2, 2], [3, 2]
        ))
    })

    test('two complete columns that are different are fine', () => {
        expect(flagged(game(NO_GIVENS_4, ['0_1_', '1_0_', '0_1_', '1_0_']))).toEqual([])
    })

    test('given cells and cells of the player count together', () => {
        const t = game(['01__', '____', '____', '____'], ['__01', '0101'])

        expect(flagged(t)).toEqual(cells(
            [0, 0], [0, 1], [0, 2], [0, 3],
            [1, 0], [1, 1], [1, 2], [1, 3]
        ))
    })
})

describe('Takuzu.validateUserValues - the flags of the cells', () => {
    test('the result is the list of the cells whose flag is on', () => {
        const t = game(NO_GIVENS_6, ['000___'])

        const result = t.validateUserValues()

        expect(result).toHaveLength(3)
        for (const cell of result) expect(t.hasContradiction(cell)).toBe(true)
        expect(t.grid.flat().filter(c => t.hasContradiction(c))).toHaveLength(3)
    })

    test('the flags are recomputed at each call: a corrected cell is cleared', () => {
        const t = game(NO_GIVENS_6, ['000___'])
        expect(flagged(t)).toHaveLength(3)

        t.setUserValue(0, 1, 1)

        expect(flagged(t)).toEqual([])
        expect(t.grid.flat().some(c => t.hasContradiction(c))).toBe(false)
    })

    test('returns the cells themselves, not copies', () => {
        const t = game(NO_GIVENS_6, ['000___'])

        const [first] = t.validateUserValues()

        expect(t.grid[first.row][first.col]).toBe(first)
    })

    test('fromSnapshot flags the contradictions of the loaded values', () => {
        const source = game(NO_GIVENS_6, ['000___'])
        const loaded = new Takuzu().fromSnapshot(source.toSnapshot())

        expect(loaded.grid.flat().filter(c => loaded.hasContradiction(c))).toHaveLength(3)
    })

    test('fromSnapshot of a grid without values flags nothing', () => {
        const loaded = new Takuzu().fromSnapshot(new Takuzu().emptyGrid(6).toSnapshot())

        expect(loaded.grid.flat().some(c => loaded.hasContradiction(c))).toBe(false)
    })
})

describe('Takuzu.hasUniqueSolution', () => {
    test('a puzzle with one solution', () => {
        const t = game(['__11', '_1__', '0_1_', '____'])

        expect(t.hasUniqueSolution()).toBe(true)
    })

    test('a puzzle with several solutions', () => {
        expect(game(['0___', '____', '____', '____']).hasUniqueSolution()).toBe(false)
    })

    test('a puzzle without solution', () => {
        expect(game(['000_', '____', '____', '____']).hasUniqueSolution()).toBe(false)
    })

    test('an empty grid is answered quickly: not unique, whatever the size', () => {
        const start = Date.now()

        for (const size of [4, 8, 12, 16]) {
            expect(new Takuzu().emptyGrid(size).hasUniqueSolution(), `size ${size}`).toBe(false)
        }

        expect(Date.now() - start).toBeLessThan(1000)
    })

    test('does not change the givens', () => {
        const t = game(['__11', '_1__', '0_1_', '____'])
        const before = t.toPuzzle()

        t.hasUniqueSolution()

        expect(t.toPuzzle()).toEqual(before)
    })
})
