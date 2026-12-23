import {describe, expect, test} from 'vitest'
import {check2x2region, cleanSingletons, generateRegions} from "../src/helpers/gridFillers/fillTectonic"
import {areRegionsConnected, getRegionSizes} from "../src/games/tectonic/tectonic.helpers"
import type {GridSize} from "../src/core/types/game.types"

/**
 * The regions are drawn at random, so every property is checked on many grids, and a failing grid is written in the
 * message. The properties are the ones that `Tectonic` asks of a puzzle (`_validateExtraPuzzle`): the numbers go from 1
 * to the number of regions with no gap, and every region is in one piece. The size is never above `maxRegionSize`.
 *
 * `null` is an answer: a cell alone has no room to join a region (`allowSingletons` false), or a square of four cells
 * cannot hold four different values (two cells that touch cannot have the same value, and a value is never above the
 * size of its region). The caller tries again. The options of the game give a greatest size of 5 or more: below, almost
 * every grid is refused.
 */

const SIZES: GridSize[] = [
    {rows: 5, cols: 5},
    {rows: 8, cols: 8},
    {rows: 12, cols: 12},
    {rows: 5, cols: 12},
    {rows: 12, cols: 5},
]
const MAX_SIZES = [5, 6, 9]
const GRIDS = 60

const show = (regions: number[][]) => '\n' + regions.map(row => row.map(r => String(r).padStart(2)).join(' ')).join('\n')

/** The properties of every set of regions that is given, whatever the options. */
function expectValidRegions(regions: number[][], size: GridSize, maxRegionSize: number) {
    const label = show(regions)

    // The shape
    expect(regions, label).toHaveLength(size.rows)
    for (const row of regions) expect(row, label).toHaveLength(size.cols)

    // Every cell has a region number
    for (const row of regions) {
        for (const region of row) expect(Number.isInteger(region) && region >= 1, label).toBe(true)
    }

    // The numbers go from 1 to the number of regions, with no gap
    const sizes = getRegionSizes(regions)
    const ids = [...sizes.keys()].sort((a, b) => a - b)
    expect(ids, label).toEqual(ids.map((_, index) => index + 1))

    // Every region is in one piece, and not above the greatest size
    expect(areRegionsConnected(regions).disconnected, label).toEqual([])
    for (const count of sizes.values()) expect(count, label).toBeLessThanOrEqual(maxRegionSize)

    // Every square of four cells can hold four different values
    expect(squaresAreFeasible(regions), label).toBe(true)
}

/**
 * The reference for the squares of four cells, written here and not taken from the code: the four cells touch each
 * other, so they need four different values, each one at most the size of its region. With the sizes sorted, the
 * smallest must be at least 1, the next one at least 2, and so on.
 */
function squaresAreFeasible(regions: number[][]): boolean {
    const sizes = getRegionSizes(regions)

    for (let row = 0; row + 1 < regions.length; row++) {
        for (let col = 0; col + 1 < regions[row].length; col++) {
            const square = [
                regions[row][col], regions[row][col + 1],
                regions[row + 1][col], regions[row + 1][col + 1],
            ].map(region => sizes.get(region)!).sort((a, b) => a - b)

            if (square.some((size, index) => size < index + 1)) return false
        }
    }

    return true
}

/** Draws regions until some are given, up to `attempts` times: `null` is a normal answer. */
function drawRegions(size: GridSize, maxRegionSize: number, allowSingletons: boolean, attempts = 300): number[][] | null {
    for (let i = 0; i < attempts; i++) {
        const regions = generateRegions(size, maxRegionSize, allowSingletons)
        if (regions !== null) return regions
    }

    return null
}

describe.each(MAX_SIZES)('generateRegions, with regions of %i cells at most', (maxRegionSize) => {
    describe.each(SIZES.map(size => [`${size.rows}x${size.cols}`, size] as const))('grid %s', (_name, size) => {
        test('the singletons are allowed: the regions that are given are valid', () => {
            let given = 0

            for (let i = 0; i < GRIDS; i++) {
                const regions = generateRegions(size, maxRegionSize, true)
                if (regions === null) continue

                given++
                expectValidRegions(regions, size, maxRegionSize)
            }

            expect(given).toBeGreaterThan(0)
        })

        test('the singletons are not allowed: no region of one cell', () => {
            for (let i = 0; i < GRIDS; i++) {
                const regions = generateRegions(size, maxRegionSize, false)
                if (regions === null) continue

                expectValidRegions(regions, size, maxRegionSize)
                expect([...getRegionSizes(regions).values()].includes(1), show(regions)).toBe(false)
            }

            expect(drawRegions(size, maxRegionSize, false)).not.toBeNull()
        })
    })
})

