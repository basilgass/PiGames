import {describe, expect, test, vi} from 'vitest'
import {
    createGrid,
    every2D,
    filter2D,
    find2D,
    forEach2D,
    forEachInColumn,
    forEachInOrthogonal,
    forEachInRow,
    getAdjacentCells,
    getNeighbours,
    getOrthogonals,
    isGridOfSize,
    isGridSquare,
    map2D,
    some2D
} from "../src/helpers/grid"

const grid = [
    [1, 2, 3],
    [4, 5, 6],
    [7, 8, 9]
]

describe('every2D', () => {
    test('true when every cell satisfies the callback', () => {
        expect(every2D(grid, value => value > 0)).toBe(true)
    })

    test('false when a single cell fails', () => {
        expect(every2D(grid, value => value !== 5)).toBe(false)
    })

    test('false when the first cell fails', () => {
        expect(every2D(grid, value => value !== 1)).toBe(false)
    })

    test('false when the last cell fails', () => {
        expect(every2D(grid, value => value !== 9)).toBe(false)
    })

    test('true for an empty grid', () => {
        expect(every2D([], () => false)).toBe(true)
    })

    test('true for a grid of empty rows', () => {
        expect(every2D([[], []], () => false)).toBe(true)
    })

    test('visits the cells row by row, from the top left', () => {
        const visited: [number, number][] = []
        every2D(grid, (_, row, col) => {
            visited.push([row, col])
            return true
        })

        expect(visited).toEqual([
            [0, 0], [0, 1], [0, 2],
            [1, 0], [1, 1], [1, 2],
            [2, 0], [2, 1], [2, 2]
        ])
    })

    test('stops at the first cell that fails', () => {
        const callback = vi.fn((value: number) => value < 5)
        every2D(grid, callback)

        expect(callback).toHaveBeenCalledTimes(5) // 1, 2, 3, 4, then 5 fails
    })

    test('gives the value, the row, the column and the grid to the callback', () => {
        const callback = vi.fn(() => true)
        every2D(grid, callback)

        expect(callback).toHaveBeenNthCalledWith(1, 1, 0, 0, grid)
        expect(callback).toHaveBeenNthCalledWith(6, 6, 1, 2, grid)
        expect(callback).toHaveBeenNthCalledWith(9, 9, 2, 2, grid)
    })

    test('handles a non square grid', () => {
        expect(every2D([[1, 2, 3], [4]], value => value > 0)).toBe(true)
        expect(every2D([[1, 2, 3], [4]], value => value < 4)).toBe(false)
    })

    test('uses the row and the column to decide', () => {
        const diagonal = [
            [1, 0, 0],
            [0, 1, 0],
            [0, 0, 1]
        ]

        expect(every2D(diagonal, (value, row, col) => (value === 1) === (row === col))).toBe(true)
    })
})

describe('some2D', () => {
    test('true when a cell satisfies the callback', () => {
        expect(some2D(grid, value => value === 5)).toBe(true)
    })

    test('false when no cell satisfies the callback', () => {
        expect(some2D(grid, value => value > 9)).toBe(false)
    })

    test('true when only the first cell satisfies the callback', () => {
        expect(some2D(grid, value => value === 1)).toBe(true)
    })

    test('true when only the last cell satisfies the callback', () => {
        expect(some2D(grid, value => value === 9)).toBe(true)
    })

    test('false for an empty grid', () => {
        expect(some2D([], () => true)).toBe(false)
    })

    test('false for a grid of empty rows', () => {
        expect(some2D([[], []], () => true)).toBe(false)
    })

    test('visits the cells row by row, from the top left', () => {
        const visited: [number, number][] = []
        some2D(grid, (_, row, col) => {
            visited.push([row, col])
            return false
        })

        expect(visited).toEqual([
            [0, 0], [0, 1], [0, 2],
            [1, 0], [1, 1], [1, 2],
            [2, 0], [2, 1], [2, 2]
        ])
    })

    test('stops at the first cell that matches', () => {
        const callback = vi.fn((value: number) => value === 5)
        some2D(grid, callback)

        expect(callback).toHaveBeenCalledTimes(5) // 1, 2, 3, 4, then 5 matches
    })

    test('gives the value, the row, the column and the grid to the callback', () => {
        const callback = vi.fn(() => false)
        some2D(grid, callback)

        expect(callback).toHaveBeenNthCalledWith(1, 1, 0, 0, grid)
        expect(callback).toHaveBeenNthCalledWith(6, 6, 1, 2, grid)
        expect(callback).toHaveBeenNthCalledWith(9, 9, 2, 2, grid)
    })

    test('handles a non square grid', () => {
        expect(some2D([[1, 2, 3], [4]], value => value === 4)).toBe(true)
        expect(some2D([[1, 2, 3], [4]], value => value === 5)).toBe(false)
    })

    test('uses the row and the column to decide', () => {
        expect(some2D(grid, (_, row, col) => row === 2 && col === 0)).toBe(true)
        expect(some2D(grid, (_, row, col) => row === 3 || col === 3)).toBe(false)
    })
})

