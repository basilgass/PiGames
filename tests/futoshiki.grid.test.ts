import {describe, expect, test} from 'vitest'
import {Futoshiki} from "../src/games/futoshiki/futoshiki"
import {solveFutoshiki} from "../src/games/futoshiki/futoshiki.solver"

const text = (...lines: string[]) => lines.join('\n')
const givenGrid = (f: Futoshiki) => f.grid.map(row => row.map(cell => cell.given))

// 1 2 3
// 2 3 1
// 3 1 2
const sample = () => new Futoshiki().parse(text(
    '1<2 3',
    '^ ^ v',
    '2 3>1',
    '    ^',
    '3 1 2'
))

describe('Futoshiki - cell access', () => {
    test('getRow returns every row, left to right', () => {
        const f = sample()

        expect(f.getRow(0).map(c => c.given)).toEqual([1, 2, 3])
        expect(f.getRow(1).map(c => c.given)).toEqual([2, 3, 1])
        expect(f.getRow(2).map(c => c.given)).toEqual([3, 1, 2])
    })

    test('getColumn returns every column, top to bottom', () => {
        const f = sample()

        expect(f.getColumn(0).map(c => c.given)).toEqual([1, 2, 3])
        expect(f.getColumn(1).map(c => c.given)).toEqual([2, 3, 1])
        expect(f.getColumn(2).map(c => c.given)).toEqual([3, 1, 2])
    })

    test('getRow and getColumn work on the smallest grid, a 3x3', () => {
        const f = new Futoshiki().parse(text('1 _ _', '     ', '_ _ _', '     ', '_ _ _'))

        expect(f.getRow(0).map(c => c.given)).toEqual([1, null, null])
        expect(f.getColumn(0).map(c => c.given)).toEqual([1, null, null])
    })

    test('getRow and getColumn reject an index outside the grid', () => {
        const f = sample()

        expect(() => f.getRow(-1)).toThrow(/row must be an integer between 0 and 2/)
        expect(() => f.getRow(3)).toThrow(/row must be an integer between 0 and 2/)
        expect(() => f.getColumn(-1)).toThrow(/col must be an integer between 0 and 2/)
        expect(() => f.getColumn(3)).toThrow(/col must be an integer between 0 and 2/)
    })

    test('getRow and getColumn return copies, the grid cannot be altered through them', () => {
        const f = sample()

        f.getRow(0).pop()
        f.getColumn(0).pop()

        expect(f.getRow(0)).toHaveLength(3)
        expect(f.getColumn(0)).toHaveLength(3)
        expect(givenGrid(f)).toEqual([[1, 2, 3], [2, 3, 1], [3, 1, 2]])
    })
})

