import {describe, expect, test, vi} from 'vitest'
import {Takuzu} from "../src/games/takuzu/takuzu"
import type {TakuzuPuzzle, TakuzuSnapshot} from "../src/games/takuzu/takuzu.types"

// Texts are built from arrays of lines: trailing spaces are not preserved by every editor.
const text = (...lines: string[]) => lines.join('\n')

/** The sizes the game accepts (see `#minSize` and `#maxSize` in Takuzu.ts): change them here if they change. */
const MIN_SIZE = 4
const MAX_SIZE = 20
/** The size of the grids used below (the smallest sizes are kept for the tutorials, see MIN_SIZE). */
const N = 8

type Values = (number | null)[][]

/** A text of N lines: the first lines are given, the other ones are empty. */
const lines = (...first: string[]) =>
    text(...first, ...Array.from({length: N - first.length}, () => '_'.repeat(N)))
/** An empty text of `size` lines. */
const emptyText = (size: number) => text(...Array.from({length: size}, () => '_'.repeat(size)))
/** The values of a text, read here so that the tests do not depend on `parse`. */
const valuesOf = (t: string): Values => t.split('\n').map(line => line.split('').map(c => c === '_' ? null : Number(c)))
const blankValues = (size = N): Values => Array.from({length: size}, () => new Array<number | null>(size).fill(null))
/** A grid of empty notes (the mask 0). */
const blankMasks = (size = N): number[][] => Array.from({length: size}, () => new Array<number>(size).fill(0))
/** A copy of the values with some cells changed: [row, col, value]. */
const withValues = (values: Values, ...changes: [number, number, number | null][]): Values => {
    const copy = values.map(row => [...row])
    for (const [row, col, value] of changes) copy[row][col] = value
    return copy
}

/** A puzzle with a few givens: two 1 on the first row, a 1 on the second, a 0 and a 1 on the third. */
const PUZZLE = lines(
    '__11____',
    '_1______',
    '0_1_____'
)
const GIVENS = valuesOf(PUZZLE)

const givenGrid = (t: Takuzu) => t.grid.map(row => row.map(cell => cell.given))
const userGrid = (t: Takuzu) => t.grid.map(row => row.map(cell => cell.userValue))

// ---------------------------------------------------------------------------
// Creation
// ---------------------------------------------------------------------------

describe('Takuzu.emptyGrid', () => {
    test('a new game has no grid', () => {
        const t = new Takuzu()

        expect(t.getSize()).toEqual({rows: 0, cols: 0})
        expect(t.grid).toEqual([])
    })

    test.each([MIN_SIZE, 10, MAX_SIZE])('creates an empty grid of size %i', (size) => {
        const t = new Takuzu().emptyGrid(size)

        expect(t.getSize()).toEqual({rows: size, cols: size})
        expect(t.grid).toHaveLength(size)
        for (const row of t.grid) expect(row).toHaveLength(size)
    })

    test('every cell is empty: no given, no value of the player, no note', () => {
        const t = new Takuzu().emptyGrid(N)

        t.grid.forEach((row, r) => row.forEach((cell, c) => {
            expect(cell, `(${r},${c})`).toEqual({
                row: r, col: c,
                given: null,
                userValue: null,
                userCandidates: 0,
                contradiction: {value: false},
            })
        }))
    })

    test('returns the game', () => {
        const t = new Takuzu()

        expect(t.emptyGrid(N)).toBe(t)
    })

    // An odd size cannot be a takuzu: there must be as many 0 as 1 in a row.
    test.each([0, MIN_SIZE - 2, MIN_SIZE - 1, MAX_SIZE + 1, MAX_SIZE + 2, 9, 4.5, NaN])('refuses the size %s', (size) => {
        expect(() => new Takuzu().emptyGrid(size)).toThrow(RangeError)
    })

    test.each([
        [{rows: 4, cols: 6}],
        [{rows: 6, cols: 4}],
        [{rows: 4, cols: 20}]
    ])('refuses a grid that is not a square, even with even sides: %o', (size) => {
        expect(() => new Takuzu().emptyGrid(size)).toThrow(/Takuzu needs a square grid/)
        expect(() => new Takuzu().generate(size)).toThrow(/Takuzu needs a square grid/)
    })

    test('accepts a size given as an object when it is a square', () => {
        expect(new Takuzu().emptyGrid({rows: 6, cols: 6}).getSize()).toEqual({rows: 6, cols: 6})
    })

    test.each([
        [{rows: 5, cols: 5}],
        [{rows: 6, cols: 7}]
    ])('refuses an object with an odd side: %o', (size) => {
        expect(() => new Takuzu().emptyGrid(size)).toThrow(RangeError)
    })

    test('a refused size leaves the game as it was', () => {
        const t = new Takuzu().parse(PUZZLE)

        expect(() => t.emptyGrid(MAX_SIZE + 2)).toThrow()

        expect(t.getSize()).toEqual({rows: N, cols: N})
        expect(givenGrid(t)).toEqual(GIVENS)
    })

    test('tells the listeners with a grid event', () => {
        const listener = vi.fn()
        const t = new Takuzu()
        t.onChange(listener)

        t.emptyGrid(10)

        expect(listener).toHaveBeenCalledTimes(1)
        expect(listener).toHaveBeenCalledWith({type: 'grid', size: {rows: 10, cols: 10}})
    })
})