describe('every2D and some2D together', () => {
    test.each([
        ['all true', () => true],
        ['all false', () => false],
        ['only 5', (value: number) => value === 5],
        ['not 5', (value: number) => value !== 5]
    ])('every2D(not p) is the opposite of some2D(p) - %s', (_, predicate) => {
        expect(every2D(grid, value => !predicate(value))).toBe(!some2D(grid, predicate))
    })
})


describe('getOrthogonals', () => {
    const wide = [
        [1, 2, 3, 4],
        [5, 6, 7, 8]
    ]

    describe('without the cell itself (default)', () => {
        test('returns the other cells of the row and of the column', () => {
            expect(getOrthogonals(grid, 1, 1).sort()).toEqual([2, 4, 6, 8])
        })

        test('does not return the cell itself', () => {
            expect(getOrthogonals(grid, 1, 1)).not.toContain(grid[1][1])
        })

        test('is the same with includeSelf set to false', () => {
            expect(getOrthogonals(grid, 1, 1, false)).toEqual(getOrthogonals(grid, 1, 1))
        })

        test.each([
            [0, 0], [0, 1], [0, 2],
            [1, 0], [1, 1], [1, 2],
            [2, 0], [2, 1], [2, 2]
        ])('returns rows + columns - 2 cells from (%i, %i)', (row, col) => {
            expect(getOrthogonals(grid, row, col)).toHaveLength(3 + 3 - 2)
        })

        test('handles a non square grid', () => {
            expect(getOrthogonals(wide, 1, 2).sort()).toEqual([3, 5, 6, 8])
            expect(getOrthogonals(wide, 0, 0).sort()).toEqual([2, 3, 4, 5])
        })

        test('returns nothing for a grid of a single cell', () => {
            expect(getOrthogonals([[42]], 0, 0)).toEqual([])
        })
    })

    describe('with the cell itself', () => {
        test('returns every cell of the row and of the column, once each', () => {
            expect(getOrthogonals(grid, 1, 1, true).sort()).toEqual([2, 4, 5, 6, 8])
        })

        test('returns the cell itself first', () => {
            expect(getOrthogonals(grid, 2, 0, true)[0]).toBe(grid[2][0])
        })

        test.each([
            [0, 0], [0, 1], [0, 2],
            [1, 0], [1, 1], [1, 2],
            [2, 0], [2, 1], [2, 2]
        ])('returns rows + columns - 1 cells from (%i, %i)', (row, col) => {
            expect(getOrthogonals(grid, row, col, true)).toHaveLength(3 + 3 - 1)
        })

        test('handles a non square grid', () => {
            expect(getOrthogonals(wide, 1, 2, true).sort()).toEqual([3, 5, 6, 7, 8])
        })

        test('returns the single cell of a grid of a single cell', () => {
            expect(getOrthogonals([[42]], 0, 0, true)).toEqual([42])
        })
    })

    test('returns the cells themselves, not copies', () => {
        const a = {id: 'a'}
        const b = {id: 'b'}
        const c = {id: 'c'}
        const d = {id: 'd'}
        const cells = [[a, b], [c, d]]
        const result = getOrthogonals(cells, 0, 0)

        expect(result).toHaveLength(2)
        expect(result.some(cell => cell === b)).toBe(true)
        expect(result.some(cell => cell === c)).toBe(true)
    })

    test('returns a new array, and does not change the grid', () => {
        const copy = structuredClone(grid)
        const result = getOrthogonals(grid, 1, 1, true)
        result.length = 0

        expect(grid).toEqual(copy)
    })
})

