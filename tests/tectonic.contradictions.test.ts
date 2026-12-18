import {describe, expect, test} from 'vitest'
import {Tectonic} from "../src/games/tectonic/tectonic"

/**
 * The rules of the player's values:
 * - a value cannot be greater than the number of cells of its region;
 * - a value cannot be twice in a region;
 * - a value cannot be on a cell that touches another cell with the same value, by a side or by a corner.
 *
 * Like in Takuzu, every cell that is part of a conflict is flagged, the displayed ones too.
 */

//  1 1 2 2 2      sizes of the regions: 1 -> 4, 2 -> 4, 3 -> 3, 4 -> 4, 5 -> 2, 6 -> 4, 7 -> 4
//  1 3 3 2 4
//  1 3 5 4 4
//  6 6 5 4 7
//  6 6 7 7 7
const REGIONS = [
    [1, 1, 2, 2, 2],
    [1, 3, 3, 2, 4],
    [1, 3, 5, 4, 4],
    [6, 6, 5, 4, 7],
    [6, 6, 7, 7, 7],
]

type Value = [row: number, col: number, value: number]

/** A game with the displayed values (`given`) and the values of the player (`played`). */
function game(given: Value[] = [], played: Value[] = []): Tectonic {
    const givens: (number | null)[][] = REGIONS.map(line => line.map(() => null))
    given.forEach(([row, col, value]) => givens[row][col] = value)

    const t = new Tectonic().fromPuzzle({rows: 5, cols: 5, givens, regions: REGIONS})
    played.forEach(([row, col, value]) => t.setUserValue(row, col, value))

    return t
}

/** The cells in contradiction, as a sorted list of "row,col". */
const flagged = (t: Tectonic) => t.validateUserValues().map(cell => `${cell.row},${cell.col}`).sort()
const cells = (...list: [number, number][]) => list.map(([r, c]) => `${r},${c}`).sort()

/** The kinds of contradiction of one cell that are on. */
function kinds(t: Tectonic, row: number, col: number): string[] {
    const c = t.grid[row][col].contradiction
    return (Object.keys(c) as (keyof typeof c)[]).filter(key => c[key]).sort()
}

describe('Tectonic.validateUserValues - no contradiction', () => {
    test('an empty game has no contradiction', () => {
        expect(flagged(game())).toEqual([])
    })

    test('displayed values alone have no contradiction', () => {
        expect(flagged(game([[0, 0, 1], [2, 2, 2]]))).toEqual([])
    })

    test('values that follow the rules have no contradiction', () => {
        // 1 and 2 in the region 1 (not next to each other), 3 in the region 7: far from the others.
        expect(flagged(game([], [[0, 0, 1], [2, 0, 2], [4, 4, 3]]))).toEqual([])
    })

    test('the same value in two regions that do not touch is fine', () => {
        expect(flagged(game([], [[0, 0, 1], [4, 4, 1]]))).toEqual([])
    })

    test('the same value two cells away is fine', () => {
        expect(flagged(game([], [[0, 0, 1], [0, 2, 1], [2, 2, 1]]))).toEqual([])
    })

    test('a value that is the size of its region is fine', () => {
        // The region 5 has 2 cells.
        expect(flagged(game([], [[2, 2, 2]]))).toEqual([])
    })

    test('the notes of the player are not values', () => {
        const t = game()
        t.setUserCandidates(0, 0, [1, 2])
        t.setUserCandidates(0, 1, [1, 2])

        expect(flagged(t)).toEqual([])
    })
})