describe('Takuzu.parse', () => {
    test('reads the givens', () => {
        const t = new Takuzu().parse(PUZZLE)

        expect(t.getSize()).toEqual({rows: N, cols: N})
        expect(givenGrid(t)).toEqual(GIVENS)
    })

    test('a given 0 is a value, not an empty cell', () => {
        const t = new Takuzu().parse(lines('0_______', '________', '________', '________', '________', '________', '________', '_______1'))

        expect(t.grid[0][0].given).toBe(0)
        expect(t.grid[0][1].given).toBeNull()
        expect(t.grid[N - 1][N - 1].given).toBe(1)
    })

    test('the cells have no value of the player', () => {
        const t = new Takuzu().parse(PUZZLE)

        expect(userGrid(t).flat().every(v => v === null)).toBe(true)
    })

    test.each([
        ['0 and 1', '01010101'],
        ['o and x', 'oxoxoxox'],
        ['O and X', 'OXOXOXOX'],
    ])('accepts %s', (_name, line) => {
        const t = new Takuzu().parse(lines(line))

        expect(givenGrid(t)[0]).toEqual([0, 1, 0, 1, 0, 1, 0, 1])
    })

    test.each([
        ['_', '0_1_0_1_'],
        ['a space', '0 1 0 1 '],
    ])('%s is an empty cell', (_name, line) => {
        const t = new Takuzu().parse(lines(line))

        expect(givenGrid(t)[0]).toEqual([0, null, 1, null, 0, null, 1, null])
    })

    test('a short line is completed with empty cells', () => {
        const t = new Takuzu().parse(text('01', '1', '', '', '', '', '', ''))

        expect(givenGrid(t)).toEqual(withValues(blankValues(), [0, 0, 0], [0, 1, 1], [1, 0, 1]))
    })

    test('accepts Windows line endings', () => {
        const t = new Takuzu().parse(PUZZLE.replace(/\n/g, '\r\n'))

        expect(givenGrid(t)).toEqual(GIVENS)
    })

    test.each([MIN_SIZE, 6, 10, 12])('reads a grid of size %i', (size) => {
        const rows = emptyText(size).split('\n')
        rows[0] = '01' + rows[0].slice(2)
        const t = new Takuzu().parse(text(...rows))

        expect(t.getSize()).toEqual({rows: size, cols: size})
        expect(t.grid[0][0].given).toBe(0)
        expect(t.grid[0][1].given).toBe(1)
    })

    test('a nearly empty grid of size 12 is read quickly, and is not a puzzle with one solution', () => {
        const rows = emptyText(12).split('\n')
        rows[0] = '01' + rows[0].slice(2)

        const start = Date.now()
        const t = new Takuzu().parse(text(...rows))
        const elapsed = Date.now() - start

        expect(elapsed).toBeLessThan(1000)
        expect(t.hasUniqueSolution()).toBe(false)
    })

    test('returns the game, and replaces the previous one', () => {
        const t = new Takuzu().parse(emptyText(10))

        expect(t.parse(PUZZLE)).toBe(t)
        expect(t.getSize()).toEqual({rows: N, cols: N})
        expect(givenGrid(t)).toEqual(GIVENS)
    })

    test('tells the listeners with a grid event', () => {
        const listener = vi.fn()
        const t = new Takuzu()
        t.onChange(listener)

        t.parse(PUZZLE)

        expect(listener).toHaveBeenCalledTimes(1)
        expect(listener).toHaveBeenCalledWith({type: 'grid', size: {rows: N, cols: N}})
    })

    describe('refuses a wrong text, and keeps the game as it was', () => {
        const setFirstLine = (line: string) => lines(line)

        test.each([
            ['an odd number of lines', emptyText(N + 1)],
            ['a line that is too long', setFirstLine('_'.repeat(N + 1))],
            ['an unknown character', setFirstLine('_a______')],
            ['a 2 as a value', setFirstLine('_2______')],
            ['an empty text', ''],
            ['a grid that is too small', emptyText(MIN_SIZE - 2)],
            ['a grid that is too big', emptyText(MAX_SIZE + 2)],
        ])('%s', (_name, wrong) => {
            const t = new Takuzu().parse(PUZZLE)
            const listener = vi.fn()
            t.onChange(listener)

            expect(() => t.parse(wrong)).toThrow()

            expect(t.getSize()).toEqual({rows: N, cols: N})
            expect(givenGrid(t)).toEqual(GIVENS)
            expect(listener).not.toHaveBeenCalled()
        })
    })
})