describe('getAdjacentCells', () => {
    test('returns the four neighbors of a cell in the middle', () => {
        expect(getAdjacentCells(grid, 1, 1)).toEqual({top: 2, bottom: 8, left: 4, right: 6})
    })

    test.each([
        ['top left corner', 0, 0, {top: null, bottom: 4, left: null, right: 2}],
        ['top right corner', 0, 2, {top: null, bottom: 6, left: 2, right: null}],
        ['bottom left corner', 2, 0, {top: 4, bottom: null, left: null, right: 8}],
        ['bottom right corner', 2, 2, {top: 6, bottom: null, left: 8, right: null}]
    ])('returns null for the two missing neighbors of the %s', (_, row, col, expected) => {
        expect(getAdjacentCells(grid, row, col)).toEqual(expected)
    })

    test.each([
        ['top edge', 0, 1, {top: null, bottom: 5, left: 1, right: 3}],
        ['bottom edge', 2, 1, {top: 5, bottom: null, left: 7, right: 9}],
        ['left edge', 1, 0, {top: 1, bottom: 7, left: null, right: 5}],
        ['right edge', 1, 2, {top: 3, bottom: 9, left: 5, right: null}]
    ])('returns null for the missing neighbor of the %s', (_, row, col, expected) => {
        expect(getAdjacentCells(grid, row, col)).toEqual(expected)
    })

    test('returns only null for a grid of a single cell', () => {
        expect(getAdjacentCells([[42]], 0, 0)).toEqual({top: null, bottom: null, left: null, right: null})
    })

    test('handles a non square grid', () => {
        const wide = [
            [1, 2, 3, 4],
            [5, 6, 7, 8]
        ]

        expect(getAdjacentCells(wide, 0, 3)).toEqual({top: null, bottom: 8, left: 3, right: null})
        expect(getAdjacentCells(wide, 1, 1)).toEqual({top: 2, bottom: null, left: 5, right: 7})
    })

    test('returns a neighbor that holds a falsy value, and not null', () => {
        const falsy = [
            [0, '', false],
            [false, 'x', 0],
            [0, 0, 0]
        ]

        expect(getAdjacentCells(falsy, 1, 1)).toEqual({top: '', bottom: 0, left: false, right: 0})
    })

    test('returns the cells themselves, not copies', () => {
        const a = {id: 'a'}
        const b = {id: 'b'}
        const c = {id: 'c'}
        const d = {id: 'd'}
        const cells = [[a, b], [c, d]]
        const adjacent = getAdjacentCells(cells, 0, 0)

        expect(adjacent.right).toBe(b)
        expect(adjacent.bottom).toBe(c)
    })

    test('does not return the cell itself nor the diagonal ones', () => {
        const adjacent = getAdjacentCells(grid, 1, 1)

        expect(Object.values(adjacent)).not.toContain(grid[1][1])
        expect(Object.values(adjacent)).not.toContain(1)
        expect(Object.values(adjacent)).not.toContain(9)
    })

    test('returns a new object each time, and does not change the grid', () => {
        const copy = structuredClone(grid)

        expect(getAdjacentCells(grid, 1, 1)).not.toBe(getAdjacentCells(grid, 1, 1))
        expect(grid).toEqual(copy)
    })
})

type Visit = [value: number, row: number, col: number]

/** Collects every call of a "forEach" function as [value, row, col]. */
function collect(run: (callback: (value: number, row: number, col: number) => void) => void): Visit[] {
    const visited: Visit[] = []
    run((value, row, col) => visited.push([value, row, col]))

    return visited
}

describe('forEach2D', () => {
    test('visits every cell row by row, with its value and its coordinates', () => {
        expect(collect(callback => forEach2D(grid, callback))).toEqual([
            [1, 0, 0], [2, 0, 1], [3, 0, 2],
            [4, 1, 0], [5, 1, 1], [6, 1, 2],
            [7, 2, 0], [8, 2, 1], [9, 2, 2]
        ])
    })

    test('gives the grid as the fourth argument', () => {
        const callback = vi.fn()
        forEach2D(grid, callback)

        expect(callback).toHaveBeenCalledTimes(9)
        callback.mock.calls.forEach(call => expect(call[3]).toBe(grid))
    })

    test('does nothing for an empty grid or a grid of empty rows', () => {
        expect(collect(callback => forEach2D([], callback))).toEqual([])
        expect(collect(callback => forEach2D([[], []], callback))).toEqual([])
    })
})

