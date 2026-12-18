import {describe, expect, test} from 'vitest'
import {Futoshiki} from "../src/games/futoshiki/futoshiki"

// Texts are built from arrays of lines: trailing spaces are not preserved by every editor.
const text = (...lines: string[]) => lines.join('\n')

// A 3x3 text (the smallest grid): the first lines are given, the others are empty.
const grid3 = (line0: string, line1 = '     ', line2 = '_ _ _') => text(line0, line1, line2, '     ', '_ _ _')

const givenGrid = (f: Futoshiki) => f.grid.map(row => row.map(cell => cell.given))
const rights = (f: Futoshiki) => f.grid.map(row => row.map(cell => cell.right))
const bottoms = (f: Futoshiki) => f.grid.map(row => row.map(cell => cell.bottom))

/**
 * Check a parsed puzzle against its known solution:
 * every given must match, every displayed sign must be true.
 * Returns the number of givens and of displayed signs.
 */
function checkAgainst(f: Futoshiki, solution: number[][]) {
    let givens = 0
    let signs = 0

    f.grid.forEach((row, r) => row.forEach((cell, c) => {
        if (cell.given !== null) {
            givens++
            expect(cell.given, `given at (${r},${c})`).toBe(solution[r][c])
        }
        if (cell.right !== null) {
            signs++
            const holds = cell.right === '<' ? solution[r][c] < solution[r][c + 1] : solution[r][c] > solution[r][c + 1]
            expect(holds, `sign '${cell.right}' right of (${r},${c})`).toBe(true)
        }
        if (cell.bottom !== null) {
            signs++
            const holds = cell.bottom === '<' ? solution[r][c] < solution[r + 1][c] : solution[r][c] > solution[r + 1][c]
            expect(holds, `sign '${cell.bottom}' below (${r},${c})`).toBe(true)
        }
    }))

    return {givens, signs}
}

