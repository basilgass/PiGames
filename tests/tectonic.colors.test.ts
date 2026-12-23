import {describe, expect, test} from 'vitest'
import {Tectonic} from "../src/games/tectonic/tectonic"
import {generateRegions} from "../src/helpers/gridFillers/fillTectonic"

/**
 * The colors of the regions: a number from 0 to 3 for each region, so that two regions that touch by a side never have
 * the same color (four colors are enough for a flat map, and three are not: see the wheel below).
 */

/** A game with these regions and no value, the size being the one of the grid. */
const gameOf = (regions: number[][]) => new Tectonic().fromPuzzle({
    rows: regions.length,
    cols: regions[0].length,
    givens: regions.map(row => row.map(() => null)),
    regions,
})

/** The pairs of regions that touch by a side, read from the cells (not from the helper that the game uses). */
function touchingPairs(regions: number[][]): [number, number][] {
    const pairs: [number, number][] = []

    regions.forEach((line, row) => line.forEach((region, col) => {
        for (const [dr, dc] of [[0, 1], [1, 0]]) {
            const other = regions[row + dr]?.[col + dc]
            if (other !== undefined && other !== region) pairs.push([region, other])
        }
    }))

    return pairs
}

const show = (regions: number[][]) => '\n' + regions.map(row => row.map(r => String(r).padStart(2)).join(' ')).join('\n')

/** The properties of every coloring. */
function expectGoodColoring(regions: number[][], colors: Map<number, number>) {
    const label = show(regions)
    const ids = [...new Set(regions.flat())]

    // Every region has a color, and only the regions of the grid
    expect([...colors.keys()].sort((a, b) => a - b), label).toEqual(ids.sort((a, b) => a - b))

    // From 0 to 3
    for (const color of colors.values()) expect([0, 1, 2, 3], label).toContain(color)

    // Two regions that touch never have the same color
    for (const [a, b] of touchingPairs(regions)) expect(colors.get(a), `${label}\nregions ${a} and ${b}`).not.toBe(colors.get(b))
}

describe('getRegionsColor - small grids', () => {
    test('one region has one color', () => {
        const regions = Array.from({length: 5}, () => Array(5).fill(1))
        const colors = gameOf(regions).getRegionsColor()

        expect(colors.size).toBe(1)
        expectGoodColoring(regions, colors)
    })

    test('two regions that touch have two colors', () => {
        const regions = Array.from({length: 5}, () => [1, 1, 1, 2, 2])
        const colors = gameOf(regions).getRegionsColor()

        expect(colors.get(1)).not.toBe(colors.get(2))
        expectGoodColoring(regions, colors)
    })

    test('the grid of the example of the game is colored', () => {
        const regions = [
            [1, 1, 2, 2, 3],
            [1, 1, 2, 2, 3],
            [4, 4, 5, 3, 3],
            [4, 4, 5, 6, 3],
            [4, 6, 6, 6, 6],
        ]

        expectGoodColoring(regions, gameOf(regions).getRegionsColor())
    })

    test('a region surrounded by five regions that touch one after the other needs four colors', () => {
        // The region 6 touches the five others, which make a circle: no coloring with three colors exists.
        const regions = [
            [1, 1, 2, 2, 2],
            [5, 6, 6, 6, 3],
            [5, 6, 6, 6, 3],
            [5, 6, 6, 6, 3],
            [5, 4, 4, 4, 3],
        ]
        const colors = gameOf(regions).getRegionsColor()

        expectGoodColoring(regions, colors)
        expect(new Set(colors.values()).size).toBe(4)
    })

    test('a grid where the first free color for each region, in the order of the grid, fails: the search goes back', () => {
        // Found on generated grids: giving to every region the smallest color that is free, from the top left, leaves one
        // region with no color.
        const regions = [
            [6, 6, 7, 2, 2, 2],
            [6, 7, 7, 7, 2, 1],
            [6, 6, 7, 8, 8, 1],
            [5, 5, 5, 8, 8, 1],
            [4, 5, 5, 3, 3, 1],
            [4, 4, 3, 3, 3, 1],
        ]

        expectGoodColoring(regions, gameOf(regions).getRegionsColor())
    })

    test('regions that touch only by a corner may have the same color, and the grid is colored anyway', () => {
        // The regions 1 and 2 touch only by the corner at the middle of the grid: the regions 1, 3, 2, 4 make a circle of
        // four, and two colors are enough.
        const regions = [
            [1, 1, 1, 3, 3],
            [1, 1, 1, 3, 3],
            [4, 4, 4, 2, 2],
            [4, 4, 4, 2, 2],
            [4, 4, 4, 2, 2],
        ]
        const colors = gameOf(regions).getRegionsColor()

        expectGoodColoring(regions, colors)
        expect(new Set(colors.values()).size).toBeLessThanOrEqual(4)
    })
})

describe('getRegionsColor - the answer', () => {
    const regions = [
        [1, 1, 2, 2, 3],
        [1, 1, 2, 2, 3],
        [4, 4, 5, 3, 3],
        [4, 4, 5, 6, 3],
        [4, 6, 6, 6, 6],
    ]

    test('the same game gives the same colors every time', () => {
        const game = gameOf(regions)

        expect([...game.getRegionsColor()]).toEqual([...game.getRegionsColor()])
    })

    test('the game is not changed', () => {
        const game = gameOf(regions)

        game.getRegionsColor()

        expect(game.getRegions()).toEqual(regions)
    })

    test('the map is a new one at each call: changing it does not change the next answer', () => {
        const game = gameOf(regions)
        const first = game.getRegionsColor()
        const copy = [...first]

        first.clear()

        expect([...game.getRegionsColor()]).toEqual(copy)
    })
})

describe('getRegionsColor - generated grids', () => {
    test.each([5, 6, 9])('regions of %i cells at most: every coloring is good', (maxRegionSize) => {
        for (const [rows, cols] of [[5, 5], [8, 8], [12, 12], [5, 12], [12, 5]]) {
            for (let i = 0; i < 30; i++) {
                const regions = generateRegions({rows, cols}, maxRegionSize, true)
                if (regions === null) continue

                expectGoodColoring(regions, gameOf(regions).getRegionsColor())
            }
        }
    })
})