describe('forEachInRow', () => {
    test('visits the cells of the row from left to right', () => {
        expect(collect(callback => forEachInRow(grid, 1, callback))).toEqual([
            [4, 1, 0], [5, 1, 1], [6, 1, 2]
        ])
    })

    test('works for the first and the last row', () => {
        expect(collect(callback => forEachInRow(grid, 0, callback)).map(v => v[0])).toEqual([1, 2, 3])
        expect(collect(callback => forEachInRow(grid, 2, callback)).map(v => v[0])).toEqual([7, 8, 9])
    })

    test('gives the grid as the fourth argument', () => {
        const callback = vi.fn()
        forEachInRow(grid, 0, callback)

        callback.mock.calls.forEach(call => expect(call[3]).toBe(grid))
    })

    test('works on a grid of one cell', () => {
        expect(collect(callback => forEachInRow([[7]], 0, callback))).toEqual([[7, 0, 0]])
    })

    test.each([-1, 3, 99])('throws for the row %i, before calling the callback', (row) => {
        const callback = vi.fn()

        expect(() => forEachInRow(grid, row, callback)).toThrow(/row/)
        expect(callback).not.toHaveBeenCalled()
    })
})

describe('forEachInColumn', () => {
    test('visits the cells of the column from top to bottom', () => {
        expect(collect(callback => forEachInColumn(grid, 1, callback))).toEqual([
            [2, 0, 1], [5, 1, 1], [8, 2, 1]
        ])
    })

    test('works for the first and the last column', () => {
        expect(collect(callback => forEachInColumn(grid, 0, callback)).map(v => v[0])).toEqual([1, 4, 7])
        expect(collect(callback => forEachInColumn(grid, 2, callback)).map(v => v[0])).toEqual([3, 6, 9])
    })

    test('gives the grid as the fourth argument', () => {
        const callback = vi.fn()
        forEachInColumn(grid, 0, callback)

        callback.mock.calls.forEach(call => expect(call[3]).toBe(grid))
    })

    test('works on a grid of one cell', () => {
        expect(collect(callback => forEachInColumn([[7]], 0, callback))).toEqual([[7, 0, 0]])
    })

    test.each([-1, 3, 99])('throws for the column %i, before calling the callback', (col) => {
        const callback = vi.fn()

        expect(() => forEachInColumn(grid, col, callback)).toThrow(/col/)
        expect(callback).not.toHaveBeenCalled()
    })
})

describe('forEachInOrthogonal', () => {
    test('visits the column then the row, without the cell itself', () => {
        expect(collect(callback => forEachInOrthogonal(grid, 1, 1, callback))).toEqual([
            [2, 0, 1], [8, 2, 1],
            [4, 1, 0], [6, 1, 2]
        ])
    })

    test('visits exactly 2 * (n - 1) cells, each one once', () => {
        const visited = collect(callback => forEachInOrthogonal(grid, 0, 2, callback))
        const keys = visited.map(([, row, col]) => `${row},${col}`)

        expect(visited).toHaveLength(4)
        expect(new Set(keys).size).toBe(4)
    })

    test('never visits a cell that is neither in the row nor in the column', () => {
        for (let row = 0; row < 3; row++) {
            for (let col = 0; col < 3; col++) {
                collect(callback => forEachInOrthogonal(grid, row, col, callback)).forEach(([, r, c]) => {
                    expect(r === row || c === col).toBe(true)
                })
            }
        }
    })

    test('the value matches the coordinates given to the callback', () => {
        collect(callback => forEachInOrthogonal(grid, 2, 0, callback)).forEach(([value, row, col]) => {
            expect(value).toBe(grid[row][col])
        })
    })

    test('without includeSelf the cell itself is never visited', () => {
        for (let row = 0; row < 3; row++) {
            for (let col = 0; col < 3; col++) {
                const visited = collect(callback => forEachInOrthogonal(grid, row, col, callback))

                expect(visited.some(([, r, c]) => r === row && c === col)).toBe(false)
            }
        }
    })

    test('includeSelf: the cell itself is visited once, first', () => {
        const visited = collect(callback => forEachInOrthogonal(grid, 1, 1, callback, true))

        expect(visited).toHaveLength(5)
        expect(visited[0]).toEqual([5, 1, 1])
        expect(visited.filter(([, r, c]) => r === 1 && c === 1)).toHaveLength(1)
    })

    test('gives the same cells as getOrthogonals', () => {
        for (let row = 0; row < 3; row++) {
            for (let col = 0; col < 3; col++) {
                for (const includeSelf of [false, true]) {
                    const values = collect(callback => forEachInOrthogonal(grid, row, col, callback, includeSelf)).map(v => v[0])

                    expect(values).toEqual(getOrthogonals(grid, row, col, includeSelf))
                }
            }
        }
    })

    test('works on a grid of one cell', () => {
        expect(collect(callback => forEachInOrthogonal([[7]], 0, 0, callback))).toEqual([])
        expect(collect(callback => forEachInOrthogonal([[7]], 0, 0, callback, true))).toEqual([[7, 0, 0]])
    })

    test('gives the grid as the fourth argument', () => {
        const callback = vi.fn()
        forEachInOrthogonal(grid, 1, 1, callback)

        callback.mock.calls.forEach(call => expect(call[3]).toBe(grid))
    })

    test('throws for a row outside the grid', () => {
        expect(() => forEachInOrthogonal(grid, 3, 0, () => undefined)).toThrow()
        expect(() => forEachInOrthogonal(grid, -1, 0, () => undefined)).toThrow()
    })
})