describe('Futoshiki - building a puzzle by hand', () => {
    test('emptyGrid creates a size x size grid with no given, no value and no sign', () => {
        const f = new Futoshiki().emptyGrid(4)

        expect(f.getSize()).toEqual({rows: 4, cols: 4})
        expect(f.grid).toHaveLength(4)
        f.grid.forEach((line, row) => {
            expect(line).toHaveLength(4)
            line.forEach((cell, col) => {
                expect(cell).toEqual({
                    row, col, given: null, userValue: null, userCandidates: 0, right: null, bottom: null,
                    contradiction: {value: false, right: false, left: false, bottom: false, top: false}
                })
            })
        })
    })

    test('emptyGrid rejects a size outside 3..9', () => {
        expect(() => new Futoshiki().emptyGrid(0)).toThrow(/size must be an integer between 3 and 9/)
        expect(() => new Futoshiki().emptyGrid(2)).toThrow(/size must be an integer between 3 and 9/)
        expect(() => new Futoshiki().emptyGrid(10)).toThrow(/size must be an integer between 3 and 9/)
        expect(() => new Futoshiki().emptyGrid(2.5)).toThrow(/size must be an integer/)
    })

    test('setGiven and clearGiven change a single cell', () => {
        const f = new Futoshiki().emptyGrid(3).setGiven(1, 2, 3)

        expect(givenGrid(f)).toEqual([[null, null, null], [null, null, 3], [null, null, null]])

        f.clearGiven(1, 2)
        expect(givenGrid(f)).toEqual([[null, null, null], [null, null, null], [null, null, null]])
    })

    test('setGiven does not touch the user values', () => {
        const f = new Futoshiki().emptyGrid(3).setGiven(1, 2, 3)

        expect(f.grid.flat().every(cell => cell.userValue === null)).toBe(true)
    })

    test('setGiven accepts null to remove a given, rejects 0, a value above the size and bad coordinates', () => {
        const f = new Futoshiki().emptyGrid(3)

        f.setGiven(0, 0, 2)
        f.setGiven(0, 0, null)
        expect(f.grid[0][0].given).toBeNull()

        expect(() => f.setGiven(0, 0, 0)).toThrow(RangeError)
        expect(() => f.setGiven(0, 0, -1)).toThrow(RangeError)
        expect(() => f.setGiven(0, 0, 4)).toThrow(RangeError)
        expect(() => f.setGiven(3, 0, 1)).toThrow(/row must be/)
        expect(() => f.setGiven(0, 3, 1)).toThrow(/col must be/)
    })

    test('clearGiven rejects bad coordinates', () => {
        const f = new Futoshiki().emptyGrid(3)

        expect(() => f.clearGiven(3, 0)).toThrow(/row must be/)
        expect(() => f.clearGiven(0, -1)).toThrow(/col must be/)
    })

    test('setSign stores the sign on the top or left cell', () => {
        const f = new Futoshiki().emptyGrid(3)
            .setSign(0, 0, '<', 'right')
            .setSign(1, 2, '>', 'bottom')

        expect(f.grid[0][0].right).toBe('<')
        expect(f.grid[1][2].bottom).toBe('>')
        expect(f.grid[0][1].right).toBeNull()
    })

    test('setSign with null removes a sign', () => {
        const f = new Futoshiki().emptyGrid(3)
            .setSign(0, 0, '<', 'right')
            .setSign(0, 0, null, 'right')

        expect(f.grid[0][0].right).toBeNull()
    })

    test('setSign rejects a sign that leaves the grid', () => {
        const f = new Futoshiki().emptyGrid(3)

        expect(() => f.setSign(0, 2, '<', 'right')).toThrow(/end of a row/)
        expect(() => f.setSign(2, 0, '<', 'bottom')).toThrow(/end of a column/)
    })

    test('setSign rejects an invalid sign or direction', () => {
        const f = new Futoshiki().emptyGrid(3)

        // @ts-expect-error - invalid sign on purpose
        expect(() => f.setSign(0, 0, '=', 'right')).toThrow(/Inequality sign/)
        // @ts-expect-error - invalid direction on purpose
        expect(() => f.setSign(0, 0, '<', 'left')).toThrow(/Direction must be/)
    })
})

describe('Futoshiki - generation', () => {
    test('a new game is empty: the constructor does not generate anything', () => {
        expect(new Futoshiki().getSize()).toEqual({rows: 0, cols: 0})
        expect(new Futoshiki().grid).toEqual([])
    })

    test.each([
        [{rows: 3, cols: 4}],
        [{rows: 5, cols: 3}]
    ])('generate and emptyGrid reject a grid that is not a square: %o', (size) => {
        const game = new Futoshiki().emptyGrid(4)

        expect(() => new Futoshiki().generate(size)).toThrow(/Futoshiki needs a square grid/)
        expect(() => game.emptyGrid(size)).toThrow(/Futoshiki needs a square grid/)
        expect(game.getSize()).toEqual({rows: 4, cols: 4})
    })

    test('a size given as an object is accepted when it is a square', () => {
        expect(new Futoshiki().emptyGrid({rows: 4, cols: 4}).getSize()).toEqual({rows: 4, cols: 4})
        expect(new Futoshiki().generate({rows: 3, cols: 3}, {maxGuesses: 2}).getSize()).toEqual({rows: 3, cols: 3})
    })

    test('generate rejects a size outside 3..9', () => {
        expect(() => new Futoshiki().generate(2)).toThrow(/size must be an integer between 3 and 9/)
        expect(() => new Futoshiki().generate(10)).toThrow(/size must be an integer between 3 and 9/)
        expect(() => new Futoshiki().generate(3.5)).toThrow(/size must be an integer/)
    })

    // The detailed checks of the generated puzzle are in futoshiki.generator.test.ts.
    test.each([3, 4, 5, 6, 7])('generates a grid of size %i holding a puzzle with a unique solution', (size) => {
        const f = new Futoshiki().generate(size)
        const puzzle = f.toPuzzle()

        expect(f.getSize()).toEqual({rows: size, cols: size})
        expect(f.grid).toHaveLength(size)
        expect(puzzle).toMatchObject({rows: size, cols: size})
        expect(solveFutoshiki(puzzle).unique).toBe(true)
    })

    test('generate replaces the previous grid', () => {
        const f = new Futoshiki().generate(5).generate(3)

        expect(f.getSize()).toEqual({rows: 3, cols: 3})
        expect(f.grid).toHaveLength(3)
        expect(f.grid[0]).toHaveLength(3)
    })
})

