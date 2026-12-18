import {describe, expect, test, vi} from 'vitest'
import {Tectonic} from "../src/games/tectonic/tectonic"

/**
 * `parse` looks for the solution after it reads the text. The solver of Tectonic is not written yet, so it is replaced
 * by one that finds nothing: only the reading and the writing of the text are under test. Remove this when the solver
 * is done.
 */
vi.mock("../src/games/tectonic/tectonic.solver", () => ({
    solveTectonic: () => ({solution: null, unique: false, difficultyRating: null, deductions: []})
}))

/**
 * The text of a puzzle: one line for each row, one `value/region` group for each cell separated by `,`, and `_` for a
 * hidden value.
 */

const REGIONS = [
    [1, 1, 2, 2, 2],
    [1, 3, 3, 2, 4],
    [1, 3, 5, 4, 4],
    [6, 6, 5, 4, 7],
    [6, 6, 7, 7, 7],
]

const GIVENS: (number | null)[][] = [
    [3, null, null, null, 1],
    [null, 2, null, null, null],
    [null, null, 1, 4, null],
    [null, 1, null, null, null],
    [null, null, null, 2, null],
]

/** The text of a puzzle, written by hand (not with the game). */
function toText(givens: (number | null)[][], regions: number[][]): string {
    return givens.map((line, row) => line.map((value, col) => `${value ?? '_'}/${regions[row][col]}`).join(',')).join('\n')
}

const TEXT = toText(GIVENS, REGIONS)

describe('Tectonic.parse', () => {
    test('reads the displayed values and the regions', () => {
        const puzzle = new Tectonic().parse(TEXT).toPuzzle()

        expect(puzzle).toEqual({rows: 5, cols: 5, givens: GIVENS, regions: REGIONS})
    })

    test('reads a text whose lines end with \\r\\n', () => {
        const puzzle = new Tectonic().parse(TEXT.replace(/\n/g, '\r\n')).toPuzzle()

        expect(puzzle.regions).toEqual(REGIONS)
    })

    test('reads a grid that is not a square', () => {
        const regions = REGIONS.map(line => [...line, 8])
        const givens = GIVENS.map(line => [...line, null])

        const puzzle = new Tectonic().parse(toText(givens, regions)).toPuzzle()

        expect(puzzle.rows).toBe(5)
        expect(puzzle.cols).toBe(6)
        expect(puzzle.regions).toEqual(regions)
    })

    test('puts the regions in the cells', () => {
        const t = new Tectonic().parse(TEXT)

        expect(t.grid[3][4].region).toBe(7)
        expect(t.grid[3][4].given).toBeNull()
        expect(t.grid[2][3].given).toBe(4)
    })

    test('tells the listeners with a grid event', () => {
        const t = new Tectonic()
        const events: string[] = []
        t.onChange(event => events.push(event.type))

        t.parse(TEXT)

        expect(events).toEqual(['grid'])
    })
})

describe('Tectonic.parse - texts that are refused', () => {
    const lines = TEXT.split('\n')
    const replaceLine = (index: number, line: string) => lines.map((l, i) => i === index ? line : l).join('\n')

    test.each([
        ['an empty text', ''],
        ['too few lines', lines.slice(0, 4).join('\n')],
        ['too many lines', [...lines, ...lines, ...lines].join('\n')],
        ['a line with a group missing', replaceLine(2, lines[2].split(',').slice(0, 4).join(','))],
        ['a line with a group too many', replaceLine(2, lines[2] + ',_/4')],
        ['a first line that is too short', replaceLine(0, lines[0].split(',').slice(0, 4).join(','))],
        ['a value that is not a number', replaceLine(1, lines[1].replace('2/3', 'a/3'))],
        ['a value of 0', replaceLine(1, lines[1].replace('2/3', '0/3'))],
        ['a value above the size of its region', replaceLine(2, lines[2].replace('1/5', '3/5'))],
        ['a group without region', replaceLine(1, lines[1].replace('2/3', '2'))],
        ['a region that is not a number', replaceLine(1, lines[1].replace('2/3', '2/x'))],
        ['a region of 0', replaceLine(0, lines[0].replace('3/1', '3/0'))],
        ['a gap in the regions', TEXT.replace(/\/7/g, '/9')],
        ['a region in two pieces', replaceLine(0, lines[0].replace('_/2,_/2,1/2', '_/2,_/2,1/1'))],
    ])('%s is refused', (_name, text) => {
        expect(() => new Tectonic().parse(text)).toThrow()
    })

    test('a refused text leaves the game as it was', () => {
        const t = new Tectonic().parse(TEXT)
        const before = t.toPuzzle()

        expect(() => t.parse(replaceLine(2, lines[2] + ',_/4'))).toThrow()

        expect(t.toPuzzle()).toEqual(before)
    })

    test('a refused text tells nothing to the listeners', () => {
        const t = new Tectonic().parse(TEXT)
        const events: string[] = []
        t.onChange(event => events.push(event.type))

        expect(() => t.parse('not a puzzle')).toThrow()

        expect(events).toEqual([])
    })
})