describe('Tectonic.validateUserValues - a value that is too big', () => {
    // The player can enter 1 to 4 (the biggest region) in any cell: above the size of the region of the cell, it is a mistake.
    test('a value above the size of its region is flagged', () => {
        const t = game([], [[2, 2, 3]]) // the region 5 has 2 cells

        expect(flagged(t)).toEqual(cells([2, 2]))
        expect(kinds(t, 2, 2)).toEqual(['value'])
    })

    test('a value that is the size of its region is fine', () => {
        expect(flagged(game([], [[2, 2, 2]]))).toEqual([])
    })

    test('the size of the region is the one of the cell, not of the grid', () => {
        // 3 is fine in the region 3 (3 cells) and too big in the region 5 (2 cells).
        expect(flagged(game([], [[1, 1, 3]]))).toEqual([])
        expect(flagged(game([], [[3, 2, 3]]))).toEqual(cells([3, 2]))
    })

    test('the biggest value of the grid is too big in the smaller regions', () => {
        // 4 is fine in the region 1 (4 cells) and not in the region 5.
        expect(flagged(game([], [[0, 0, 4]]))).toEqual([])
        expect(flagged(game([], [[2, 2, 4]]))).toEqual(cells([2, 2]))
    })

    test('a value of a region of one cell above 1 is flagged', () => {
        const regions = REGIONS.map(line => line.map(() => 1))
        regions[2][2] = 2
        const givens = regions.map(line => line.map(() => null))
        const t = new Tectonic().fromPuzzle({rows: 5, cols: 5, givens, regions})

        t.setUserValue(2, 2, 2)

        expect(flagged(t)).toEqual(cells([2, 2]))
        expect(kinds(t, 2, 2)).toEqual(['value'])
    })

    test('a value that is too big and next to the same value has both kinds of contradiction', () => {
        // (2,2) is in the region 5 (2 cells), (1,2) in the region 3 (3 cells): 3 is too big for the first one only.
        const t = game([], [[2, 2, 3], [1, 2, 3]])
        t.validateUserValues()

        expect(kinds(t, 2, 2)).toEqual(['neighbour', 'value'])
        expect(kinds(t, 1, 2)).toEqual(['neighbour'])
    })

    test('a cell can have the three kinds of contradiction', () => {
        // (2,2) and (3,2) are the region 5 (2 cells), they touch: 3 twice is too big, twice in the region, and side by side.
        const t = game([], [[2, 2, 3], [3, 2, 3]])
        t.validateUserValues()

        expect(kinds(t, 2, 2)).toEqual(['neighbour', 'region', 'value'])
        expect(kinds(t, 3, 2)).toEqual(['neighbour', 'region', 'value'])
    })

    test('a value above the biggest region cannot be entered, so it is never flagged', () => {
        const t = game()

        expect(() => t.setUserValue(2, 2, 5)).toThrow(RangeError)
        expect(flagged(t)).toEqual([])
    })

    test('the notes are never flagged, whatever their values', () => {
        const t = game()
        t.setUserCandidates(2, 2, [3, 4])

        expect(flagged(t)).toEqual([])
    })

    test('the flag goes away when the value is fixed', () => {
        const t = game([], [[2, 2, 3]])
        expect(flagged(t)).toEqual(cells([2, 2]))

        t.setUserValue(2, 2, 2)

        expect(flagged(t)).toEqual([])
    })
})

describe('Tectonic.validateUserValues - the same value twice in a region', () => {
    test('two cells of a region with the same value are both flagged', () => {
        // The cells (0,0) and (2,0) are in the region 1 and do not touch.
        const t = game([], [[0, 0, 1], [2, 0, 1]])

        expect(flagged(t)).toEqual(cells([0, 0], [2, 0]))
        expect(kinds(t, 0, 0)).toEqual(['region'])
        expect(kinds(t, 2, 0)).toEqual(['region'])
    })

    test('a displayed value counts, and is flagged too', () => {
        const t = game([[0, 0, 1]], [[2, 0, 1]])

        expect(flagged(t)).toEqual(cells([0, 0], [2, 0]))
    })

    test('three cells with the same value are all flagged', () => {
        // The region 7 is (3,4), (4,2), (4,3), (4,4).
        expect(flagged(game([], [[3, 4, 2], [4, 2, 2], [4, 4, 2]]))).toEqual(cells([3, 4], [4, 2], [4, 4]))
    })

    test('different values in a region are fine', () => {
        expect(flagged(game([], [[0, 0, 1], [2, 0, 2], [1, 0, 3]]))).toEqual([])
    })

    test('the same value in two different regions is fine when they do not touch', () => {
        expect(flagged(game([], [[0, 0, 2], [4, 0, 2]]))).toEqual([])
    })
})