describe('filter2D', () => {
    test('returns the value and the coordinates of the matching cells, row by row', () => {
        expect(filter2D(grid, value => value % 2 === 0)).toEqual([
            {value: 2, row: 0, col: 1},
            {value: 4, row: 1, col: 0},
            {value: 6, row: 1, col: 2},
            {value: 8, row: 2, col: 1}
        ])
    })

    test('returns every cell when the callback is always true', () => {
        expect(filter2D(grid, () => true)).toHaveLength(9)
    })

    test('returns nothing when the callback is always false', () => {
        expect(filter2D(grid, () => false)).toEqual([])
    })

    test('returns nothing for an empty grid', () => {
        expect(filter2D([], () => true)).toEqual([])
        expect(filter2D([[], []], () => true)).toEqual([])
    })

    test('the callback receives the value, the coordinates and the grid', () => {
        const callback = vi.fn(() => false)
        filter2D(grid, callback)

        expect(callback).toHaveBeenCalledTimes(9)
        expect(callback).toHaveBeenNthCalledWith(1, 1, 0, 0, grid)
        expect(callback).toHaveBeenNthCalledWith(9, 9, 2, 2, grid)
    })

    test('does not modify the grid, and the result is a new array', () => {
        const copy = grid.map(row => [...row])

        filter2D(grid, () => true)

        expect(grid).toEqual(copy)
    })

    test('keeps null and 0 values when the callback accepts them', () => {
        const mixed = [[0, null], [3, null]]

        expect(filter2D(mixed, value => value === null)).toEqual([
            {value: null, row: 0, col: 1},
            {value: null, row: 1, col: 1}
        ])
        expect(filter2D(mixed, value => value === 0)).toEqual([{value: 0, row: 0, col: 0}])
    })
})

describe('find2D', () => {
    test('gives the first cell that the callback accepts, by row then by column, with its place and its value', () => {
        expect(find2D(grid, value => value % 2 === 0)).toEqual({row: 0, col: 1, cell: 2})
        expect(find2D(grid, value => value > 6)).toEqual({row: 2, col: 0, cell: 7})
    })

    test('gives null when no cell is accepted', () => {
        expect(find2D(grid, () => false)).toBeNull()
        expect(find2D(grid, value => value > 9)).toBeNull()
    })

    test('gives null for an empty grid', () => {
        expect(find2D([], () => true)).toBeNull()
        expect(find2D([[], []], () => true)).toBeNull()
    })

    test('stops at the first cell that is accepted', () => {
        const callback = vi.fn((value: number) => value === 5)
        find2D(grid, callback)

        expect(callback).toHaveBeenCalledTimes(5)
    })

    test('the callback receives the value, the coordinates and the grid', () => {
        const callback = vi.fn(() => false)
        find2D(grid, callback)

        expect(callback).toHaveBeenCalledTimes(9)
        expect(callback).toHaveBeenNthCalledWith(1, 1, 0, 0, grid)
        expect(callback).toHaveBeenNthCalledWith(9, 9, 2, 2, grid)
    })

    test('finds a cell whose value is 0 or null', () => {
        expect(find2D([[1, 0], [2, 3]], value => value === 0)).toEqual({row: 0, col: 1, cell: 0})
        expect(find2D([[1, 2], [null, 3]], value => value === null)).toEqual({row: 1, col: 0, cell: null})
    })

    test('finds a cell on a grid that is not a square', () => {
        expect(find2D([[1, 2, 3, 4], [5, 6, 7, 8]], value => value === 7)).toEqual({row: 1, col: 2, cell: 7})
    })

    test('does not modify the grid', () => {
        const copy = grid.map(row => [...row])

        find2D(grid, () => true)

        expect(grid).toEqual(copy)
    })
})