describe('Tectonic.share', () => {
    test('writes one line for each row and one value/region group for each cell', () => {
        expect(new Tectonic().parse(TEXT).share()).toBe(TEXT)
    })

    test('writes _ for a hidden value', () => {
        const text = new Tectonic().fromPuzzle({rows: 5, cols: 5, givens: GIVENS.map(l => l.map(() => null)), regions: REGIONS}).share()

        expect(text.split('\n')[0]).toBe('_/1,_/1,_/2,_/2,_/2')
    })

    test('does not write the values of the player', () => {
        const t = new Tectonic().parse(TEXT)
        t.setUserValue(0, 1, 2)

        expect(t.share()).toBe(TEXT)
    })

    test('writes the same text for a puzzle that was loaded as data', () => {
        const t = new Tectonic().fromPuzzle({rows: 5, cols: 5, givens: GIVENS, regions: REGIONS})

        expect(t.share()).toBe(TEXT)
    })

    test('parse gives back the puzzle that share wrote', () => {
        const source = new Tectonic().fromPuzzle({rows: 5, cols: 5, givens: GIVENS, regions: REGIONS})

        const copy = new Tectonic().parse(source.share())

        expect(copy.toPuzzle()).toEqual(source.toPuzzle())
    })

    test('a grid that is not a square makes the round trip', () => {
        const regions = REGIONS.map(line => [...line, 8])
        const givens = GIVENS.map(line => [...line, null])
        const source = new Tectonic().fromPuzzle({rows: 5, cols: 6, givens, regions})

        expect(new Tectonic().parse(source.share()).toPuzzle()).toEqual(source.toPuzzle())
    })
})

describe('Tectonic.parse - where the error is', () => {
    const lines = TEXT.split('\n')
    // The line 3 is `_/1,_/3,1/5,4/4,_/4`: the group `4/4` is at the column 4.
    const replaceGroup = (group: string) => lines.map((l, i) => i === 2 ? l.replace('4/4', group) : l).join('\n')

    /** The error that `parse` throws for a text. */
    function thrown(text: string): Error {
        try {
            new Tectonic().parse(text)
        } catch (e) {
            return e as Error
        }
        throw new Error('parse did not throw')
    }

    test('a wrong value tells the line and the column, starting at 1', () => {
        expect(thrown(replaceGroup('x/4')).message).toMatch(/Line 3, column 4/)
    })

    test('a value of 0 tells the line and the column', () => {
        expect(thrown(replaceGroup('0/4')).message).toMatch(/Line 3, column 4/)
    })

    test('a wrong region tells the line and the column', () => {
        expect(thrown(replaceGroup('4/x')).message).toMatch(/Line 3, column 4/)
    })

    test('a group without region tells the line and the column', () => {
        expect(thrown(replaceGroup('4')).message).toMatch(/Line 3, column 4/)
        expect(thrown(replaceGroup('4/')).message).toMatch(/Line 3, column 4/)
    })

    test('the first cell is the line 1, column 1', () => {
        expect(thrown(TEXT.replace('3/1', 'x/1')).message).toMatch(/Line 1, column 1/)
    })

    test('the last cell is the last line, last column', () => {
        expect(thrown(TEXT.replace(/_\/7$/, 'x/7')).message).toMatch(/Line 5, column 5/)
    })

    test('the original error is kept as the cause', () => {
        const error = thrown(replaceGroup('x/4'))

        expect(error.cause).toBeInstanceOf(Error)
        expect((error.cause as Error).message).toMatch(/Invalid value/)
    })

    test('the message gives the reason', () => {
        expect(thrown(replaceGroup('4')).message).toMatch(/region/i)
    })

    test('a line with a group too many tells the line', () => {
        const text = lines.map((l, i) => i === 3 ? l + ',_/7' : l).join('\n')

        expect(thrown(text).message).toMatch(/Line 4/)
    })

    test('a final end of line is refused, and the message tells the line', () => {
        expect(thrown(TEXT + '\n').message).toMatch(/Line 6/)
    })
})

describe('Tectonic.parse - sizes that the game does not accept', () => {
    const group = (n: number) => Array.from({length: n}, () => '_/1').join(',')
    const grid = (rows: number, cols: number) => Array.from({length: rows}, () => group(cols)).join('\n')

    test.each([
        ['too few lines', grid(4, 5)],
        ['too many lines', grid(13, 5)],
        ['too few columns', grid(5, 4)],
        ['too many columns', grid(5, 13)],
    ])('%s: refused with a RangeError, and the game is not changed', (_name, text) => {
        const t = new Tectonic().parse(TEXT)
        const before = t.toPuzzle()

        expect(() => t.parse(text)).toThrow(RangeError)

        expect(t.toPuzzle()).toEqual(before)
    })

    test.each([
        ['the smallest grid', grid(5, 5)],
        ['the biggest grid', grid(12, 12)],
        ['a rectangle', grid(5, 12)],
    ])('%s is accepted', (_name, text) => {
        expect(() => new Tectonic().parse(text)).not.toThrow()
    })
})
