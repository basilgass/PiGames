import {describe, expect, test} from 'vitest'
import {getConnectedCells} from "../src/helpers/grid"

/** The cells as a sorted list of "row,col", to compare without caring about the order. */
const keys = (cells: {row: number, col: number}[]) => cells.map(({row, col}) => `${row},${col}`).sort()
const list = (...cells: [number, number][]) => cells.map(([r, c]) => `${r},${c}`).sort()

describe('getConnectedCells', () => {
    test('a cell with no matching neighbour gives only itself', () => {
        const grid = [
            [1, 2, 1],
            [2, 1, 2],
            [1, 2, 1],
        ]

        expect(getConnectedCells(grid, 1, 1)).toEqual([{row: 1, col: 1}])
    })

    test('a grid of one cell gives that cell', () => {
        expect(getConnectedCells([[7]], 0, 0)).toEqual([{row: 0, col: 0}])
    })

    test('the first cell comes first', () => {
        const grid = [[1, 1, 1], [1, 1, 1]]

        expect(getConnectedCells(grid, 1, 1)[0]).toEqual({row: 1, col: 1})
    })

    test('a grid of one value gives every cell, once', () => {
        const grid = [[1, 1, 1], [1, 1, 1], [1, 1, 1]]

        const cells = getConnectedCells(grid, 0, 0)

        expect(cells).toHaveLength(9)
        expect(new Set(keys(cells)).size).toBe(9)
    })

    test('two separate islands: only the one of the first cell is given', () => {
        const grid = [
            [1, 1, 2, 1],
            [2, 2, 2, 1],
        ]

        expect(keys(getConnectedCells(grid, 0, 0))).toEqual(list([0, 0], [0, 1]))
        expect(keys(getConnectedCells(grid, 1, 3))).toEqual(list([0, 3], [1, 3]))
    })

    test('the diagonals do not connect', () => {
        const grid = [
            [1, 2],
            [2, 1],
        ]

        expect(keys(getConnectedCells(grid, 0, 0))).toEqual(list([0, 0]))
    })

    test('the result is the same whatever the cell of the island it starts from', () => {
        const grid = [
            [1, 1, 2],
            [2, 1, 2],
            [2, 1, 1],
        ]
        const island = list([0, 0], [0, 1], [1, 1], [2, 1], [2, 2])

        for (const [row, col] of [[0, 0], [0, 1], [1, 1], [2, 1], [2, 2]]) {
            expect(keys(getConnectedCells(grid, row, col))).toEqual(island)
        }
    })

    test('a U shape is followed to its end', () => {
        const grid = [
            [1, 2, 1],
            [1, 2, 1],
            [1, 1, 1],
        ]

        expect(keys(getConnectedCells(grid, 0, 0))).toHaveLength(7)
        expect(keys(getConnectedCells(grid, 0, 0))).toContainEqual('0,2')
    })

    test('the cells on the edges of the grid are handled', () => {
        const grid = [
            [1, 1],
            [1, 2],
        ]

        expect(keys(getConnectedCells(grid, 0, 0))).toEqual(list([0, 0], [0, 1], [1, 0]))
        expect(keys(getConnectedCells(grid, 1, 1))).toEqual(list([1, 1]))
    })

    test('a rectangular grid is read by row then by column', () => {
        const grid = [[1, 1, 1, 1, 1]]

        expect(getConnectedCells(grid, 0, 2)).toHaveLength(5)
        expect(getConnectedCells([[1], [1], [1]], 2, 0)).toHaveLength(3)
    })

    test('a custom rule decides which cells are crossed', () => {
        const grid = [
            [1, 2, 9],
            [8, 3, 9],
        ]

        const close = (value: number, target: number) => Math.abs(value - target) <= 2

        expect(keys(getConnectedCells(grid, 0, 0, close))).toEqual(list([0, 0], [0, 1], [1, 1]))
    })

    test('the rule receives the value of the cell and the value of the first cell', () => {
        const grid = [[5, 5, 6]]
        const calls: [number, number][] = []

        getConnectedCells(grid, 0, 0, (value, target) => {
            calls.push([value, target])
            return value === target
        })

        expect(calls.every(([, target]) => target === 5)).toBe(true)
    })

    test('the grid is not changed', () => {
        const grid = [[1, 1], [2, 1]]

        getConnectedCells(grid, 0, 0)

        expect(grid).toEqual([[1, 1], [2, 1]])
    })

    test('objects are matched by equality by default', () => {
        const a = {id: 1}
        const grid = [[a, a], [{id: 1}, a]]

        expect(keys(getConnectedCells(grid, 0, 0))).toEqual(list([0, 0], [0, 1], [1, 1]))
    })
})