describe('Takuzu.setGiven / setUserValue', () => {
    test('setGiven changes the displayed value', () => {
        const t = new Takuzu().emptyGrid(N)

        t.setGiven(0, 1, 1).setGiven(2, 3, 0)

        expect(t.grid[0][1].given).toBe(1)
        expect(t.grid[2][3].given).toBe(0)
    })

    test('setGiven with null empties the cell', () => {
        const t = new Takuzu().parse(PUZZLE)

        t.setGiven(0, 2, null)

        expect(t.grid[0][2].given).toBeNull()
    })

    test('setGiven refuses a wrong value or a wrong cell', () => {
        const t = new Takuzu().emptyGrid(N)

        expect(() => t.setGiven(0, 0, 2)).toThrow()
        expect(() => t.setGiven(N, 0, 1)).toThrow()
        expect(() => t.setGiven(0, -1, 1)).toThrow()
    })

    test('setUserValue writes the value of the player', () => {
        const t = new Takuzu().parse(PUZZLE)

        t.setUserValue(0, 0, 1).setUserValue(1, 0, 0)

        expect(t.grid[0][0].userValue).toBe(1)
        expect(t.grid[1][0].userValue).toBe(0)
        expect(t.grid[0][0].given).toBeNull()
    })

    test('setUserValue works on a grid made by emptyGrid', () => {
        const t = new Takuzu().emptyGrid(N)

        t.setUserValue(1, 1, 1)

        expect(t.grid[1][1].userValue).toBe(1)
    })

    test('setUserValue with null erases the value', () => {
        const t = new Takuzu().parse(PUZZLE).setUserValue(0, 0, 1)

        t.setUserValue(0, 0, null)

        expect(t.grid[0][0].userValue).toBeNull()
    })

    test('setUserValue refuses a given cell, a wrong value or a wrong cell', () => {
        const t = new Takuzu().parse(PUZZLE)

        expect(() => t.setUserValue(0, 2, 0)).toThrow()   // a given 1
        expect(() => t.setUserValue(2, 0, 1)).toThrow()   // a given 0 (a 0 is a value too)
        expect(() => t.setUserValue(0, 0, 2)).toThrow()
        expect(() => t.setUserValue(N, 0, 1)).toThrow()
    })

    test('setUserValue tells the listeners with a user event', () => {
        const listener = vi.fn()
        const t = new Takuzu().parse(PUZZLE)
        t.onChange(listener)

        t.setUserValue(0, 0, 1)

        expect(listener).toHaveBeenCalledTimes(1)
        expect(listener).toHaveBeenCalledWith({
            type: 'user',
            source: 'edit',
            changes: [{row: 0, col: 0, prevValue: null, nextValue: 1, kind: 'value'}],
        })
    })

    test('setUserValue with the same value tells nobody', () => {
        const listener = vi.fn()
        const t = new Takuzu().parse(PUZZLE).setUserValue(0, 0, 1)
        t.onChange(listener)

        t.setUserValue(0, 0, 1)

        expect(listener).not.toHaveBeenCalled()
    })

    test('onChange gives a function that removes the listener', () => {
        const listener = vi.fn()
        const t = new Takuzu().parse(PUZZLE)

        const stop = t.onChange(listener)
        stop()
        t.setUserValue(0, 0, 1)

        expect(listener).not.toHaveBeenCalled()
    })
})

describe('Takuzu.getCellValue', () => {
    test('is the given when there is one, otherwise the value of the player', () => {
        const t = new Takuzu().parse(PUZZLE).setUserValue(0, 0, 1)

        expect(t.getCellValue(t.grid[0][2])).toBe(1)      // a given 1
        expect(t.getCellValue(t.grid[2][0])).toBe(0)      // a given 0
        expect(t.getCellValue(t.grid[0][0])).toBe(1)      // the player
        expect(t.getCellValue(t.grid[0][1])).toBeNull()   // nothing
    })
})

// ---------------------------------------------------------------------------
// Puzzle: save and load the puzzle alone
// ---------------------------------------------------------------------------