describe('Futoshiki.parse - valid puzzles', () => {
    test('parses a simple 3x3', () => {
        const f = new Futoshiki().parse(text(
            '_<2 _',
            '^ ^ v',
            '_ 3>_',
            '    ^',
            '3 1 _'
        ))

        expect(f.getSize()).toEqual({rows: 3, cols: 3})
        expect(givenGrid(f)).toEqual([
            [null, 2, null],
            [null, 3, null],
            [3, 1, null]
        ])
        expect(rights(f)).toEqual([
            ['<', null, null],
            [null, '>', null],
            [null, null, null]
        ])
        expect(bottoms(f)).toEqual([
            ['<', '<', '>'],
            [null, null, '<'],
            [null, null, null]
        ])

        expect(checkAgainst(f, [
            [1, 2, 3],
            [2, 3, 1],
            [3, 1, 2]
        ])).toEqual({givens: 4, signs: 6})
    })

    test('"^" means upper < lower and "v" means upper > lower', () => {
        const f = new Futoshiki().parse(grid3('_ _ _', '^ v  '))

        expect(f.grid[0][0].bottom).toBe('<')
        expect(f.grid[0][1].bottom).toBe('>')
    })

    test('parses a 5x5 with an empty separator line', () => {
        const f = new Futoshiki().parse(text(
            '_ _ _<_ _',
            '        ^',
            '3 _ 4 2 _',
            '',
            '1 _ _ _ 4',
            '      v',
            '_>_ 1 _ _',
            '  v',
            '_ _ _ _ _'
        ))

        expect(f.getSize()).toEqual({rows: 5, cols: 5})
        expect(givenGrid(f)).toEqual([
            [null, null, null, null, null],
            [3, null, 4, 2, null],
            [1, null, null, null, 4],
            [null, null, 1, null, null],
            [null, null, null, null, null]
        ])
        expect(f.grid[0][2].right).toBe('<')
        expect(f.grid[0][4].bottom).toBe('<')
        expect(f.grid[2][3].bottom).toBe('>')
        expect(f.grid[3][0].right).toBe('>')
        expect(f.grid[3][1].bottom).toBe('>')
    })

    test('parses a 6x6 consistent with its known solution', () => {
        const f = new Futoshiki().parse(text(
            '_ _ _ _ 6 _',
            'v',
            '4 2 _ _ 1 _',
            '  v   v   v',
            '_ _ _ _ _ 5',
            '^',
            '_ _ _ _ _ _',
            '      v',
            '_ _ _<_ _<_',
            '          ^',
            '_ _ _ _ _ _'
        ))

        expect(f.getSize()).toEqual({rows: 6, cols: 6})
        expect(checkAgainst(f, [
            [5, 3, 4, 1, 6, 2],
            [4, 2, 3, 5, 1, 6],
            [2, 1, 6, 3, 4, 5],
            [3, 4, 2, 6, 5, 1],
            [6, 5, 1, 4, 2, 3],
            [1, 6, 5, 2, 3, 4]
        ])).toEqual({givens: 5, signs: 9})
    })

    test('parses a 9x9', () => {
        const f = new Futoshiki().parse(text(
            '8 _<_>_ _ _ _ _>_',
            '            ^',
            '_ _ _ _ 8 _ _ 4 9',
            '            ^',
            '_<_ _ _ _ _ _ _ _',
            '      v',
            '_ _ 7 _ _ 2>_ _ _',
            '^     v',
            '_ _ 1 _ _ 9 _<_ _',
            '  ^     v       ^',
            '1 5 _>_ _ _<_ _ _',
            '          v ^',
            '_ _<_ _<_>_ _ _>3',
            'v       v',
            '_ _<_ 8 _ _>_ _ 2',
            '    ^     v     ^',
            '_ _ _ _>3 _ _ _ _'
        ))

        expect(f.getSize()).toEqual({rows: 9, cols: 9})
        expect(givenGrid(f)[0][0]).toBe(8)
        expect(givenGrid(f)[1]).toEqual([null, null, null, null, 8, null, null, 4, 9])
        expect(givenGrid(f)[8][4]).toBe(3)
        expect(f.grid[0][1].right).toBe('<')
        expect(f.grid[0][2].right).toBe('>')
        expect(f.grid[0][7].right).toBe('>')
        expect(f.grid[0][6].bottom).toBe('<')
        expect(f.grid[8][3].right).toBe('>')
    })

    test('parses the smallest grid, a 3x3 with no clue', () => {
        const f = new Futoshiki().parse(grid3('_ _ _'))

        expect(f.getSize()).toEqual({rows: 3, cols: 3})
        expect(givenGrid(f)).toEqual([[null, null, null], [null, null, null], [null, null, null]])
    })

    test('stores the digits as givens and enters no user value', () => {
        const f = new Futoshiki().parse(grid3('1<2 _'))

        expect(givenGrid(f)).toEqual([[1, 2, null], [null, null, null], [null, null, null]])
        expect(f.grid.flat().every(cell => cell.userValue === null)).toBe(true)
    })
})

describe('Futoshiki.parse - input format', () => {
    const lines = ['1<2 _', '^    ', '_ _ _', '     ', '_ _ _']

    test('accepts CRLF line endings', () => {
        const f = new Futoshiki().parse(lines.join('\r\n'))

        expect(givenGrid(f)).toEqual([[1, 2, null], [null, null, null], [null, null, null]])
        expect(f.grid[0][0].bottom).toBe('<')
    })

    test('accepts lines whose trailing spaces were removed', () => {
        const f = new Futoshiki().parse(text('1<2 _', '^', '_ _ _', '', '_ _ _'))

        expect(givenGrid(f)).toEqual([[1, 2, null], [null, null, null], [null, null, null]])
        expect(f.grid[0][0].bottom).toBe('<')
    })

    test('returns the instance, to chain calls', () => {
        const f = new Futoshiki()

        expect(f.parse(grid3('_ _ _'))).toBe(f)
    })

    test('replaces the previous content when parsed again', () => {
        const f = new Futoshiki().parse(grid3('1<2 _'))
        f.parse(grid3('_ _ _'))

        expect(givenGrid(f)).toEqual([[null, null, null], [null, null, null], [null, null, null]])
        expect(rights(f)).toEqual([[null, null, null], [null, null, null], [null, null, null]])
    })
})

