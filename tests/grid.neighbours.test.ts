import {describe, expect, test} from 'vitest'
import {createGrid, getAdjacentCells, getDiagonalCells, getNeighbours, getNeighboursMask} from "../src/helpers/grid"
import {bits} from "../src/helpers/bits"
import type {CellDiagonalDirection, CellDirection} from "../src/core/types/game.types"

// Every cell holds its own position, so that the result tells where the cells come from.
const positions = createGrid({rows: 6, cols: 6}, (row, col) => [row, col])

describe('getNeighbours - diagonals', () => {
    test.each([
        ['top-left', 4, 4, [[3, 3], [2, 2]]],
        ['top-right', 4, 1, [[3, 2], [2, 3]]],
        ['bottom-left', 1, 4, [[2, 3], [3, 2]]],
        ['bottom-right', 1, 1, [[2, 2], [3, 3]]],
    ] as const)('%s gives the two next cells, the nearest first', (direction, row, col, expected) => {
        expect(getNeighbours(positions, row, col, direction)).toEqual(expected)
    })

    test.each([
        ['top-left', 0, 3],
        ['top-left', 3, 0],
        ['top-right', 0, 3],
        ['top-right', 3, 5],
        ['bottom-left', 5, 3],
        ['bottom-left', 3, 0],
        ['bottom-right', 5, 3],
        ['bottom-right', 3, 5],
    ] as const)('%s at the edge (%i;%i) gives nothing', (direction, row, col) => {
        expect(getNeighbours(positions, row, col, direction)).toEqual([])
    })

    test.each([
        ['top-left', 1, 1, [[0, 0]]],
        ['top-right', 1, 4, [[0, 5]]],
        ['bottom-left', 4, 1, [[5, 0]]],
        ['bottom-right', 4, 4, [[5, 5]]],
    ] as const)('%s one cell from the corner gives only one cell', (direction, row, col, expected) => {
        expect(getNeighbours(positions, row, col, direction)).toEqual(expected)
    })

    test('a diagonal goes in both directions at once, never along a row or a column', () => {
        const from = [2, 3]

        const diagonals: CellDiagonalDirection[] = ['top-left', 'top-right', 'bottom-left', 'bottom-right']
        for (const direction of diagonals) {
            for (const [row, col] of getNeighbours(positions, from[0], from[1], direction)) {
                expect(row).not.toBe(from[0])
                expect(col).not.toBe(from[1])
            }
        }
    })

    test('works on a grid that is not a square', () => {
        const wide = [[1, 2, 3, 4], [5, 6, 7, 8]]

        expect(getNeighbours(wide, 0, 0, 'bottom-right')).toEqual([6])
        expect(getNeighbours(wide, 1, 3, 'top-left')).toEqual([3])
        expect(getNeighbours(wide, 1, 0, 'top-right')).toEqual([2])
        expect(getNeighbours(wide, 0, 3, 'bottom-left')).toEqual([7])
    })

    test('the number of cells can be limited', () => {
        expect(getNeighbours(positions, 0, 0, 'bottom-right', 1)).toEqual([[1, 1]])
        expect(getNeighbours(positions, 0, 0, 'bottom-right', 3)).toEqual([[1, 1], [2, 2], [3, 3]])
    })
})

describe('getNeighbours - the eight cells around a cell', () => {
    const sides: CellDirection[] = ['top', 'bottom', 'left', 'right']
    const diagonals: CellDiagonalDirection[] = ['top-left', 'top-right', 'bottom-left', 'bottom-right']

    const around = (row: number, col: number) => [...sides, ...diagonals]
        .flatMap(direction => getNeighbours(positions, row, col, direction, 1))
        .map(([r, c]) => `${r},${c}`)
        .sort()

    test('one cell in each direction gives the eight neighbours, once each', () => {
        expect(around(2, 3)).toEqual(['1,2', '1,3', '1,4', '2,2', '2,4', '3,2', '3,3', '3,4'])
    })

    test('a corner has three neighbours', () => {
        expect(around(0, 0)).toEqual(['0,1', '1,0', '1,1'])
        expect(around(5, 5)).toEqual(['4,4', '4,5', '5,4'])
    })

    test('an edge has five neighbours', () => {
        expect(around(0, 3)).toHaveLength(5)
        expect(around(3, 0)).toHaveLength(5)
    })
})