describe('Takuzu.toPuzzle', () => {
    test('gives the size and the givens', () => {
        const puzzle = new Takuzu().parse(PUZZLE).toPuzzle()

        expect(puzzle).toEqual({rows: N, cols: N, givens: GIVENS})
    })

    test('an empty grid gives only empty cells', () => {
        const puzzle = new Takuzu().emptyGrid(N).toPuzzle()

        expect(puzzle).toEqual({rows: N, cols: N, givens: blankValues()})
    })

    test('without the option, the values of the player are not in it', () => {
        const puzzle = new Takuzu().parse(PUZZLE).setUserValue(0, 0, 1).toPuzzle()

        expect(puzzle.givens[0][0]).toBeNull()
    })

    test('with the option, the values of the player are in it', () => {
        const puzzle = new Takuzu().parse(PUZZLE).setUserValue(0, 0, 1).setUserValue(3, 3, 0).toPuzzle(true)

        expect(puzzle.givens).toEqual(withValues(GIVENS, [0, 0, 1], [3, 3, 0]))
    })

    test('a given 0 is kept with the option', () => {
        const puzzle = new Takuzu().parse(PUZZLE).toPuzzle(true)

        expect(puzzle.givens[2][0]).toBe(0)
    })

    test('is a copy: changing it does not change the game', () => {
        const t = new Takuzu().parse(PUZZLE)
        const puzzle = t.toPuzzle()

        puzzle.givens[0][0] = 1

        expect(t.grid[0][0].given).toBeNull()
    })
})

describe('Takuzu.fromPuzzle', () => {
    const puzzle = (): TakuzuPuzzle => ({rows: N, cols: N, givens: withValues(GIVENS)})

    test('loads the givens', () => {
        const t = new Takuzu().fromPuzzle(puzzle())

        expect(t.getSize()).toEqual({rows: N, cols: N})
        expect(givenGrid(t)).toEqual(GIVENS)
    })

    test('returns the game, and replaces the previous one', () => {
        const t = new Takuzu().emptyGrid(10).setUserValue(0, 0, 1)

        expect(t.fromPuzzle(puzzle())).toBe(t)
        expect(t.getSize()).toEqual({rows: N, cols: N})
        expect(userGrid(t).flat().every(v => v === null)).toBe(true)
    })

    test('toPuzzle gives back the same puzzle', () => {
        const t = new Takuzu().fromPuzzle(puzzle())

        expect(t.toPuzzle()).toEqual(puzzle())
    })

    test.each([MIN_SIZE, 6, 10, 12, MAX_SIZE])('works for the size %i', (size) => {
        // 0 and 1 on the diagonal.
        const givens = blankValues(size).map((row, r) => row.map((_, c) => r === c ? r % 2 : null))
        const t = new Takuzu().fromPuzzle({rows: size, cols: size, givens})

        expect(t.toPuzzle()).toEqual({rows: size, cols: size, givens})
    })

    test('copies the data: changing the puzzle later does not change the game', () => {
        const source = puzzle()
        const t = new Takuzu().fromPuzzle(source)

        source.givens[0][0] = 1

        expect(t.grid[0][0].given).toBeNull()
    })

    test('works on a puzzle that went through JSON', () => {
        const t = new Takuzu().fromPuzzle(JSON.parse(JSON.stringify(puzzle())))

        expect(t.toPuzzle()).toEqual(puzzle())
    })

    test('tells the listeners with a grid event', () => {
        const listener = vi.fn()
        const t = new Takuzu()
        t.onChange(listener)

        t.fromPuzzle(puzzle())

        expect(listener).toHaveBeenCalledTimes(1)
        expect(listener).toHaveBeenCalledWith({type: 'grid', size: {rows: N, cols: N}})
    })

    describe('refuses a wrong puzzle, and keeps the game as it was', () => {
        const wrong: [string, unknown][] = [
            ['an odd size', {rows: 9, cols: 9, givens: blankValues(9)}],
            ['a size that is too small', {rows: MIN_SIZE - 2, cols: MIN_SIZE - 2, givens: blankValues(MIN_SIZE - 2)}],
            ['a size that is too big', {rows: MAX_SIZE + 2, cols: MAX_SIZE + 2, givens: blankValues(MAX_SIZE + 2)}],
            ['givens of another size', {rows: N, cols: N, givens: blankValues(N + 2)}],
            ['givens that are not square', {rows: N, cols: N, givens: [...blankValues(N - 1), [null]]}],
            ['rows and cols that differ', {rows: N, cols: N + 2, givens: blankValues(N)}],
            ['a value that is not 0, 1 or null', {rows: N, cols: N, givens: withValues(blankValues(), [0, 0, 2])}],
        ]

        test.each(wrong)('%s', (_name, bad) => {
            const t = new Takuzu().parse(PUZZLE)
            const listener = vi.fn()
            t.onChange(listener)

            expect(() => t.fromPuzzle(bad as TakuzuPuzzle)).toThrow()

            expect(t.getSize()).toEqual({rows: N, cols: N})
            expect(givenGrid(t)).toEqual(GIVENS)
            expect(listener).not.toHaveBeenCalled()
        })
    })
})