describe('Futoshiki.parse - invalid input', () => {
    test('rejects an even number of lines', () => {
        expect(() => new Futoshiki().parse(text('1<2', '   '))).toThrow(/odd number of lines/)
    })

    test('rejects a line longer than the grid', () => {
        expect(() => new Futoshiki().parse(grid3('1<2 _ '))).toThrow(/at most 5/)
    })

    test('rejects a given above the grid size', () => {
        expect(() => new Futoshiki().parse(grid3('1<5 _'))).toThrow(/given must be an integer between 1 and 3/)
    })

    // An empty cell is "_" or a space: 0 is not a value of the game.
    test('rejects 0 in a cell', () => {
        expect(() => new Futoshiki().parse(grid3('0<2 _'))).toThrow(/given must be an integer between 1 and 3/)
    })

    test('rejects a character that is not a digit in a cell', () => {
        expect(() => new Futoshiki().parse(grid3('x<2 _'))).toThrow(/given must be an integer between 1 and 3/)
    })

    // A space in a cell is an empty cell, like "_".
    test('reads a space in a cell as an empty cell', () => {
        expect(new Futoshiki().parse(grid3('  2 _')).toPuzzle().givens).toEqual([[null, 2, null], [null, null, null], [null, null, null]])
    })

    test('rejects "^" or "v" on a horizontal line', () => {
        expect(() => new Futoshiki().parse(grid3('1^2 _'))).toThrow(/Inequality sign/)
        expect(() => new Futoshiki().parse(grid3('1v2 _'))).toThrow(/Inequality sign/)
    })

    test('rejects "<" or ">" on a vertical line', () => {
        expect(() => new Futoshiki().parse(grid3('1 2 _', '<    '))).toThrow(/Inequality sign/)
        expect(() => new Futoshiki().parse(grid3('1 2 _', '>    '))).toThrow(/Inequality sign/)
    })

    test('rejects a character at an intersection', () => {
        expect(() => new Futoshiki().parse(grid3('1 2 _', ' x   '))).toThrow(/No sign at intersection/)
    })

    test('rejects a grid bigger than 9x9', () => {
        const dim = 2 * 10 - 1
        const row = Array.from({length: dim}, (_, i) => i % 2 === 0 ? '_' : ' ').join('')
        const blank = ' '.repeat(dim)
        const rows = Array.from({length: dim}, (_, i) => i % 2 === 0 ? row : blank)

        expect(() => new Futoshiki().parse(rows.join('\n'))).toThrow(/size must be an integer between 3 and 9/)
    })

    test('rejects a grid smaller than 3x3', () => {
        expect(() => new Futoshiki().parse('1')).toThrow(/size must be an integer between 3 and 9/)
        expect(() => new Futoshiki().parse(text('1<2', '   ', '_ _'))).toThrow(/size must be an integer between 3 and 9/)
    })
})

describe('Futoshiki.parse - error position', () => {
    // Positions are given as the user reads the text: line and column, both starting at 1.
    const errorOf = (input: string): Error => {
        try {
            new Futoshiki().parse(input)
        } catch (e) {
            return e as Error
        }
        throw new Error('parse() did not throw')
    }

    test('points at an invalid character in a cell', () => {
        expect(errorOf(grid3('1 2 _', '     ', 'x _ _')).message).toMatch(/Line 3, column 1\b/)
    })

    test('points at a value out of range', () => {
        expect(errorOf(grid3('1 5 _')).message).toMatch(/Line 1, column 3\b/)
    })

    test('points at a wrong sign on a horizontal line', () => {
        expect(errorOf(grid3('1^2 _')).message).toMatch(/Line 1, column 2\b/)
    })

    test('points at a wrong sign on a vertical line', () => {
        expect(errorOf(grid3('1 2 _', '<    ')).message).toMatch(/Line 2, column 1\b/)
    })

    test('points at a character at an intersection', () => {
        expect(errorOf(grid3('1 2 _', ' x   ')).message).toMatch(/Line 2, column 2\b/)
    })

    test('points at the text position, not at the cell index, in a larger grid', () => {
        // The cell (3,2) is written on line 7, column 5.
        const input = text(
            '_ _ _ _ _',
            '         ',
            '_ _ _ _ _',
            '         ',
            '_ _ _ _ _',
            '         ',
            '_ _ x _ _',
            '         ',
            '_ _ _ _ _'
        )

        expect(errorOf(input).message).toMatch(/Line 7, column 5\b/)
    })

    test('counts lines the same way with CRLF line endings', () => {
        expect(errorOf(grid3('1 2 _', '     ', 'x _ _').replace(/\n/g, '\r\n')).message).toMatch(/Line 3, column 1\b/)
    })

    test('points at a line that is too long', () => {
        expect(errorOf(grid3('1<2 _', '     ', '_ _ _ x')).message).toMatch(/Line 3\b/)
    })

    test('gives the reason without the error class name', () => {
        const message = errorOf(grid3('1 5 _')).message

        expect(message).toContain('given must be an integer between 1 and 3')
        expect(message).not.toContain('RangeError')
    })

    test('keeps the original error as the cause', () => {
        expect(errorOf(grid3('1 5 _')).cause).toBeInstanceOf(RangeError)
        expect((errorOf(grid3('1 2 _', ' x   ')).cause as Error).message).toBe('No sign at intersection')
    })
})