describe('getAdjacentCells and getDiagonalCells', () => {
    const grid = createGrid({rows: 5, cols: 6}, (row, col) => `${row},${col}`)

    test('the cells on the four sides', () => {
        expect(getAdjacentCells(grid, 2, 3)).toEqual({top: '1,3', bottom: '3,3', left: '2,2', right: '2,4'})
    })

    test('the cells on the four diagonals', () => {
        expect(getDiagonalCells(grid, 2, 3)).toEqual({topLeft: '1,2', topRight: '1,4', bottomLeft: '3,2', bottomRight: '3,4'})
    })

    test('the diagonal cells are four different cells', () => {
        const values = Object.values(getDiagonalCells(grid, 2, 3))

        expect(new Set(values).size).toBe(4)
    })

    test('a diagonal cell outside the grid is null, in a corner', () => {
        expect(getDiagonalCells(grid, 0, 0)).toEqual({topLeft: null, topRight: null, bottomLeft: null, bottomRight: '1,1'})
        expect(getDiagonalCells(grid, 0, 5)).toEqual({topLeft: null, topRight: null, bottomLeft: '1,4', bottomRight: null})
        expect(getDiagonalCells(grid, 4, 0)).toEqual({topLeft: null, topRight: '3,1', bottomLeft: null, bottomRight: null})
        expect(getDiagonalCells(grid, 4, 5)).toEqual({topLeft: '3,4', topRight: null, bottomLeft: null, bottomRight: null})
    })

    test('a diagonal cell outside the grid is null, on an edge', () => {
        expect(getDiagonalCells(grid, 0, 3)).toEqual({topLeft: null, topRight: null, bottomLeft: '1,2', bottomRight: '1,4'})
        expect(getDiagonalCells(grid, 4, 3)).toEqual({topLeft: '3,2', topRight: '3,4', bottomLeft: null, bottomRight: null})
    })

    test('the distance can be changed', () => {
        expect(getDiagonalCells(grid, 2, 2, 2)).toEqual({topLeft: '0,0', topRight: '0,4', bottomLeft: '4,0', bottomRight: '4,4'})
    })

    test('the sides and the diagonals together are the eight cells around a cell', () => {
        const around = [...Object.values(getAdjacentCells(grid, 2, 3)), ...Object.values(getDiagonalCells(grid, 2, 3))]

        expect(around.sort()).toEqual(['1,2', '1,3', '1,4', '2,2', '2,4', '3,2', '3,3', '3,4'])
    })
})

describe('getNeighboursMask', () => {
    const numbers = [
        [1, 2, 3],
        [4, 5, 6],
        [7, 8, 9],
    ]
    const identity = (value: number) => value

    test('gives the values of the four sides by default', () => {
        expect(getNeighboursMask(numbers, 1, 1, identity)).toBe(bits.fromValues([2, 4, 6, 8]))
    })

    test('gives the values of the eight neighbours with the diagonals', () => {
        expect(getNeighboursMask(numbers, 1, 1, identity, true)).toBe(bits.fromValues([1, 2, 3, 4, 6, 7, 8, 9]))
    })

    test('does not hold the value of the cell itself', () => {
        expect(bits.has(getNeighboursMask(numbers, 1, 1, identity, true), 5)).toBe(false)
    })

    test('a corner has two neighbours on its sides and three with the diagonals', () => {
        expect(getNeighboursMask(numbers, 0, 0, identity)).toBe(bits.fromValues([2, 4]))
        expect(getNeighboursMask(numbers, 0, 0, identity, true)).toBe(bits.fromValues([2, 4, 5]))
        expect(getNeighboursMask(numbers, 2, 2, identity, true)).toBe(bits.fromValues([5, 6, 8]))
    })

    test('an edge has three neighbours on its sides and five with the diagonals', () => {
        expect(getNeighboursMask(numbers, 0, 1, identity)).toBe(bits.fromValues([1, 3, 5]))
        expect(getNeighboursMask(numbers, 0, 1, identity, true)).toBe(bits.fromValues([1, 3, 4, 5, 6]))
    })

    test('a value that is in several neighbours is in the mask once', () => {
        const same = [[3, 3, 3], [3, 0, 3], [3, 3, 3]]

        expect(getNeighboursMask(same, 1, 1, identity, true)).toBe(bits.fromValues([3]))
    })

    test('the cells without a value add nothing', () => {
        const grid = [[null, 2, null], [null, 0, 4], [null, null, null]]

        expect(getNeighboursMask(grid, 1, 1, value => value, true)).toBe(bits.fromValues([2, 4]))
    })

    test('a cell with no neighbour value gives the empty set', () => {
        const grid = [[null, null, null], [null, 7, null], [null, null, null]]

        expect(getNeighboursMask(grid, 1, 1, value => value, true)).toBe(0)
    })

    test('the value is read with the function that is given', () => {
        const cells: { given: number | null, user: number | null }[][] = [
            [{given: 1, user: null}, {given: null, user: 2}],
            [{given: null, user: null}, {given: null, user: null}],
        ]

        const mask = getNeighboursMask(cells, 1, 1, cell => cell.given ?? cell.user, true)

        expect(mask).toBe(bits.fromValues([1, 2]))
    })

    test('a grid that is not a square is read by row then by column', () => {
        const wide = [[1, 2, 3, 4], [5, 6, 7, 8]]

        expect(getNeighboursMask(wide, 1, 3, identity, true)).toBe(bits.fromValues([3, 4, 7]))
    })
})