describe('Tectonic.validateUserValues - cells that touch', () => {
    test.each([
        ['on the same row', [0, 1, 1], [0, 2, 1]],
        ['on the same column', [0, 1, 1], [1, 1, 1]],
        ['on the diagonal that goes down to the right', [0, 1, 1], [1, 2, 1]],
        ['on the diagonal that goes down to the left', [0, 2, 1], [1, 1, 1]],
    ] as const)('two cells of different regions that touch %s are flagged', (_name, a, b) => {
        const t = game([], [a as unknown as Value, b as unknown as Value])

        expect(flagged(t)).toEqual(cells([a[0], a[1]], [b[0], b[1]]))
        expect(kinds(t, a[0], a[1])).toEqual(['neighbour'])
        expect(kinds(t, b[0], b[1])).toEqual(['neighbour'])
    })

    test('two cells of the same region that touch have both kinds of contradiction', () => {
        const t = game([], [[0, 0, 1], [0, 1, 1]])

        expect(flagged(t)).toEqual(cells([0, 0], [0, 1]))
        expect(kinds(t, 0, 0)).toEqual(['neighbour', 'region'])
        expect(kinds(t, 0, 1)).toEqual(['neighbour', 'region'])
    })

    test('a displayed value that touches the same value is flagged, and so is the cell of the player', () => {
        const t = game([[0, 1, 1]], [[1, 2, 1]])

        expect(flagged(t)).toEqual(cells([0, 1], [1, 2]))
    })

    test('different values that touch are fine', () => {
        expect(flagged(game([], [[0, 1, 1], [0, 2, 2], [1, 2, 3]]))).toEqual([])
    })

    test('a cell on the edge of the grid is checked with the cells that exist', () => {
        expect(flagged(game([], [[4, 4, 1], [3, 3, 1]]))).toEqual(cells([3, 3], [4, 4]))
        expect(flagged(game([], [[0, 4, 1], [1, 3, 1]]))).toEqual(cells([0, 4], [1, 3]))
        expect(flagged(game([], [[4, 0, 1], [3, 1, 1]]))).toEqual(cells([3, 1], [4, 0]))
    })
})

describe('Tectonic.validateUserValues - the flags', () => {
    test('the flags are computed again at every call', () => {
        const t = game([], [[0, 0, 1], [0, 1, 1]])
        expect(flagged(t)).toHaveLength(2)

        t.setUserValue(0, 1, 2)

        expect(flagged(t)).toEqual([])
        expect(kinds(t, 0, 0)).toEqual([])
        expect(kinds(t, 0, 1)).toEqual([])
    })

    test('the result is the list of the cells that have a contradiction', () => {
        const t = game([], [[0, 0, 1], [0, 1, 1]])

        const result = t.validateUserValues()

        expect(result).toEqual(t.getContradictionCells())
        expect(result.every(cell => t.hasContradiction(cell))).toBe(true)
    })

    test('the cells are given row by row', () => {
        const t = game([], [[4, 4, 1], [3, 3, 1], [0, 0, 1], [0, 1, 1]])

        const result = t.validateUserValues().map(cell => [cell.row, cell.col])

        expect(result).toEqual([[0, 0], [0, 1], [3, 3], [4, 4]])
    })

    test('the values of the player are not changed', () => {
        const t = game([], [[0, 0, 1], [0, 1, 1]])

        t.validateUserValues()

        expect(t.grid[0][0].userValue).toBe(1)
        expect(t.grid[0][1].userValue).toBe(1)
    })

    test('the game does not validate by itself', () => {
        const t = game([], [[0, 0, 1], [0, 1, 1]])

        expect(t.hasContradiction(t.grid[0][0])).toBe(false)
    })

    test('a snapshot gets its contradictions when it is restored', () => {
        const source = game([], [[0, 0, 1], [0, 1, 1]])
        const copy = new Tectonic().fromSnapshot(JSON.parse(JSON.stringify(source.toSnapshot('a'))))

        expect(copy.getContradictionCells().map(cell => `${cell.row},${cell.col}`).sort()).toEqual(cells([0, 0], [0, 1]))
    })
})