describe('Futoshiki.parse - atomicity', () => {
    const valid = grid3('1<2 _', '^    ')
    const invalidTexts: Record<string, string> = {
        'an even number of lines': text('1<2', '   '),
        'a line too long': grid3('1<2 _ '),
        'a given above the size': grid3('1<5 _'),
        'a character in a cell': grid3('x<2 _'),
        'a wrong horizontal sign': grid3('1^2 _'),
        'a wrong vertical sign': grid3('1 2 _', '<    '),
        'a character at an intersection': grid3('1 2 _', ' x   '),
        'an error in the last line': grid3('_ _ _', '     ', 'x _ _'),
        'a size below the minimum': '1',
    }

    const snapshotOf = (f: Futoshiki) => JSON.stringify(f.toPuzzle())

    for (const [name, invalid] of Object.entries(invalidTexts)) {
        test(`keeps the game unchanged on ${name}`, () => {
            const f = new Futoshiki().parse(valid)
            f.setUserValue(1, 1, 3)
            const before = snapshotOf(f)
            const userValues = JSON.stringify(f.grid.map(row => row.map(cell => cell.userValue)))
            const solution = JSON.stringify(f.getSolution())

            expect(() => f.parse(invalid)).toThrow()

            expect(snapshotOf(f)).toBe(before)
            expect(JSON.stringify(f.grid.map(row => row.map(cell => cell.userValue)))).toBe(userValues)
            expect(JSON.stringify(f.getSolution())).toBe(solution)
        })

        test(`emits no event on ${name}`, () => {
            const f = new Futoshiki().parse(valid)
            const events: unknown[] = []
            f.onChange(event => events.push(event))

            expect(() => f.parse(invalid)).toThrow()

            expect(events).toEqual([])
        })
    }

    test('keeps the history on an invalid text', () => {
        const f = new Futoshiki().parse(valid)
        f.setUserValue(1, 1, 3)

        expect(() => f.parse(grid3('x<2 _'))).toThrow()

        expect(f.canUndo()).toBe(true)
        f.undo()
        expect(f.grid[1][1].userValue).toBeNull()
    })

    test('does not change a game that was never filled', () => {
        const f = new Futoshiki()
        const before = snapshotOf(f)

        expect(() => f.parse(grid3('x<2 _'))).toThrow()

        expect(snapshotOf(f)).toBe(before)
    })

    test('emits a single grid event on a valid text', () => {
        const f = new Futoshiki()
        const events: unknown[] = []
        f.onChange(event => events.push(event))

        f.parse(valid)

        expect(events).toEqual([{type: 'grid', size: {rows: 3, cols: 3}}])
    })

    test('empties the history on a valid text', () => {
        const f = new Futoshiki().parse(valid)
        f.setUserValue(1, 1, 3)

        f.parse(grid3('_ _ _'))

        expect(f.canUndo()).toBe(false)
        expect(f.canRedo()).toBe(false)
    })
})
