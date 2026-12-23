import {describe, expect, test} from 'vitest'
import {getAdjacentRegions, getNeighbourCells, getRegionCells} from "../src/games/tectonic/tectonic.helpers"
import {generateRegions} from "../src/helpers/gridFillers/fillTectonic"
import type {RowCol} from "../src/core/types/game.types"

/** The cells in reading order, so that the tests do not depend on the order that a helper uses. */
const sorted = (cells: RowCol[]) => [...cells].sort((a, b) => a.row - b.row || a.col - b.col)

/** The cells from pairs `[row, col]`, in reading order. */
const cellsOf = (...pairs: [number, number][]) => sorted(pairs.map(([row, col]) => ({row, col})))

describe('getRegionCells', () => {
    const regions = [
        [1, 2, 2],
        [1, 2, 3],
        [1, 1, 3],
    ]

    test('gives every cell of the region, in reading order', () => {
        expect(getRegionCells(regions, 2)).toEqual(cellsOf([0, 1], [0, 2], [1, 1]))
    })

    test('gives the cells of each region of the grid', () => {
        expect(getRegionCells(regions, 1)).toEqual(cellsOf([0, 0], [1, 0], [2, 0], [2, 1]))
        expect(getRegionCells(regions, 3)).toEqual(cellsOf([1, 2], [2, 2]))
    })

    test('every cell of the grid is in the list of its own region', () => {
        regions.forEach((line, row) => line.forEach((region, col) => {
            expect(getRegionCells(regions, region)).toContainEqual({row, col})
        }))
    })

    test('the lists of the regions share no cell and together hold every cell', () => {
        const all = [1, 2, 3].flatMap(region => getRegionCells(regions, region))

        expect(all).toHaveLength(9)
        expect(new Set(all.map(({row, col}) => `${row},${col}`)).size).toBe(9)
    })

    test('a region of one cell gives only that cell', () => {
        expect(getRegionCells([[1, 2], [2, 2]], 1)).toEqual([{row: 0, col: 0}])
    })

    test('a grid made of one region gives every cell', () => {
        expect(getRegionCells([[1, 1], [1, 1]], 1)).toHaveLength(4)
    })

    test('a region cut in two pieces gives both pieces', () => {
        const cut = [
            [1, 2, 1],
            [1, 2, 1],
        ]

        expect(getRegionCells(cut, 1)).toEqual(cellsOf([0, 0], [0, 2], [1, 0], [1, 2]))
    })

    test('works on a rectangular grid', () => {
        expect(getRegionCells([[1, 1, 1, 1], [2, 2, 2, 1]], 2)).toEqual(cellsOf([1, 0], [1, 1], [1, 2]))
    })

    test('a region that is not in the grid gives an empty list', () => {
        expect(getRegionCells(regions, 4)).toEqual([])
    })

    test('an empty grid gives an empty list', () => {
        expect(getRegionCells([], 1)).toEqual([])
    })
})