// ---------------------------------------------------------------------------
// Snapshot: save and load the game in progress
// ---------------------------------------------------------------------------

describe('Takuzu.toSnapshot', () => {
    /** A game with a few values of the player. */
    const inProgress = () => new Takuzu().parse(PUZZLE).setUserValue(0, 0, 1).setUserValue(3, 2, 0)

    test('has an id, the puzzle, the values and the notes of the player', () => {
        const snapshot = inProgress().toSnapshot()

        expect(Object.keys(snapshot).sort()).toEqual(['id', 'puzzle', 'userCandidates', 'userValues'])
        expect(snapshot.id).toBe('')
        expect(snapshot.puzzle).toEqual({rows: N, cols: N, givens: GIVENS})
        expect(snapshot.userValues).toEqual(withValues(blankValues(), [0, 0, 1], [3, 2, 0]))
        expect(snapshot.userCandidates).toEqual(blankMasks())
    })

    test('keeps the id that is given', () => {
        expect(inProgress().toSnapshot('save-1').id).toBe('save-1')
    })

    test('the puzzle holds the givens only, not the values of the player', () => {
        expect(inProgress().toSnapshot().puzzle.givens[0][0]).toBeNull()
    })

    test('an empty grid gives a snapshot of empty cells', () => {
        const snapshot = new Takuzu().emptyGrid(10).toSnapshot()

        expect(snapshot.puzzle).toEqual({rows: 10, cols: 10, givens: blankValues(10)})
        expect(snapshot.userValues).toEqual(blankValues(10))
    })

    test('is a copy: changing the game later does not change it', () => {
        const t = inProgress()
        const snapshot = t.toSnapshot()

        t.setUserValue(1, 0, 1)

        expect(snapshot.userValues[1][0]).toBeNull()
    })

    test('survives JSON', () => {
        const snapshot = inProgress().toSnapshot('x')

        expect(JSON.parse(JSON.stringify(snapshot))).toEqual(snapshot)
    })
})

describe('Takuzu.fromSnapshot', () => {
    const inProgress = () => new Takuzu().parse(PUZZLE).setUserValue(0, 0, 1).setUserValue(3, 2, 0)

    test('gives back the game: puzzle and values of the player', () => {
        const source = inProgress()
        const restored = new Takuzu().fromSnapshot(source.toSnapshot())

        expect(restored.getSize()).toEqual({rows: N, cols: N})
        expect(restored.toPuzzle()).toEqual(source.toPuzzle())
        expect(userGrid(restored)).toEqual(userGrid(source))
        expect(restored.toPuzzle(true)).toEqual(source.toPuzzle(true))
    })

    test('works on a snapshot that went through JSON', () => {
        const source = inProgress()
        const restored = new Takuzu().fromSnapshot(JSON.parse(JSON.stringify(source.toSnapshot())))

        expect(restored.toSnapshot()).toEqual(source.toSnapshot())
    })

    test('save, load, save again: the snapshot does not change', () => {
        const first = inProgress().toSnapshot('a')
        const second = new Takuzu().fromSnapshot(first).toSnapshot('a')

        expect(second).toEqual(first)
    })

    test('returns the game, and replaces the previous one', () => {
        const snapshot = inProgress().toSnapshot()
        const t = new Takuzu().emptyGrid(10).setUserValue(9, 9, 1)

        expect(t.fromSnapshot(snapshot)).toBe(t)

        expect(t.getSize()).toEqual({rows: N, cols: N})
        expect(givenGrid(t)).toEqual(GIVENS)
        expect(t.grid[9]).toBeUndefined()
    })

    test('the loaded game can be played', () => {
        const t = new Takuzu().fromSnapshot(inProgress().toSnapshot())

        t.setUserValue(1, 0, 0)

        expect(t.grid[1][0].userValue).toBe(0)
    })

    test.each([MIN_SIZE, 6, 10, 12, MAX_SIZE])('works for the size %i', (size) => {
        const source = new Takuzu().emptyGrid(size).setGiven(0, 0, 1).setUserValue(size - 1, size - 1, 0)
        const restored = new Takuzu().fromSnapshot(source.toSnapshot())

        expect(restored.toSnapshot()).toEqual(source.toSnapshot())
    })

    test('tells the listeners with a grid event', () => {
        const listener = vi.fn()
        const t = new Takuzu()
        t.onChange(listener)

        t.fromSnapshot(inProgress().toSnapshot())

        expect(listener).toHaveBeenCalledTimes(1)
        expect(listener).toHaveBeenCalledWith({type: 'grid', size: {rows: N, cols: N}})
    })
})

