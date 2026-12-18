import {describe, expect, test} from 'vitest'
import {Tectonic} from "../src/games/tectonic/tectonic"
import type {TectonicPuzzle} from "../src/games/tectonic/tectonic.types"

/**
 * The rules of a puzzle that are not about the displayed values: the shape of the regions, their identifiers (1 to
 * the number of regions, without a gap), and the fact that each region is in one piece. A region can have any size
 * from 1 cell.
 */

/** A valid layout: 7 regions, each in one piece. */
const VALID = [
    [1, 1, 2, 2, 2],
    [1, 3, 3, 2, 4],
    [1, 3, 5, 4, 4],
    [6, 6, 5, 4, 7],
    [6, 6, 7, 7, 7],
]

const NO_GIVENS: (number | null)[][] = VALID.map(line => line.map(() => null))

/** A puzzle of 5 rows and 5 columns, with these regions (that can have the wrong shape). */
function puzzle(regions: number[][], givens = NO_GIVENS): TectonicPuzzle {
    return {rows: 5, cols: 5, givens, regions}
}

/** A copy of the regions, with one cell changed. */
function withCell(regions: number[][], row: number, col: number, id: number): number[][] {
    const copy = regions.map(line => [...line])
    copy[row][col] = id
    return copy
}

const accepts = (regions: number[][]) => new Tectonic().isValidPuzzle(puzzle(regions))

describe('Tectonic puzzle - valid regions', () => {
    test('a puzzle with regions in one piece is accepted', () => {
        expect(accepts(VALID)).toBe(true)
        expect(() => new Tectonic().fromPuzzle(puzzle(VALID))).not.toThrow()
    })

    test('a region of one cell is accepted', () => {
        const regions = [
            [1, 1, 1, 1, 1],
            [1, 1, 1, 1, 1],
            [1, 1, 2, 1, 1],
            [1, 1, 1, 1, 1],
            [1, 1, 1, 1, 1],
        ]

        expect(accepts(regions)).toBe(true)
    })

    test('a region can be as big as the whole grid', () => {
        expect(accepts(VALID.map(line => line.map(() => 1)))).toBe(true)
    })

    test('the identifiers do not have to follow the order of the grid', () => {
        const regions = [
            [3, 3, 1, 1, 1],
            [3, 2, 2, 1, 4],
            [3, 2, 5, 4, 4],
            [6, 6, 5, 4, 7],
            [6, 6, 7, 7, 7],
        ]

        expect(accepts(regions)).toBe(true)
    })
})

describe('Tectonic puzzle - shape of the regions', () => {
    test.each([
        ['one row is missing', VALID.slice(0, 4)],
        ['one row is added', [...VALID, [7, 7, 7, 7, 7]]],
        ['a row is too short', VALID.map((line, i) => i === 2 ? line.slice(0, 4) : line)],
        ['a row is too long', VALID.map((line, i) => i === 2 ? [...line, 4] : line)],
        ['there is no region', []],
        ['the rows are empty', VALID.map(() => [])],
    ])('%s: refused', (_name, regions) => {
        expect(accepts(regions)).toBe(false)
        expect(() => new Tectonic().fromPuzzle(puzzle(regions))).toThrow()
    })

    test('regions of another size than the puzzle are refused', () => {
        const wide = VALID.map(line => [...line, 7])

        expect(new Tectonic().isValidPuzzle({rows: 5, cols: 5, givens: NO_GIVENS, regions: wide})).toBe(false)
    })
})

describe('Tectonic puzzle - identifiers of the regions', () => {
    test.each([
        ['zero', 0],
        ['negative', -1],
        ['not an integer', 1.5],
        ['NaN', NaN],
        ['not a number that can be written', Infinity],
    ])('an identifier that is %s is refused', (_name, id) => {
        expect(accepts(withCell(VALID, 2, 2, id))).toBe(false)
    })

    test('a gap between the identifiers is refused', () => {
        // The region 7 becomes the region 9: 1 to 6, then 9.
        expect(accepts(VALID.map(line => line.map(id => id === 7 ? 9 : id)))).toBe(false)
    })

    test('the identifiers must start at 1', () => {
        expect(accepts(VALID.map(line => line.map(id => id + 1)))).toBe(false)
    })

    test('the identifiers are checked as numbers, not as texts', () => {
        // 12 regions: with a sort of texts, 10 and 11 would come right after 1.
        const regions = [
            [1, 1, 2, 2, 3],
            [4, 4, 5, 5, 3],
            [6, 6, 7, 7, 8],
            [9, 9, 10, 10, 8],
            [11, 11, 12, 12, 12],
        ]

        expect(accepts(regions)).toBe(true)
    })
})