describe('getNeighbourCells', () => {
    const grid = [
        [0, 0, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
    ]

    test('a cell inside the grid has the four cells of its sides by default', () => {
        expect(sorted(getNeighbourCells(grid, 1, 1))).toEqual(cellsOf([0, 1], [1, 0], [1, 2], [2, 1]))
    })

    test('with the diagonals, a cell inside the grid has eight neighbours', () => {
        const neighbours = getNeighbourCells(grid, 1, 1, true)

        expect(sorted(neighbours)).toEqual(cellsOf(
            [0, 0], [0, 1], [0, 2],
            [1, 0], [1, 2],
            [2, 0], [2, 1], [2, 2],
        ))
    })

    test('the cell itself is never a neighbour', () => {
        expect(getNeighbourCells(grid, 1, 1, true)).not.toContainEqual({row: 1, col: 1})
    })

    test('a corner has two neighbours by the sides, three with the diagonals', () => {
        expect(sorted(getNeighbourCells(grid, 0, 0))).toEqual(cellsOf([0, 1], [1, 0]))
        expect(sorted(getNeighbourCells(grid, 0, 0, true))).toEqual(cellsOf([0, 1], [1, 0], [1, 1]))
    })

    test('the opposite corner has its own neighbours', () => {
        expect(sorted(getNeighbourCells(grid, 2, 3, true))).toEqual(cellsOf([1, 2], [1, 3], [2, 2]))
    })

    test('a cell on a side has three neighbours by the sides, five with the diagonals', () => {
        expect(sorted(getNeighbourCells(grid, 0, 2))).toEqual(cellsOf([0, 1], [0, 3], [1, 2]))
        expect(sorted(getNeighbourCells(grid, 0, 2, true))).toEqual(cellsOf([0, 1], [0, 3], [1, 1], [1, 2], [1, 3]))
        expect(sorted(getNeighbourCells(grid, 1, 3, true))).toEqual(cellsOf([0, 2], [0, 3], [1, 2], [2, 2], [2, 3]))
    })

    test('never gives a cell outside a rectangular grid', () => {
        for (let row = 0; row < grid.length; row++) {
            for (let col = 0; col < grid[0].length; col++) {
                for (const cell of getNeighbourCells(grid, row, col, true)) {
                    expect(cell.row).toBeGreaterThanOrEqual(0)
                    expect(cell.row).toBeLessThan(grid.length)
                    expect(cell.col).toBeGreaterThanOrEqual(0)
                    expect(cell.col).toBeLessThan(grid[0].length)
                }
            }
        }
    })

    test('a grid of one cell has no neighbour', () => {
        expect(getNeighbourCells([[0]], 0, 0, true)).toEqual([])
    })

    test('a grid of one row has the neighbours of the row only', () => {
        expect(sorted(getNeighbourCells([[0, 0, 0]], 0, 1, true))).toEqual(cellsOf([0, 0], [0, 2]))
    })

    test('a grid of one column has the neighbours of the column only', () => {
        expect(sorted(getNeighbourCells([[0], [0], [0]], 1, 0, true))).toEqual(cellsOf([0, 0], [2, 0]))
    })

    test('the values of the grid do not matter, only its shape', () => {
        const other = [[1, 2], [3, 4]]

        expect(sorted(getNeighbourCells(other, 0, 0, true))).toEqual(cellsOf([0, 1], [1, 0], [1, 1]))
    })
})

describe('getAdjacentRegions', () => {
    const regions = [
        [1, 1, 2],
        [1, 3, 2],
        [4, 3, 3],
    ]

    test('gives the regions that touch the region by a side, in increasing order', () => {
        expect(getAdjacentRegions(regions, 1)).toEqual([2, 3, 4])
        expect(getAdjacentRegions(regions, 2)).toEqual([1, 3])
        expect(getAdjacentRegions(regions, 3)).toEqual([1, 2, 4])
        expect(getAdjacentRegions(regions, 4)).toEqual([1, 3])
    })

    test('the region itself is never in the list', () => {
        for (const region of [1, 2, 3, 4]) expect(getAdjacentRegions(regions, region)).not.toContain(region)
    })

    test('each region is in the list once, even when it touches the region on several sides', () => {
        // The region 3 touches the region 1 by two sides, and the region 2 by two sides.
        expect(getAdjacentRegions(regions, 3).filter(region => region === 1)).toHaveLength(1)
        expect(getAdjacentRegions(regions, 3).filter(region => region === 2)).toHaveLength(1)
    })

    test('regions that touch only by a corner are not adjacent', () => {
        const diagonal = [
            [1, 3],
            [3, 2],
        ]

        expect(getAdjacentRegions(diagonal, 1)).toEqual([3])
        expect(getAdjacentRegions(diagonal, 2)).toEqual([3])
    })

    test('a grid made of one region has no adjacent region', () => {
        expect(getAdjacentRegions([[1, 1], [1, 1]], 1)).toEqual([])
    })

    test('a region that is not in the grid has no adjacent region', () => {
        expect(getAdjacentRegions(regions, 9)).toEqual([])
    })

    test('a region that is cut in two pieces gives the neighbours of both pieces', () => {
        const cut = [
            [1, 2, 1],
            [3, 3, 3],
        ]

        expect(getAdjacentRegions(cut, 1)).toEqual([2, 3])
    })

    test('if a region is in the list of another, the other is in its list', () => {
        for (const size of [{rows: 5, cols: 5}, {rows: 8, cols: 8}, {rows: 12, cols: 5}]) {
            for (let i = 0; i < 20; i++) {
                const generated = generateRegions(size, 6, true)
                if (generated === null) continue

                const ids = [...new Set(generated.flat())]
                for (const a of ids) {
                    for (const b of getAdjacentRegions(generated, a)) {
                        expect(getAdjacentRegions(generated, b), `regions ${a} and ${b}`).toContain(a)
                    }
                }
            }
        }
    })
})