describe('generateRegions, the shapes of the regions', () => {
    /** The regions of 3 cells or more, and how many of them are in one row or in one column. */
    function countStraightRegions(regions: number[][]) {
        const cellsByRegion = new Map<number, { row: number, col: number }[]>()
        regions.forEach((line, row) => line.forEach((region, col) => {
            if (!cellsByRegion.has(region)) cellsByRegion.set(region, [])
            cellsByRegion.get(region)!.push({row, col})
        }))

        let big = 0
        let straight = 0
        for (const cells of cellsByRegion.values()) {
            if (cells.length < 3) continue

            big++
            if (cells.every(cell => cell.row === cells[0].row) || cells.every(cell => cell.col === cells[0].col)) straight++
        }

        return {big, straight}
    }

    test.each([
        [10, 10, 5], [10, 10, 6], [12, 12, 5], [12, 12, 9], [5, 12, 5], [12, 5, 6],
    ])('on a grid of %ix%i with regions of %i cells at most, few regions are a straight line', (rows, cols, maxRegionSize) => {
        let big = 0
        let straight = 0

        for (let i = 0; i < 150; i++) {
            const regions = generateRegions({rows, cols}, maxRegionSize, true)
            if (regions === null) continue

            const count = countStraightRegions(regions)
            big += count.big
            straight += count.straight
        }

        // Measured: from 0 to 1 % (a rule that does not avoid the lines gives 10 to 30 %)
        expect(big).toBeGreaterThan(0)
        expect(straight / big).toBeLessThan(0.05)
    })

    test('a region of 2 cells may be a line: nothing is asked of the small regions', () => {
        // The helper of this test counts only the regions of 3 cells or more
        expect(countStraightRegions([[1, 1], [2, 2]])).toEqual({big: 0, straight: 0})
        expect(countStraightRegions([[1, 1, 1], [2, 2, 3]])).toEqual({big: 1, straight: 1})
    })

    test('the grids that pass the squares of four cells are common enough with regions of 5 cells at most', () => {
        // Measured: 54 % on a grid of 12x12 (the least favourable one); a cheaper rule gave 1 % of the grids that have
        // a solution, and 100 attempts of the generator were not always enough.
        let given = 0

        for (let i = 0; i < 100; i++) {
            if (generateRegions({rows: 12, cols: 12}, 5, true) !== null) given++
        }

        expect(given).toBeGreaterThan(25)
    })
})

describe('generateRegions, the regions that it makes', () => {
    test('most regions are big: the average size is well above the smallest regions', () => {
        let total = 0
        let regionsCount = 0

        for (let i = 0; i < 100; i++) {
            const sizes = getRegionSizes(drawRegions({rows: 8, cols: 8}, 5, true)!)
            total += 64
            regionsCount += sizes.size
        }

        expect(total / regionsCount).toBeGreaterThan(3.5)
    })

    test('two grids are not always the same', () => {
        const first = JSON.stringify(drawRegions({rows: 8, cols: 8}, 5, true))
        let different = false

        for (let i = 0; i < 20 && !different; i++) {
            different = JSON.stringify(drawRegions({rows: 8, cols: 8}, 5, true)) !== first
        }

        expect(different).toBe(true)
    })

    test('a grid of one cell is one region when the singletons are allowed', () => {
        expect(generateRegions({rows: 1, cols: 1}, 5, true)).toEqual([[1]])
    })

    test('a grid of one cell cannot be without a singleton: the answer is null', () => {
        expect(generateRegions({rows: 1, cols: 1}, 5, false)).toBeNull()
    })

    test('a grid of one row is cut in pieces of one row, each one in one piece', () => {
        for (let i = 0; i < 50; i++) {
            const regions = generateRegions({rows: 1, cols: 9}, 4, true)

            expect(regions).not.toBeNull()
            expect(areRegionsConnected(regions!).disconnected, show(regions!)).toEqual([])
        }
    })

    test('two singletons that touch the same region cannot make it bigger than the greatest size', () => {
        // A narrow grid, with a greatest size below the one of the options (5): regions are often full, and many
        // singletons are next to the same region. It is the hardest case for the sizes.
        for (let i = 0; i < 300; i++) {
            const regions = generateRegions({rows: 5, cols: 5}, 4, false)
            if (regions === null) continue

            for (const count of getRegionSizes(regions).values()) {
                expect(count, show(regions)).toBeLessThanOrEqual(4)
            }
        }
    })
})

