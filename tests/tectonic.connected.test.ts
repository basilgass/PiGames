import {describe, expect, test} from 'vitest'
import {areRegionsConnected, getRegionSizes, isRegionConnected} from "../src/games/tectonic/tectonic.helpers"

/** Tells if the region of a cell is in one piece, with the size of that region worked out from the grid. */
const connectedAt = (regions: number[][], row: number, col: number) =>
    isRegionConnected(regions, getRegionSizes(regions).get(regions[row][col])!, row, col)

describe('isRegionConnected', () => {
    test('a region of one cell is connected', () => {
        expect(connectedAt([[1, 2], [2, 2]], 0, 0)).toBe(true)
    })

    test('a grid made of one region is connected', () => {
        expect(connectedAt([[1, 1, 1], [1, 1, 1]], 1, 2)).toBe(true)
    })

    test('a region in the shape of an L is connected', () => {
        const regions = [
            [1, 2, 2],
            [1, 2, 3],
            [1, 1, 3],
        ]

        expect(connectedAt(regions, 0, 0)).toBe(true)
    })

    test('a region cut in two pieces is not connected', () => {
        const regions = [
            [1, 2, 1],
            [1, 2, 1],
            [3, 2, 3],
        ]

        expect(connectedAt(regions, 0, 0)).toBe(false)
        expect(connectedAt(regions, 0, 2)).toBe(false)
    })

    test('the answer does not depend on the cell of the region that is asked', () => {
        const regions = [
            [1, 1, 2, 1],
            [2, 2, 2, 1],
        ]

        expect(connectedAt(regions, 0, 0)).toBe(false)
        expect(connectedAt(regions, 0, 1)).toBe(false)
        expect(connectedAt(regions, 1, 3)).toBe(false)
        expect(connectedAt(regions, 0, 2)).toBe(true)
    })

    test('two cells that touch only by a corner are not connected', () => {
        const regions = [
            [1, 2],
            [2, 1],
        ]

        expect(connectedAt(regions, 0, 0)).toBe(false)
        expect(connectedAt(regions, 0, 1)).toBe(false)
    })

    test('two regions that are next to each other are each connected', () => {
        const regions = [
            [1, 1, 2, 2],
            [1, 1, 2, 2],
        ]

        expect(connectedAt(regions, 0, 0)).toBe(true)
        expect(connectedAt(regions, 1, 3)).toBe(true)
    })

    test('a region along the edge of the grid is connected', () => {
        const regions = [
            [1, 1, 1],
            [2, 2, 1],
            [2, 2, 1],
        ]

        expect(connectedAt(regions, 0, 0)).toBe(true)
    })

    test('the regions that are given are not changed', () => {
        const regions = [[1, 2], [1, 2]]

        connectedAt(regions, 0, 0)

        expect(regions).toEqual([[1, 2], [1, 2]])
    })
})

describe('areRegionsConnected', () => {
    test('every region is listed once, whatever its size', () => {
        const regions = [
            [1, 1, 2, 2],
            [1, 1, 2, 3],
        ]

        expect(areRegionsConnected(regions)).toEqual({connected: [1, 2, 3], disconnected: []})
    })

    test('a region cut in two pieces is listed once as disconnected', () => {
        const regions = [
            [1, 2, 1],
            [1, 2, 1],
            [3, 2, 3],
        ]

        expect(areRegionsConnected(regions)).toEqual({connected: [2], disconnected: [1, 3]})
    })

    test('a grid made of one region is connected', () => {
        expect(areRegionsConnected([[1, 1], [1, 1]])).toEqual({connected: [1], disconnected: []})
    })

    test('the identifiers are sorted as numbers', () => {
        const regions = [
            [2, 2, 10, 10],
            [3, 3, 10, 10],
        ]

        expect(areRegionsConnected(regions).connected).toEqual([2, 3, 10])
    })

    test('the corners alone do not connect', () => {
        const regions = [
            [1, 2],
            [2, 1],
        ]

        expect(areRegionsConnected(regions)).toEqual({connected: [], disconnected: [1, 2]})
    })

    test('an empty grid has no region', () => {
        expect(areRegionsConnected([])).toEqual({connected: [], disconnected: []})
    })

    test('the regions that are given are not changed', () => {
        const regions = [[1, 2], [1, 2]]

        areRegionsConnected(regions)

        expect(regions).toEqual([[1, 2], [1, 2]])
    })
})
