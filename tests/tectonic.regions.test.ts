import {describe, expect, test} from 'vitest'
import {Tectonic} from "../src/games/tectonic/tectonic"
import type {TectonicPuzzle} from "../src/games/tectonic/tectonic.types"

/**
 * The game is built with `fromPuzzle`, which does not solve anything: only the way the regions are kept is under test.
 *
 * Sizes of the regions of `REGIONS`: 1 -> 4, 2 -> 4, 3 -> 3, 4 -> 4, 5 -> 2, 6 -> 4, 7 -> 4.
 */
const REGIONS = [
    [1, 1, 2, 2, 2],
    [1, 3, 3, 2, 4],
    [1, 3, 5, 4, 4],
    [6, 6, 5, 4, 7],
    [6, 6, 7, 7, 7],
]

const NO_GIVENS: (number | null)[][] = REGIONS.map(line => line.map(() => null))

function puzzle(regions = REGIONS, givens: (number | null)[][] = NO_GIVENS): TectonicPuzzle {
    return {rows: regions.length, cols: regions[0].length, givens, regions}
}

describe('Tectonic regions - kept by the game', () => {
    test('the cells hold the region of the puzzle', () => {
        const t = new Tectonic().fromPuzzle(puzzle())

        t.grid.forEach((line, row) => line.forEach((cell, col) => {
            expect(cell.region).toBe(REGIONS[row][col])
        }))
    })

    test('toPuzzle gives back the regions that were loaded', () => {
        const t = new Tectonic().fromPuzzle(puzzle())

        expect(t.toPuzzle().regions).toEqual(REGIONS)
    })

    test('toPuzzle gives a copy: changing it does not change the game', () => {
        const t = new Tectonic().fromPuzzle(puzzle())

        t.toPuzzle().regions[0][0] = 9

        expect(t.grid[0][0].region).toBe(1)
        expect(t.toPuzzle().regions[0][0]).toBe(1)
    })

    test('the game does not share the regions of the puzzle it was given', () => {
        const source = puzzle(REGIONS.map(line => [...line]))
        const t = new Tectonic().fromPuzzle(source)

        source.regions[0][0] = 9

        expect(t.grid[0][0].region).toBe(1)
    })

    test('the regions survive a snapshot', () => {
        const t = new Tectonic().fromPuzzle(puzzle())
        const copy = new Tectonic().fromSnapshot(JSON.parse(JSON.stringify(t.toSnapshot('a'))))

        expect(copy.toPuzzle().regions).toEqual(REGIONS)
    })

    test('a new puzzle replaces the regions of the previous one', () => {
        const t = new Tectonic().fromPuzzle(puzzle())
        const other = REGIONS.map(line => line.map(() => 1))

        t.fromPuzzle(puzzle(other))

        expect(t.toPuzzle().regions).toEqual(other)
    })
})

describe('Tectonic regions - the values of a cell', () => {
    // The biggest region of REGIONS has 4 cells: the player can enter 1 to 4 in any cell, even above the size of its own
    // region (that is a mistake, shown by validateUserValues). A displayed value must fit its own region.
    test('a given up to the size of its region is accepted', () => {
        const givens = NO_GIVENS.map(line => [...line])
        givens[0][0] = 4 // region 1 has 4 cells

        expect(() => new Tectonic().fromPuzzle(puzzle(REGIONS, givens))).not.toThrow()
    })

    test('a given above the size of its region is refused', () => {
        const givens = NO_GIVENS.map(line => [...line])
        givens[2][2] = 3 // region 5 has 2 cells

        expect(() => new Tectonic().fromPuzzle(puzzle(REGIONS, givens))).toThrow()
    })

    test('a given above the biggest region is refused', () => {
        const givens = NO_GIVENS.map(line => [...line])
        givens[0][0] = 5

        expect(() => new Tectonic().fromPuzzle(puzzle(REGIONS, givens))).toThrow()
    })

    test('the value of the player goes up to the biggest region, in any cell', () => {
        const t = new Tectonic().fromPuzzle(puzzle())

        t.setUserValue(2, 2, 2) // region 5 has 2 cells
        t.setUserValue(2, 2, 3) // too big for this region, but a mistake that the player can make
        t.setUserValue(2, 2, 4)

        expect(t.grid[2][2].userValue).toBe(4)
    })

    test('the value of the player cannot be above the biggest region', () => {
        const t = new Tectonic().fromPuzzle(puzzle())

        expect(() => t.setUserValue(0, 0, 5)).toThrow(RangeError)
        expect(() => t.setUserValue(2, 2, 5)).toThrow(RangeError)
    })

    test('the value of the player cannot be 0 or negative', () => {
        const t = new Tectonic().fromPuzzle(puzzle())

        expect(() => t.setUserValue(0, 0, 0)).toThrow(RangeError)
        expect(() => t.setUserValue(0, 0, -1)).toThrow(RangeError)
    })

    test('the notes go up to the biggest region, in any cell', () => {
        const t = new Tectonic().fromPuzzle(puzzle())

        t.setUserCandidates(2, 2, [1, 2, 3, 4])

        expect(t.getUserCandidates(2, 2)).toEqual([1, 2, 3, 4])
        expect(() => t.setUserCandidates(2, 2, [1, 5])).toThrow(RangeError)
    })

    test('the biggest region is the one of the puzzle that is loaded', () => {
        const t = new Tectonic().fromPuzzle(puzzle())
        t.fromPuzzle(puzzle(REGIONS.map(line => line.map(() => 1))))

        t.setUserValue(0, 0, 25) // one region of 25 cells

        expect(t.grid[0][0].userValue).toBe(25)
    })
})