describe('Futoshiki - toPuzzle', () => {
    test('converts a parsed puzzle', () => {
        expect(sample().toPuzzle()).toEqual({
            rows: 3,
            cols: 3,
            givens: [
                [1, 2, 3],
                [2, 3, 1],
                [3, 1, 2]
            ],
            inequalities: {
                right: [
                    ['<', null, null],
                    [null, '>', null],
                    [null, null, null]
                ],
                bottom: [
                    ['<', '<', '>'],
                    [null, null, '<'],
                    [null, null, null]
                ]
            }
        })
    })

    test('keeps the empty cells as null', () => {
        const puzzle = new Futoshiki().parse(text('_<2 _', '     ', '_ _ _', '     ', '_ _ _')).toPuzzle()

        expect(puzzle.givens).toEqual([[null, 2, null], [null, null, null], [null, null, null]])
        expect(puzzle.inequalities.right).toEqual([['<', null, null], [null, null, null], [null, null, null]])
        expect(puzzle.inequalities.bottom).toEqual([[null, null, null], [null, null, null], [null, null, null]])
    })

    test('returns n x n arrays, with no sign leaving the grid', () => {
        const puzzle = new Futoshiki().generate(5).toPuzzle()

        expect(puzzle).toMatchObject({rows: 5, cols: 5})
        for (const grid of [puzzle.givens, puzzle.inequalities.right, puzzle.inequalities.bottom]) {
            expect(grid).toHaveLength(5)
            grid.forEach(line => expect(line).toHaveLength(5))
        }
        puzzle.inequalities.right.forEach(line => expect(line[4]).toBeNull())
        expect(puzzle.inequalities.bottom[4].every(sign => sign === null)).toBe(true)
    })

    test('uses the givens and never the user values', () => {
        const f = new Futoshiki().emptyGrid(3)
        f.grid.flat().forEach(cell => cell.userValue = 3)
        f.setGiven(0, 0, 2)

        // A value entered by the user must not appear in the puzzle, only the givens do.
        expect(f.toPuzzle().givens).toEqual([[2, null, null], [null, null, null], [null, null, null]])
    })

    test('has exactly the fields a solver needs', () => {
        const puzzle = sample().toPuzzle()

        expect(Object.keys(puzzle).sort()).toEqual(['cols', 'givens', 'inequalities', 'rows'])
        expect(Object.keys(puzzle.inequalities).sort()).toEqual(['bottom', 'right'])
    })

    test('returns copies, the grid cannot be altered through the puzzle', () => {
        const f = sample()
        const puzzle = f.toPuzzle()

        puzzle.givens[0][0] = 9
        puzzle.inequalities.right[0][0] = '>'
        puzzle.inequalities.bottom[0][0] = '>'

        expect(f.toPuzzle().givens[0][0]).toBe(1)
        expect(f.toPuzzle().inequalities.right[0][0]).toBe('<')
        expect(f.toPuzzle().inequalities.bottom[0][0]).toBe('<')
    })

    test('returns an empty puzzle when no grid exists yet', () => {
        expect(new Futoshiki().toPuzzle()).toEqual({rows: 0, cols: 0, givens: [], inequalities: {right: [], bottom: []}})
    })
})