// ---------------------------------------------------------------------------
// cleanSingletons: grids made by hand, for the cases that a random draw almost never gives
// ---------------------------------------------------------------------------

/** A copy of the regions: the function may work on the grid that it is given. */
const copy = (regions: number[][]) => regions.map(row => [...row])

describe('cleanSingletons - a region of one cell joins a region that touches it', () => {
    test('a grid without singleton keeps its regions', () => {
        const regions = [[1, 1, 2], [1, 2, 2]]

        expect(cleanSingletons(copy(regions), 5)).toEqual(regions)
    })

    test('the singleton joins the smallest region that touches it', () => {
        // The cell 3 touches the region 2 (2 cells) by a side and the region 1 (6 cells) by another side.
        const regions = [
            [1, 1, 2],
            [1, 1, 2],
            [1, 1, 3],
        ]

        expect(cleanSingletons(copy(regions), 6)).toEqual([
            [1, 1, 2],
            [1, 1, 2],
            [1, 1, 2],
        ])
    })

    test('the smallest region is chosen even when it is not the first one', () => {
        // The cell 3 is between a region of 4 cells and a region of 2 cells.
        const regions = [[1, 1, 1, 1, 3, 2, 2]]

        expect(cleanSingletons(copy(regions), 6)).toEqual([[1, 1, 1, 1, 2, 2, 2]])
    })

    test('when two regions are as small, the singleton joins one of them, and both can be chosen', () => {
        const regions = [[1, 1, 3, 2, 2]]
        const results = new Set<string>()

        for (let i = 0; i < 100; i++) results.add(JSON.stringify(cleanSingletons(copy(regions), 4)))

        expect(results).toEqual(new Set([
            JSON.stringify([[1, 1, 1, 2, 2]]),
            JSON.stringify([[1, 1, 2, 2, 2]]),
        ]))
    })

    test('the region numbers go from 1 to the number of regions, in the order of the grid', () => {
        // The singleton 1 joins the region 2 (3 cells, smaller than the region 3 of 4 cells): the number 1 is gone.
        const regions = [
            [3, 3, 1, 2],
            [3, 3, 2, 2],
        ]

        expect(cleanSingletons(copy(regions), 5)).toEqual([
            [1, 1, 2, 2],
            [1, 1, 2, 2],
        ])
    })

    test('the numbers are renumbered even when there is no singleton', () => {
        expect(cleanSingletons([[2, 2], [1, 1]], 5)).toEqual([[1, 1], [2, 2]])
    })

    test('several singletons all join a region', () => {
        const regions = [
            [1, 1, 2, 3],
            [1, 1, 2, 2],
            [4, 5, 2, 2],
        ]

        const result = cleanSingletons(copy(regions), 8)

        expect(result).not.toBeNull()
        expect([...getRegionSizes(result!).values()].includes(1)).toBe(false)
        expect(areRegionsConnected(result!).disconnected).toEqual([])
    })
})

describe('cleanSingletons - no room', () => {
    test('a singleton that touches only regions of the greatest size gives null', () => {
        const regions = [
            [1, 1, 1],
            [1, 2, 1],
            [1, 1, 1],
        ]

        expect(cleanSingletons(copy(regions), 8)).toBeNull()
    })

    test('the same singleton joins when the region has room for it', () => {
        const regions = [
            [1, 1, 1],
            [1, 2, 1],
            [1, 1, 1],
        ]

        expect(cleanSingletons(copy(regions), 9)).toEqual([
            [1, 1, 1],
            [1, 1, 1],
            [1, 1, 1],
        ])
    })

    test('a grid of one cell gives null: the cell has no neighbour', () => {
        expect(cleanSingletons([[1]], 5)).toBeNull()
    })

    test('two singletons that touch the same region do not make it bigger than the greatest size', () => {
        // The region 1 has 3 cells and the region 3 has 4. The cell 2 joins the region 1, which has now 4 cells; the cell 4
        // has no room left: neither the region 1 nor the region 3 can take it.
        const regions = [
            [1, 1, 2],
            [1, 3, 3],
            [4, 3, 3],
        ]

        expect(cleanSingletons(copy(regions), 4)).toBeNull()
    })

    test('the same grid is cleaned when the regions have more room', () => {
        const regions = [
            [1, 1, 2],
            [1, 3, 3],
            [4, 3, 3],
        ]

        const result = cleanSingletons(copy(regions), 5)

        expect(result).not.toBeNull()
        expect([...getRegionSizes(result!).values()].includes(1)).toBe(false)
        for (const count of getRegionSizes(result!).values()) expect(count).toBeLessThanOrEqual(5)
    })
})