// ---------------------------------------------------------------------------
// Validation of a snapshot (the validation is not written yet: these tests are expected to fail until then)
// ---------------------------------------------------------------------------

describe('Takuzu.fromSnapshot - wrong snapshots', () => {
    const base = (): TakuzuSnapshot => ({
        id: 'x',
        puzzle: {rows: N, cols: N, givens: withValues(GIVENS)},
        userValues: blankValues(),
        userCandidates: blankMasks(),
    })

    const wrong: [string, (s: TakuzuSnapshot) => void][] = [
        ['a puzzle with an odd size', s => {
            s.puzzle = {rows: 9, cols: 9, givens: blankValues(9)}
            s.userValues = blankValues(9)
            s.userCandidates = blankMasks(9)
        }],
        ['a value in the puzzle that is not 0, 1 or null', s => {
            s.puzzle.givens[0][0] = 2
        }],
        ['values of the player of another size', s => {
            s.userValues = blankValues(N + 2)
        }],
        ['values of the player that are not square', s => {
            s.userValues[1] = [null]
        }],
        ['a value of the player that is not 0, 1 or null', s => {
            s.userValues[0][0] = 3
        }],
        ['a value of the player on a given cell', s => {
            s.userValues[0][2] = 1
        }],
        ['an id that is not a text', s => {
            (s as unknown as { id: unknown }).id = 12
        }],
        ['notes of another size', s => {
            s.userCandidates = blankMasks(N + 2)
        }],
        ['notes that are not square', s => {
            s.userCandidates[1] = [0]
        }],
        ['missing notes', s => {
            delete (s as Partial<TakuzuSnapshot>).userCandidates
        }],
        ['a note on a value that is not 0 or 1', s => {
            s.userCandidates[0][0] = 0b100
        }],
        ['negative notes', s => {
            s.userCandidates[0][0] = -1
        }],
        ['decimal notes', s => {
            s.userCandidates[0][0] = 1.5
        }],
        ['a note on a given cell', s => {
            s.userCandidates[0][2] = 0b10
        }],
    ]

    test.each(wrong)('refuses %s, and keeps the game as it was', (_name, damage) => {
        const t = new Takuzu().parse(PUZZLE)
        const snapshot = base()
        damage(snapshot)

        expect(() => t.fromSnapshot(snapshot)).toThrow()

        expect(t.getSize()).toEqual({rows: N, cols: N})
        expect(givenGrid(t)).toEqual(GIVENS)
    })

    test('isValidSnapshot says true for a good snapshot', () => {
        expect(new Takuzu().isValidSnapshot(base())).toBe(true)
    })

    test.each(wrong)('isValidSnapshot says false for %s, and fromSnapshot throws a message', (_name, damage) => {
        const snapshot = base()
        damage(snapshot)

        expect(new Takuzu().isValidSnapshot(snapshot)).toBe(false)
        expect(() => new Takuzu().fromSnapshot(snapshot)).toThrow(/.+/)
    })
})

describe('Takuzu.share', () => {
    test('writes the givens, in the format of parse', () => {
        expect(new Takuzu().parse(PUZZLE).share()).toBe(PUZZLE)
    })

    test('every line has one character per cell', () => {
        const rows = new Takuzu().parse(PUZZLE).share().split('\n')

        expect(rows).toHaveLength(N)
        rows.forEach(row => expect(row).toHaveLength(N))
    })

    test.each([MIN_SIZE, N, MAX_SIZE])('an empty grid of size %i is only made of _', (size) => {
        expect(new Takuzu().emptyGrid(size).share()).toBe(emptyText(size))
    })

    test('a given 0 is written 0, not _', () => {
        const t = new Takuzu().parse(PUZZLE)

        expect(t.share().split('\n')[2][0]).toBe('0')
    })

    test('parse(share()) gives back the same puzzle', () => {
        const t = new Takuzu().parse(PUZZLE)

        expect(new Takuzu().parse(t.share()).toPuzzle()).toEqual(t.toPuzzle())
    })

    test('a generated puzzle survives the round trip', () => {
        for (const size of [4, 6]) {
            const t = new Takuzu().generate(size)

            expect(new Takuzu().parse(t.share()).toPuzzle(), `size ${size}`).toEqual(t.toPuzzle())
        }
    }, 30000)

    test('shares the givens only, never the values of the player', () => {
        const t = new Takuzu().parse(PUZZLE)
        const before = t.share()

        t.setUserValue(0, 0, 1)

        expect(t.share()).toBe(before)
    })

    test('does not change the game', () => {
        const t = new Takuzu().parse(PUZZLE)
        const puzzle = t.toPuzzle()

        t.share()

        expect(t.toPuzzle()).toEqual(puzzle)
    })
})