describe('map2D', () => {
    test('returns a grid of the same shape, with the callback results', () => {
        expect(map2D(grid, value => value * 10)).toEqual([
            [10, 20, 30],
            [40, 50, 60],
            [70, 80, 90]
        ])
    })

    test('gives the coordinates and the grid to the callback', () => {
        expect(map2D(grid, (_, row, col, g) => `${row},${col},${g === grid}`)[1][2]).toBe('1,2,true')
    })

    test('does not modify the input, and returns new arrays', () => {
        const copy = grid.map(row => [...row])
        const result = map2D(grid, value => value)

        expect(grid).toEqual(copy)
        expect(result).not.toBe(grid)
        result.forEach((row, index) => expect(row).not.toBe(grid[index]))
    })

    test('returns an empty grid for an empty grid', () => {
        expect(map2D([], () => 1)).toEqual([])
        expect(map2D([[], []], () => 1)).toEqual([[], []])
    })
})

describe('createGrid', () => {
    test('creates a rows x cols grid, from the callback', () => {
        expect(createGrid({rows: 3, cols: 3}, (row, col) => row * 3 + col)).toEqual(grid.map(row => row.map(v => v - 1)))
    })

    test('creates a grid that is not a square: the rows come first, then the columns', () => {
        expect(createGrid({rows: 2, cols: 3}, (row, col) => `${row}${col}`)).toEqual([
            ['00', '01', '02'],
            ['10', '11', '12']
        ])
        expect(createGrid({rows: 3, cols: 1}, (row) => row)).toEqual([[0], [1], [2]])
    })

    test('calls the callback in row-major order, once per cell', () => {
        const calls: [number, number][] = []
        createGrid({rows: 2, cols: 2}, (row, col) => calls.push([row, col]))

        expect(calls).toEqual([[0, 0], [0, 1], [1, 0], [1, 1]])
    })

    test('calls the callback in row-major order on a grid that is not a square', () => {
        const calls: [number, number][] = []
        createGrid({rows: 2, cols: 3}, (row, col) => calls.push([row, col]))

        expect(calls).toEqual([[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2]])
    })

    test('0 rows gives an empty grid, 1 x 1 a single cell', () => {
        expect(createGrid({rows: 0, cols: 0}, () => 1)).toEqual([])
        expect(createGrid({rows: 0, cols: 3}, () => 1)).toEqual([])
        expect(createGrid({rows: 1, cols: 1}, () => 7)).toEqual([[7]])
    })

    test('0 columns gives rows that are empty', () => {
        expect(createGrid({rows: 2, cols: 0}, () => 1)).toEqual([[], []])
    })

    test('the rows are independent arrays, and so are the cells created by the callback', () => {
        const created = createGrid({rows: 3, cols: 3}, () => [] as number[])

        created[0][0].push(1)
        expect(created[0][1]).toEqual([])
        expect(created[1][0]).toEqual([])
        expect(created[0]).not.toBe(created[1])
    })
})