describe('Tectonic puzzle - each region in one piece', () => {
    test('a region cut in two pieces is refused', () => {
        // The region 1 has two cells at the top, and one cell on the left that touches neither.
        const regions = [
            [1, 1, 2, 2, 2],
            [3, 3, 2, 4, 4],
            [1, 3, 5, 4, 4],
            [6, 6, 5, 5, 7],
            [6, 6, 6, 7, 7],
        ]

        expect(accepts(regions)).toBe(false)
        expect(() => new Tectonic().fromPuzzle(puzzle(regions))).toThrow()
    })

    test('two cells that touch only by a corner are not one piece', () => {
        const regions = [
            [1, 1, 1, 1, 1],
            [1, 2, 1, 1, 1],
            [1, 1, 2, 1, 1],
            [1, 1, 1, 1, 1],
            [1, 1, 1, 1, 1],
        ]

        expect(accepts(regions)).toBe(false)
    })

    test('a region that goes around another one is accepted', () => {
        const regions = [
            [1, 1, 1, 1, 1],
            [1, 2, 2, 2, 1],
            [1, 2, 3, 2, 1],
            [1, 2, 2, 2, 1],
            [1, 1, 1, 1, 1],
        ]

        expect(accepts(regions)).toBe(true)
    })
})

describe('Tectonic puzzle - a refused puzzle does not change the game', () => {
    test('the game keeps its puzzle', () => {
        const t = new Tectonic().fromPuzzle(puzzle(VALID))
        const before = t.toPuzzle()

        expect(() => t.fromPuzzle(puzzle(withCell(VALID, 2, 2, 0)))).toThrow()

        expect(t.toPuzzle()).toEqual(before)
    })

    test('a snapshot whose regions are refused is refused', () => {
        const snapshot = new Tectonic().fromPuzzle(puzzle(VALID)).toSnapshot('a')
        snapshot.puzzle.regions = withCell(VALID, 2, 2, 0)

        expect(new Tectonic().isValidSnapshot(snapshot)).toBe(false)
    })
})

describe('Tectonic puzzle - the displayed values and their region', () => {
    test('a displayed value that is the size of its region is accepted', () => {
        const givens = NO_GIVENS.map(line => [...line])
        givens[2][2] = 2 // the region 5 has 2 cells

        expect(new Tectonic().isValidPuzzle(puzzle(VALID, givens))).toBe(true)
    })

    test('a displayed value above the size of its region is refused, with its place', () => {
        const givens = NO_GIVENS.map(line => [...line])
        givens[2][2] = 3

        expect(() => new Tectonic().fromPuzzle(puzzle(VALID, givens))).toThrow(/Line 3, column 3/)
    })

    test('a displayed value that fits another region but not its own is refused', () => {
        // 4 is fine in the region 1 (4 cells), not in the region 5 (2 cells).
        const givens = NO_GIVENS.map(line => [...line])
        givens[0][0] = 4
        givens[3][2] = 4

        expect(new Tectonic().isValidPuzzle(puzzle(VALID, givens))).toBe(false)
    })

    test('a displayed value of 0 is refused', () => {
        const givens = NO_GIVENS.map(line => [...line])
        givens[0][0] = 0

        expect(new Tectonic().isValidPuzzle(puzzle(VALID, givens))).toBe(false)
    })

    test('a snapshot with a displayed value that does not fit its region is refused', () => {
        const snapshot = new Tectonic().fromPuzzle(puzzle(VALID)).toSnapshot('a')
        snapshot.puzzle.givens[2][2] = 3

        expect(new Tectonic().isValidSnapshot(snapshot)).toBe(false)
    })

    test('a snapshot with a value of the player above its region is accepted', () => {
        const t = new Tectonic().fromPuzzle(puzzle(VALID))
        t.setUserValue(2, 2, 3) // a mistake: the region 5 has 2 cells

        const copy = new Tectonic().fromSnapshot(JSON.parse(JSON.stringify(t.toSnapshot('a'))))

        expect(copy.grid[2][2].userValue).toBe(3)
        expect(copy.getContradictionCells().map(cell => cell.row + ',' + cell.col)).toEqual(['2,2'])
    })
})