describe('Takuzu - notes of the player', () => {
    /** The cell (0,0) is empty in PUZZLE, the cell (0,2) is a given. */
    const game = () => new Takuzu().parse(PUZZLE)
    const masks = (t: Takuzu) => t.grid.map(row => row.map(cell => cell.userCandidates))

    test('a note on 0 is the bit 0, a note on 1 is the bit 1', () => {
        const t = game()

        t.toggleUserCandidate(0, 0, 0)
        expect(t.grid[0][0].userCandidates).toBe(0b01)

        t.toggleUserCandidate(0, 0, 1)
        expect(t.grid[0][0].userCandidates).toBe(0b11)
    })

    test('getUserCandidates lists the noted values, 0 included', () => {
        const t = game()

        expect(t.getUserCandidates(0, 0)).toEqual([])

        t.toggleUserCandidate(0, 0, 0)
        expect(t.getUserCandidates(0, 0)).toEqual([0])

        t.toggleUserCandidate(0, 0, 1)
        expect(t.getUserCandidates(0, 0)).toEqual([0, 1])

        t.toggleUserCandidate(0, 0, 0)
        expect(t.getUserCandidates(0, 0)).toEqual([1])
    })

    test('toggling the same value twice gives back an empty note', () => {
        const t = game().toggleUserCandidate(0, 0, 1).toggleUserCandidate(0, 0, 1)

        expect(t.grid[0][0].userCandidates).toBe(0)
    })

    test('refuses a value that is not 0 or 1, and a given cell', () => {
        const t = game()

        expect(() => t.toggleUserCandidate(0, 0, 2)).toThrow(RangeError)
        expect(() => t.toggleUserCandidate(0, 0, -1)).toThrow(RangeError)
        expect(() => t.toggleUserCandidate(0, 2, 1)).toThrow()
        expect(() => t.toggleUserCandidate(N, 0, 1)).toThrow(RangeError)
        expect(t.grid[0][0].userCandidates).toBe(0)
    })

    test('clearUserCandidates removes the notes of one cell and keeps the value of the player', () => {
        const t = game().setUserValue(0, 0, 1).toggleUserCandidate(0, 0, 0).toggleUserCandidate(1, 0, 1)

        t.clearUserCandidates(0, 0)

        expect(t.grid[0][0].userCandidates).toBe(0)
        expect(t.grid[0][0].userValue).toBe(1)
        expect(t.grid[1][0].userCandidates).toBe(0b10)
    })

    test('clearAllUserCandidates removes every note', () => {
        const t = game().toggleUserCandidate(0, 0, 0).toggleUserCandidate(1, 0, 1).toggleUserCandidate(5, 5, 0)

        t.clearAllUserCandidates()

        expect(masks(t)).toEqual(blankMasks())
    })

    test('a note is a move of the history: undo and redo', () => {
        const t = game().toggleUserCandidate(0, 0, 1)

        t.undo()
        expect(t.grid[0][0].userCandidates).toBe(0)

        t.redo()
        expect(t.grid[0][0].userCandidates).toBe(0b10)
    })

    test('a note sends a user event, with the masks as values', () => {
        const t = game()
        const listener = vi.fn()
        t.onChange(listener)

        t.toggleUserCandidate(0, 0, 0)

        expect(listener).toHaveBeenCalledTimes(1)
        expect(listener.mock.calls[0][0].changes).toEqual([
            {row: 0, col: 0, kind: 'candidate', prevValue: 0, nextValue: 1}
        ])
    })

    test('the notes go through a snapshot, JSON included', () => {
        const source = game().toggleUserCandidate(0, 0, 0).toggleUserCandidate(0, 0, 1).toggleUserCandidate(4, 4, 1)
        const restored = new Takuzu().fromSnapshot(JSON.parse(JSON.stringify(source.toSnapshot())))

        expect(masks(restored)).toEqual(masks(source))
        expect(restored.getUserCandidates(0, 0)).toEqual([0, 1])
    })
})

