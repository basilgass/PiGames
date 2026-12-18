import {describe, expect, test} from 'vitest'
import {regionSizes} from "../src/games/tectonic/tectonic.helpers"

describe('regionSizes', () => {
    test('counts the cells of each region', () => {
        const regions = [
            [1, 1, 2, 2, 2],
            [1, 3, 3, 2, 4],
            [1, 3, 5, 4, 4],
            [6, 6, 5, 4, 7],
            [6, 6, 7, 7, 7],
        ]

        expect(regionSizes(regions)).toEqual(new Map([[1, 4], [2, 4], [3, 3], [4, 4], [5, 2], [6, 4], [7, 4]]))
    })

    test('the sizes add up to the number of cells', () => {
        const regions = [[1, 1, 2], [3, 2, 2]]

        const total = [...regionSizes(regions).values()].reduce((sum, size) => sum + size, 0)

        expect(total).toBe(6)
    })

    test('a grid made of one region gives one entry', () => {
        expect(regionSizes([[1, 1], [1, 1], [1, 1]])).toEqual(new Map([[1, 6]]))
    })

    test('a region of one cell has the size 1', () => {
        expect(regionSizes([[1, 2], [2, 2]]).get(1)).toBe(1)
    })

    test('the identifiers do not have to be contiguous', () => {
        expect(regionSizes([[2, 2], [7, 7]])).toEqual(new Map([[2, 2], [7, 2]]))
    })

    test('a region that is not in the grid has no size', () => {
        expect(regionSizes([[1, 1], [2, 2]]).get(3)).toBeUndefined()
    })

    test('an empty grid gives no region', () => {
        expect(regionSizes([]).size).toBe(0)
    })

    test('the regions that are given are not changed', () => {
        const regions = [[1, 1], [2, 2]]

        regionSizes(regions)

        expect(regions).toEqual([[1, 1], [2, 2]])
    })
})