describe('isGridOfSize', () => {
    test('true for a grid of the rows and columns asked', () => {
        expect(isGridOfSize(grid, 3, 3)).toBe(true)
        expect(isGridOfSize([[1, 2, 3, 4], [5, 6, 7, 8]], 2, 4)).toBe(true)
    })

    test('the rows and the columns are not interchangeable', () => {
        expect(isGridOfSize([[1, 2, 3, 4], [5, 6, 7, 8]], 4, 2)).toBe(false)
    })

    test('false when the number of rows is wrong', () => {
        expect(isGridOfSize(grid, 2, 3)).toBe(false)
        expect(isGridOfSize(grid, 4, 3)).toBe(false)
    })

    test('false when the number of columns is wrong', () => {
        expect(isGridOfSize(grid, 3, 2)).toBe(false)
        expect(isGridOfSize(grid, 3, 4)).toBe(false)
    })

    test('false when a single row is shorter or longer than the others', () => {
        expect(isGridOfSize([[1, 2, 3], [4, 5], [7, 8, 9]], 3, 3)).toBe(false)
        expect(isGridOfSize([[1, 2, 3], [4, 5, 6, 7], [7, 8, 9]], 3, 3)).toBe(false)
    })

    test('false when a row is not an array', () => {
        expect(isGridOfSize([[1, 2], 'ab'] as unknown as unknown[][], 2, 2)).toBe(false)
    })

    test('false for a value that is not an array', () => {
        expect(isGridOfSize(null as unknown as unknown[][], 0, 0)).toBe(false)
        expect(isGridOfSize('abc' as unknown as unknown[][], 3, 1)).toBe(false)
    })

    test('an empty grid has 0 rows, whatever the columns asked', () => {
        expect(isGridOfSize([], 0, 0)).toBe(true)
        expect(isGridOfSize([], 0, 5)).toBe(true)
        expect(isGridOfSize([], 1, 0)).toBe(false)
    })

    test('the content of the cells is not checked', () => {
        expect(isGridOfSize([[null, 'a'], [undefined, {}]], 2, 2)).toBe(true)
    })
})

describe('isGridSquare', () => {
    test('true for a square grid, whatever its size, when no size is asked', () => {
        expect(isGridSquare(grid)).toBe(true)
        expect(isGridSquare([[1]])).toBe(true)
    })

    test('false for a grid that is not a square', () => {
        expect(isGridSquare([[1, 2, 3], [4, 5, 6]])).toBe(false)
        expect(isGridSquare([[1, 2], [3, 4], [5, 6]])).toBe(false)
    })

    test('true when the grid is a square of the size asked', () => {
        expect(isGridSquare(grid, 3)).toBe(true)
    })

    test('false when the grid is a square of another size', () => {
        expect(isGridSquare(grid, 2)).toBe(false)
        expect(isGridSquare(grid, 4)).toBe(false)
    })

    test('false for a value that is not an array', () => {
        expect(isGridSquare(undefined as unknown as unknown[][])).toBe(false)
    })
})

describe('getNeighbours', () => {
    // Every cell holds its own position, so that the result tells where the cells come from.
    const positions = createGrid({rows: 6, cols: 6}, (row, col) => [row, col])

    test.each([
        ['right', 2, 1, [[2, 2], [2, 3]]],
        ['left', 2, 4, [[2, 3], [2, 2]]],
        ['bottom', 1, 3, [[2, 3], [3, 3]]],
        ['top', 4, 3, [[3, 3], [2, 3]]],
    ] as const)('%s gives the two next cells, the nearest first', (direction, row, col, expected) => {
        expect(getNeighbours(positions, row, col, direction)).toEqual(expected)
    })

    test.each([
        ['right', 0, 5],
        ['left', 0, 0],
        ['bottom', 5, 0],
        ['top', 0, 0],
    ] as const)('%s at the edge gives nothing', (direction, row, col) => {
        expect(getNeighbours(positions, row, col, direction)).toEqual([])
    })

    test.each([
        ['right', 0, 4, [[0, 5]]],
        ['left', 0, 1, [[0, 0]]],
        ['bottom', 4, 0, [[5, 0]]],
        ['top', 1, 0, [[0, 0]]],
    ] as const)('%s one cell from the edge gives only one cell', (direction, row, col, expected) => {
        expect(getNeighbours(positions, row, col, direction)).toEqual(expected)
    })

    test('works on a grid that is not a square', () => {
        const wide = [[1, 2, 3, 4], [5, 6, 7, 8]]

        expect(getNeighbours(wide, 0, 1, 'right')).toEqual([3, 4])
        expect(getNeighbours(wide, 0, 2, 'right')).toEqual([4])
        expect(getNeighbours(wide, 0, 3, 'bottom')).toEqual([8])
        expect(getNeighbours(wide, 1, 3, 'top')).toEqual([4])
    })

    test('does not change the grid', () => {
        const copy = JSON.stringify(positions)

        getNeighbours(positions, 3, 3, 'left')

        expect(JSON.stringify(positions)).toBe(copy)
    })
})