describe('Takuzu - setUserCandidates', () => {
    /** The cell (0,0) is empty in PUZZLE, the cell (0,2) is a given. */
    const game = () => new Takuzu().parse(PUZZLE)

    test('writes exactly these notes: the bits 0 and 1', () => {
        const t = game()

        expect(t.setUserCandidates(0, 0, [0]).grid[0][0].userCandidates).toBe(0b01)
        expect(t.setUserCandidates(0, 0, [1]).grid[0][0].userCandidates).toBe(0b10)
        expect(t.setUserCandidates(0, 0, [0, 1]).grid[0][0].userCandidates).toBe(0b11)
    })

    test('replaces the previous notes, it does not toggle them', () => {
        const t = game().setUserCandidates(0, 0, [0, 1])

        t.setUserCandidates(0, 0, [1])

        expect(t.getUserCandidates(0, 0)).toEqual([1])
    })

    test('the order and the repeated values do not matter', () => {
        const t = game().setUserCandidates(0, 0, [1, 0, 1, 0])

        expect(t.grid[0][0].userCandidates).toBe(0b11)
    })

    test('an empty list removes the notes', () => {
        const t = game().setUserCandidates(0, 0, [0, 1])

        t.setUserCandidates(0, 0, [])

        expect(t.grid[0][0].userCandidates).toBe(0)
    })

    test('returns the game', () => {
        const t = game()

        expect(t.setUserCandidates(0, 0, [1])).toBe(t)
    })

    test('does not touch the value of the player nor the other cells', () => {
        const t = game().setUserValue(0, 0, 1)

        t.setUserCandidates(0, 0, [0])

        expect(t.grid[0][0].userValue).toBe(1)
        expect(t.grid[0][1].userCandidates).toBe(0)
    })

    test('one call is one move of the history, and one event', () => {
        const t = game().setUserCandidates(0, 0, [0])
        const listener = vi.fn()
        t.onChange(listener)

        t.setUserCandidates(0, 0, [1])

        expect(listener).toHaveBeenCalledTimes(1)
        expect(listener.mock.calls[0][0].changes).toEqual([
            {row: 0, col: 0, kind: 'candidate', prevValue: 0b01, nextValue: 0b10}
        ])

        t.undo()
        expect(t.getUserCandidates(0, 0)).toEqual([0])

        t.redo()
        expect(t.getUserCandidates(0, 0)).toEqual([1])
    })

    test('the same notes again are not a move: no event, nothing to undo', () => {
        const t = game().setUserCandidates(0, 0, [1])
        const listener = vi.fn()
        t.onChange(listener)

        t.setUserCandidates(0, 0, [1])
        t.setUserCandidates(3, 3, [])

        expect(listener).not.toHaveBeenCalled()
        t.undo()
        expect(t.canUndo()).toBe(false)
    })

    test.each([2, -1, 1.5, NaN])('refuses the value %s, and keeps the notes as they were', (value) => {
        const t = game().setUserCandidates(0, 0, [1])

        expect(() => t.setUserCandidates(0, 0, [0, value])).toThrow(RangeError)
        expect(t.getUserCandidates(0, 0)).toEqual([1])
    })

    test('refuses null in the list: an empty note is the empty list', () => {
        const t = game()

        expect(() => t.setUserCandidates(0, 0, [null as unknown as number])).toThrow(RangeError)
        expect(t.grid[0][0].userCandidates).toBe(0)
    })

    test('refuses a given cell, and bad coordinates', () => {
        const t = game()

        expect(() => t.setUserCandidates(0, 2, [1])).toThrow()
        expect(() => t.setUserCandidates(N, 0, [1])).toThrow(RangeError)
        expect(() => t.setUserCandidates(0, -1, [1])).toThrow(RangeError)
        expect(t.grid[0][2].userCandidates).toBe(0)
    })
})

describe('Takuzu - clearUserCandidates', () => {
    const game = () => new Takuzu().parse(PUZZLE)

    test('does nothing on a cell without note, nor on a given cell', () => {
        const t = game()
        const listener = vi.fn()
        t.onChange(listener)

        expect(() => t.clearUserCandidates(0, 0)).not.toThrow()
        expect(() => t.clearUserCandidates(0, 2)).not.toThrow()

        expect(listener).not.toHaveBeenCalled()
        expect(t.canUndo()).toBe(false)
    })

    test('is one move that can be cancelled', () => {
        const t = game().setUserCandidates(0, 0, [0, 1])

        t.clearUserCandidates(0, 0)
        expect(t.grid[0][0].userCandidates).toBe(0)

        t.undo()
        expect(t.getUserCandidates(0, 0)).toEqual([0, 1])
    })
})