describe('cleanSingletons - on the regions that generateRegions makes', () => {
    test.each(MAX_SIZES)('with regions of %i cells at most, every answer is valid', (maxRegionSize) => {
        for (const size of SIZES) {
            for (let i = 0; i < GRIDS; i++) {
                const regions = generateRegions(size, maxRegionSize, true)
                if (regions === null) continue

                const result = cleanSingletons(copy(regions), maxRegionSize)
                if (result === null) continue

                // A singleton that joins a region only makes sizes bigger: the squares of four cells stay possible
                expect(squaresAreFeasible(result), show(result)).toBe(true)
                expect(areRegionsConnected(result).disconnected, show(result)).toEqual([])
                expect([...getRegionSizes(result).values()].includes(1), show(result)).toBe(false)
                for (const count of getRegionSizes(result).values()) expect(count, show(result)).toBeLessThanOrEqual(maxRegionSize)
            }
        }
    })
})

// ---------------------------------------------------------------------------
// check2x2region: every square of four cells needs four different values
// ---------------------------------------------------------------------------

describe('check2x2region - the squares of four cells', () => {
    test('a region of 4 cells that fills the square is possible: the values 1, 2, 3, 4', () => {
        expect(check2x2region([[1, 1], [1, 1]])).toBe(true)
    })

    test('two blocks of 4 cells are possible', () => {
        expect(check2x2region([[1, 1, 2, 2], [1, 1, 2, 2]])).toBe(true)
    })

    test('four cells of a region of 3 cells are not possible: the fourth value does not exist', () => {
        // The region 1 has 3 cells, the region 2 has 1: the sizes are 3, 3, 3, 1, and the four values would need 4.
        expect(check2x2region([[1, 1], [1, 2]])).toBe(false)
    })

    test('two regions of one cell in the same square are not possible: both would be 1', () => {
        // The sizes are 1, 1, 2, 2.
        expect(check2x2region([[1, 2], [3, 3]])).toBe(false)
    })

    test('a region of one cell next to three regions that are big enough is possible', () => {
        // The sizes are 1, 2, 3, 4: the values 1, 2, 3, 4 fit exactly.
        const regions = [
            [1, 2, 2, 4],
            [3, 4, 4, 4],
            [3, 3, 5, 5],
        ]

        expect(check2x2region(regions)).toBe(true)
    })

    test('the same square, with a region of 3 cells in place of the one of 4: not possible', () => {
        // The cell at the top right leaves the region 4 and becomes a region of its own: the square at the top left has
        // the sizes 1, 2, 3, 3, and the fourth value does not exist.
        const regions = [
            [1, 2, 2, 6],
            [3, 4, 4, 4],
            [3, 3, 5, 5],
        ]

        expect(check2x2region(regions)).toBe(false)
    })

    test('one square that fails is enough, wherever it is', () => {
        const fine = [
            [1, 1, 2, 2],
            [1, 1, 2, 2],
            [3, 3, 3, 3],
        ]
        const lastRowCut = [
            [1, 1, 2, 2],
            [1, 1, 2, 2],
            [3, 4, 5, 6],
        ]

        expect(check2x2region(fine)).toBe(true)
        expect(check2x2region(lastRowCut)).toBe(false)
    })

    test('a grid of one row, of one column or of one cell has no square: it is possible', () => {
        expect(check2x2region([[1, 1, 1]])).toBe(true)
        expect(check2x2region([[1], [2], [3]])).toBe(true)
        expect(check2x2region([[1]])).toBe(true)
    })

    test('an empty grid has no square: it is possible', () => {
        expect(check2x2region([])).toBe(true)
    })

    test('the answer is the same as the reference, on the regions that generateRegions makes', () => {
        // The regions that are not given do not exist here: the draws give the regions that have passed the check once.
        // Every one of them must pass the reference.
        for (const size of SIZES) {
            for (let i = 0; i < GRIDS; i++) {
                const regions = generateRegions(size, 6, true)
                if (regions === null) continue

                expect(check2x2region(regions), show(regions)).toBe(squaresAreFeasible(regions))
            }
        }
    })
})
