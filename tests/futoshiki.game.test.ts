import {describe, expect, test, vi} from 'vitest'
import {Futoshiki} from "../src/games/futoshiki/futoshiki"
import type {FutoshikiSnapshot} from "../src/games/futoshiki/futoshiki.types"

/**
 * The game side of the Futoshiki class: what a player does and what an interface asks.
 *
 *   share() / parse()                   the puzzle as text, and back
 *   getSign(row, col, direction)        the sign on any side of a cell (null when there is none)
 *   setUserValue / clearUserValue       the value of the player; a given cell is refused
 *   toggleUserCandidate / getUserCandidates / clearAllUserCandidates   the notes of the player
 *   hasUniqueSolution / getSolution / isSolved   the solution, computed on demand
 */

const text = (...lines: string[]) => lines.join('\n')

// A puzzle with some clues only.
const puzzle = () => new Futoshiki().parse(text(
    '1<_ _',
    '^ ^ v',
    '2 _>_',
    '    ^',
    '3 1 _'
))

// A puzzle with a unique solution, with the two last cells hidden.
// 1 2 3
// 2 3 1
// 3 1 2
const partial = () => new Futoshiki().parse(text(
    '1 2 3',
    '     ',
    '2 3 1',
    '     ',
    '3 _ _'
))

describe('Futoshiki - share', () => {
    test('writes the displayed values and the signs, in the format of parse', () => {
        const source = text('1<_ _', '     ', '_ _ _', '  v  ', '2<_ 3')

        expect(new Futoshiki().parse(source).share()).toBe(source)
    })

    test('every line has 2n-1 characters, including the last row', () => {
        const lines = puzzle().share().split('\n')

        expect(lines).toHaveLength(5)
        lines.forEach(line => expect(line).toHaveLength(5))
    })

    test('parse(share()) gives back the same puzzle', () => {
        const f = puzzle()

        expect(new Futoshiki().parse(f.share()).toPuzzle()).toEqual(f.toPuzzle())
    })

    test('a generated puzzle survives the round trip, whatever the size', () => {
        for (const size of [3, 5, 7]) {
            const f = new Futoshiki().generate(size, {maxGuesses: 2})

            expect(new Futoshiki().parse(f.share()).toPuzzle(), `size ${size}`).toEqual(f.toPuzzle())
        }
    })

    test('shares the givens only, never the values of the player', () => {
        const f = partial()
        f.setUserValue(2, 1, 1)

        expect(f.share()).toBe(partial().share())
    })
})

describe('Futoshiki - getSign', () => {
    // sign right of (1,1) is '<', sign below (0,1) is '>'
    const game = () => new Futoshiki().emptyGrid(3).setSign(1, 1, '<', 'right').setSign(0, 1, '>', 'bottom')

    test('reads the signs carried by the cell', () => {
        expect(game().getSign(1, 1, 'right')).toBe('<')
        expect(game().getSign(0, 1, 'bottom')).toBe('>')
    })

    test('reads the signs carried by the neighbours: the cell on the right sees the sign on its left', () => {
        expect(game().getSign(1, 2, 'left')).toBe('<')
        expect(game().getSign(1, 1, 'top')).toBe('>')
    })

    test('returns null when there is no sign', () => {
        expect(game().getSign(2, 2, 'right')).toBeNull()
        expect(game().getSign(0, 0, 'bottom')).toBeNull()
        expect(game().getSign(2, 1, 'top')).toBeNull()
    })

    test('rejects coordinates outside the grid', () => {
        expect(() => game().getSign(3, 0, 'right')).toThrow(RangeError)
        expect(() => game().getSign(0, -1, 'right')).toThrow(RangeError)
    })

    test('the top of the first row and the left of the first column are refused', () => {
        // The class refuses the question instead of answering null, as there is no neighbour.
        expect(() => game().getSign(0, 0, 'top')).toThrow(RangeError)
        expect(() => game().getSign(0, 0, 'left')).toThrow(RangeError)
    })
})

describe('Futoshiki - the values of the player', () => {
    test('setUserValue stores a value and clearUserValue removes it', () => {
        const f = partial()

        f.setUserValue(2, 1, 2)
        expect(f.grid[2][1].userValue).toBe(2)
        expect(f.getCellValue(f.grid[2][1])).toBe(2)

        f.clearUserValue(2, 1)
        expect(f.grid[2][1].userValue).toBeNull()
    })

    test('refuses a value outside 0..size', () => {
        const f = partial()

        expect(() => f.setUserValue(2, 1, 4)).toThrow(RangeError)
        expect(() => f.setUserValue(2, 1, -1)).toThrow(RangeError)
    })

    test('refuses coordinates outside the grid', () => {
        expect(() => partial().setUserValue(3, 0, 1)).toThrow(RangeError)
    })

    test('refuses a cell of the puzzle, and leaves it untouched', () => {
        const f = partial()

        expect(() => f.setUserValue(0, 0, 2)).toThrow()
        expect(f.grid[0][0].userValue).toBeNull()
        expect(f.getCellValue(f.grid[0][0])).toBe(1)
    })

    test('a value of the player never changes the puzzle', () => {
        const f = partial()
        const before = f.toPuzzle()
        f.setUserValue(2, 1, 1)

        expect(f.toPuzzle()).toEqual(before)
    })
})

describe('Futoshiki - the notes of the player', () => {
    test('toggleUserCandidate adds a value, then removes it', () => {
        const f = partial()

        f.toggleUserCandidate(2, 1, 2)
        expect(f.getUserCandidates(2, 1)).toEqual([2])

        f.toggleUserCandidate(2, 1, 2)
        expect(f.getUserCandidates(2, 1)).toEqual([])
    })

    test('getUserCandidates lists the values in increasing order', () => {
        const f = partial()
        f.toggleUserCandidate(2, 1, 3)
        f.toggleUserCandidate(2, 1, 1)
        f.toggleUserCandidate(2, 1, 2)

        expect(f.getUserCandidates(2, 1)).toEqual([1, 2, 3])
    })

    test('the notes of a cell do not touch the other cells', () => {
        const f = partial()
        f.toggleUserCandidate(2, 1, 2)

        expect(f.getUserCandidates(2, 2)).toEqual([])
    })

    test('refuses 0 and the values above the size: bit 0 is never used', () => {
        const f = partial()

        expect(() => f.toggleUserCandidate(2, 1, 0)).toThrow(RangeError)
        expect(() => f.toggleUserCandidate(2, 1, 4)).toThrow(RangeError)
        expect(f.getUserCandidates(2, 1)).toEqual([])
        expect(f.grid[2][1].userCandidates).toBe(0)
    })

    test('refuses a cell of the puzzle', () => {
        expect(() => partial().toggleUserCandidate(0, 0, 2)).toThrow()
    })

    test('clearAllUserCandidates removes the notes of every cell', () => {
        const f = partial()
        f.toggleUserCandidate(2, 1, 2)
        f.toggleUserCandidate(2, 2, 1)
        f.clearAllUserCandidates()

        expect(f.grid.flat().every(cell => cell.userCandidates === 0)).toBe(true)
    })

    test('clearUserCandidates removes the notes of one cell only', () => {
        const f = partial()
        f.toggleUserCandidate(2, 1, 1)
        f.toggleUserCandidate(2, 1, 2)
        f.toggleUserCandidate(2, 2, 1)
        f.clearUserCandidates(2, 1)

        expect(f.getUserCandidates(2, 1)).toEqual([])
        expect(f.getUserCandidates(2, 2)).toEqual([1])
    })

    test('clearUserCandidates keeps the value of the player', () => {
        const f = partial()
        f.setUserValue(2, 1, 1)
        f.toggleUserCandidate(2, 1, 2)
        f.clearUserCandidates(2, 1)

        expect(f.grid[2][1].userValue).toBe(1)
        expect(f.grid[2][1].userCandidates).toBe(0)
    })

    test('clearUserCandidates does nothing on a cell without note, nor on a cell of the puzzle', () => {
        const f = partial()

        expect(() => f.clearUserCandidates(2, 1)).not.toThrow()
        expect(() => f.clearUserCandidates(0, 0)).not.toThrow()
        expect(f.grid.flat().every(cell => cell.userCandidates === 0)).toBe(true)
    })

    test('clearUserCandidates refuses a cell outside the grid', () => {
        const f = partial()

        expect(() => f.clearUserCandidates(-1, 0)).toThrow(RangeError)
        expect(() => f.clearUserCandidates(0, 3)).toThrow(RangeError)
    })

    test('the notes never change the puzzle', () => {
        const f = partial()
        const before = f.toPuzzle()
        f.toggleUserCandidate(2, 1, 2)

        expect(f.toPuzzle()).toEqual(before)
    })
})

describe('Futoshiki - the solution', () => {
    test('hasUniqueSolution is true for a puzzle with exactly one solution', () => {
        expect(partial().hasUniqueSolution()).toBe(true)
    })

    test('hasUniqueSolution is false for several solutions and for no solution', () => {
        expect(new Futoshiki().emptyGrid(3).hasUniqueSolution()).toBe(false)
        expect(new Futoshiki().parse(text('1 1 _', '     ', '_ _ _', '     ', '_ _ _')).hasUniqueSolution()).toBe(false)
    })

    test('getSolution gives the solution, or null when it is not unique', () => {
        expect(partial().getSolution()).toEqual([[1, 2, 3], [2, 3, 1], [3, 1, 2]])
        expect(new Futoshiki().emptyGrid(3).getSolution()).toBeNull()
    })

    test('getSolution gives a copy: changing it does not change the next answer', () => {
        const f = partial()
        f.getSolution()![0][0] = 9

        expect(f.getSolution()![0][0]).toBe(1)
    })

    test('the solution follows the puzzle: any change of a given or of a sign forgets it', () => {
        // The given 2 on the second row is needed: without it, there are two solutions.
        const f = new Futoshiki().parse(text('1 2 _', '     ', '2 _ _', '     ', '_ _ _'))
        expect(f.getSolution()).toEqual([[1, 2, 3], [2, 3, 1], [3, 1, 2]])

        f.clearGiven(0, 0)
        expect(f.getSolution()).toBeNull()

        f.setGiven(0, 0, 1)
        expect(f.getSolution()).not.toBeNull()

        f.setSign(0, 0, '>', 'right')
        expect(f.getSolution()).toBeNull()

        f.setSign(0, 0, null, 'right')
        expect(f.getSolution()).not.toBeNull()
    })

    test('the solution is forgotten when a new grid replaces the puzzle', () => {
        const f = partial()
        f.getSolution()

        f.generate(4, {maxGuesses: 2})
        expect(f.getSolution()).toHaveLength(4)

        f.emptyGrid(3)
        expect(f.getSolution()).toBeNull()
    })

    test('a generated puzzle has a solution that respects every given', () => {
        const f = new Futoshiki().generate(5, {maxGuesses: 2})
        const solution = f.getSolution()!

        expect(solution).toHaveLength(5)
        f.grid.flat().filter(cell => cell.given !== null)
            .forEach(cell => expect(solution[cell.row][cell.col]).toBe(cell.given))
    })
})

describe('Futoshiki - isSolved', () => {
    test('is false while a cell is empty', () => {
        expect(partial().isSolved()).toBe(false)
    })

    test('is false when only some of the missing cells are right', () => {
        const f = partial()
        f.setUserValue(2, 1, 1)

        expect(f.isSolved()).toBe(false)
    })

    test('is true when every cell holds the value of the solution', () => {
        const f = partial()
        f.setUserValue(2, 1, 1)
        f.setUserValue(2, 2, 2)

        expect(f.isSolved()).toBe(true)
    })

    test('is false when the grid is complete but wrong', () => {
        const f = partial()
        f.setUserValue(2, 1, 2)
        f.setUserValue(2, 2, 1)

        expect(f.isSolved()).toBe(false)
    })

    test('is false when the puzzle has no unique solution, whatever the player writes', () => {
        const f = new Futoshiki().emptyGrid(3)
        const square = [[1, 2, 3], [2, 3, 1], [3, 1, 2]]
        square.forEach((line, row) => line.forEach((value, col) => f.setUserValue(row, col, value)))

        expect(f.isSolved()).toBe(false)
    })

    test('follows the changes of the player', () => {
        const f = partial()
        f.setUserValue(2, 1, 1)
        f.setUserValue(2, 2, 2)
        expect(f.isSolved()).toBe(true)

        f.setUserValue(2, 2, 3)
        expect(f.isSolved()).toBe(false)

        f.setUserValue(2, 2, 2)
        expect(f.isSolved()).toBe(true)
    })
})

describe('Futoshiki - checkUserValues', () => {
    const wrongCells = (f: Futoshiki) => f.checkUserValues()!.map(cell => [cell.row, cell.col])

    test('nothing is wrong when the player has written nothing: an empty cell is not a mistake', () => {
        expect(partial().checkUserValues()).toEqual([])
    })

    test('a right value is not reported', () => {
        const f = partial()
        f.setUserValue(2, 1, 1)

        expect(wrongCells(f)).toEqual([])
    })

    test('reports the wrong values only, not the right ones', () => {
        const f = partial()
        f.setUserValue(2, 1, 2)
        f.setUserValue(2, 2, 2)

        expect(wrongCells(f)).toEqual([[2, 1]])
    })

    test('a wrong value that breaks no rule is found by the check, not by validateUserValues', () => {
        // The solution is [[1, 2, 3], [2, 3, 1], [3, 1, 2]]: the cell (1,2) holds a 1.
        const f = new Futoshiki().parse(text('1 2 _', '     ', '2 _ _', '     ', '_ _ _'))
        f.setUserValue(1, 2, 3)

        expect(f.validateUserValues()).toEqual([])
        expect(wrongCells(f)).toEqual([[1, 2]])
    })

    test('a wrong value that breaks a rule is found by both', () => {
        const f = partial()
        f.setUserValue(2, 1, 2)

        expect(f.validateUserValues()).not.toHaveLength(0)
        expect(wrongCells(f)).toEqual([[2, 1]])
    })

    test('the cells of the puzzle are never reported', () => {
        const f = partial()
        f.setUserValue(2, 1, 2)

        expect(wrongCells(f).every(([row, col]) => !f.isGiven(row, col))).toBe(true)
    })

    test('gives the cells of the game, in reading order', () => {
        const f = partial()
        f.setUserValue(2, 2, 1)
        f.setUserValue(2, 1, 2)

        expect(f.checkUserValues()).toEqual([f.grid[2][1], f.grid[2][2]])
        expect(f.checkUserValues()![0]).toBe(f.grid[2][1])
    })

    test('returns null when the puzzle has no unique solution: nothing can be checked', () => {
        expect(new Futoshiki().emptyGrid(3).checkUserValues()).toBeNull()
    })
})

describe('Futoshiki - snapshot', () => {
    // A game in progress: a wrong value, a right one, and some notes.
    const inProgress = () => {
        const f = partial()
        f.setUserValue(2, 1, 2)
        f.setUserValue(2, 2, 2)
        f.toggleUserCandidate(2, 1, 1)
        f.toggleUserCandidate(2, 1, 3)

        return f
    }

    test('holds the puzzle, the values and the notes of the player', () => {
        const snapshot = inProgress().toSnapshot()

        expect(snapshot.puzzle).toEqual(partial().toPuzzle())
        expect(snapshot.userValues).toEqual([[null, null, null], [null, null, null], [null, 2, 2]])
        // The notes are a mask of bits: 1 and 3 are noted, so the bits 1 and 3 are set (2 + 8).
        expect(snapshot.userCandidates).toEqual([[0, 0, 0], [0, 0, 0], [0, 10, 0]])
    })

    test('fromSnapshot gives back the game: puzzle, values and notes', () => {
        const source = new Futoshiki().parse(text('1 2 _', '     ', '2 _ _', '     ', '_ _ _'))
        source.setUserValue(1, 2, 3)
        source.toggleUserCandidate(2, 0, 1)
        source.toggleUserCandidate(2, 0, 3)

        const restored = new Futoshiki().fromSnapshot(source.toSnapshot())

        expect(restored.toPuzzle()).toEqual(source.toPuzzle())
        expect(restored.grid[1][2].userValue).toBe(3)
        expect(restored.getUserCandidates(2, 0)).toEqual([1, 3])
        expect(restored.share()).toBe(source.share())
    })

    test('survives a trip through JSON', () => {
        const source = inProgress()
        const restored = new Futoshiki().fromSnapshot(JSON.parse(JSON.stringify(source.toSnapshot())))

        expect(restored.grid.map(row => row.map(cell => cell.userValue))).toEqual(source.grid.map(row => row.map(cell => cell.userValue)))
        expect(restored.grid.map(row => row.map(cell => cell.userCandidates))).toEqual(source.grid.map(row => row.map(cell => cell.userCandidates)))
    })

    test('is a copy: what the player does afterwards does not change it', () => {
        const f = inProgress()
        const snapshot = f.toSnapshot()

        f.setUserValue(2, 1, 1)
        f.toggleUserCandidate(2, 2, 3)
        f.clearGiven(0, 0)

        expect(snapshot.userValues[2][1]).toBe(2)
        expect(snapshot.userCandidates[2][2]).toBe(0)
        expect(snapshot.puzzle.givens[0][0]).toBe(1)
    })

    test('fromSnapshot returns the game, and replaces the previous one', () => {
        const snapshot = inProgress().toSnapshot()
        const f = new Futoshiki().generate(5, {maxGuesses: 2})

        expect(f.fromSnapshot(snapshot)).toBe(f)
        expect(f.getSize()).toEqual({rows: 3, cols: 3})
        expect(f.grid[2][1].userValue).toBe(2)
    })

    test('the solution of the restored game is the solution of the restored puzzle', () => {
        const f = new Futoshiki().generate(4, {maxGuesses: 2})
        f.getSolution()

        f.fromSnapshot(partial().toSnapshot())

        expect(f.getSolution()).toEqual([[1, 2, 3], [2, 3, 1], [3, 1, 2]])
    })

    test('a restored game can be played on: isSolved follows the restored values', () => {
        const f = new Futoshiki().fromSnapshot(inProgress().toSnapshot())
        expect(f.isSolved()).toBe(false)

        f.setUserValue(2, 1, 1)
        expect(f.isSolved()).toBe(true)
    })
})

describe('Futoshiki - snapshot, invalid data', () => {
    const base = (): FutoshikiSnapshot => {
        const f = partial()
        f.setUserValue(2, 1, 2)
        f.toggleUserCandidate(2, 2, 1)

        return f.toSnapshot()
    }
    const broken = (change: (snapshot: FutoshikiSnapshot) => void): FutoshikiSnapshot => {
        const snapshot = structuredClone(base())
        change(snapshot)

        return snapshot
    }

    // Each case is a snapshot that must be refused.
    const refused: [string, (snapshot: FutoshikiSnapshot) => void][] = [
        ['a user value above the size', s => { s.userValues[2][1] = 4 }],
        ['a negative user value', s => { s.userValues[2][1] = -1 }],
        ['a decimal user value', s => { s.userValues[2][1] = 1.5 }],
        ['a user value that is a text', s => { (s.userValues[2] as unknown[])[1] = '1' }],
        ['a user value that is NaN', s => { s.userValues[2][1] = NaN }],
        ['decimal notes', s => { s.userCandidates[2][2] = 2.5 }],
        ['a user value on a given cell', s => { s.userValues[0][0] = 2 }],
        ['notes on a given cell', s => { s.userCandidates[0][0] = 2 }],
        ['notes holding the bit 0', s => { s.userCandidates[2][2] = 1 }],
        ['notes holding a value above the size', s => { s.userCandidates[2][2] = 16 }],
        ['negative notes', s => { s.userCandidates[2][2] = -2 }],
        ['a user values grid with a missing row', s => { s.userValues.pop() }],
        ['a user values grid with a short row', s => { s.userValues[1].pop() }],
        ['a notes grid with a missing row', s => { s.userCandidates.pop() }],
        ['a notes grid with a short row', s => { s.userCandidates[1].pop() }],
        ['missing user values', s => { delete (s as Partial<FutoshikiSnapshot>).userValues }],
        ['missing notes', s => { delete (s as Partial<FutoshikiSnapshot>).userCandidates }],
        ['user values that are not a grid', s => { (s as unknown as {userValues: unknown}).userValues = 'abc' }],
        ['a row of user values that is not an array', s => { (s.userValues as unknown[])[1] = null }],
        ['an invalid puzzle: a sign that is not < or >', s => { s.puzzle.inequalities.right[0][0] = '=' as never }],
        ['an invalid puzzle: a given above the size', s => { s.puzzle.givens[0][0] = 12 }],
        ['an invalid puzzle: a wrong number of rows', s => { s.puzzle.givens.pop() }],
    ]

    test('isValidSnapshot says true for a valid snapshot', () => {
        expect(partial().isValidSnapshot(base())).toBe(true)
    })

    test('isValidSnapshot says true for a snapshot with no value and no note', () => {
        expect(partial().isValidSnapshot(partial().toSnapshot())).toBe(true)
    })

    test.each(refused)('isValidSnapshot refuses %s, without throwing', (_, change) => {
        expect(partial().isValidSnapshot(broken(change))).toBe(false)
    })

    test.each(refused)('fromSnapshot refuses %s', (_, change) => {
        expect(() => new Futoshiki().fromSnapshot(broken(change))).toThrow()
    })

    test.each(refused)('a refused snapshot (%s) leaves the current game untouched', (_, change) => {
        const f = partial()
        f.setUserValue(2, 2, 1)
        f.toggleUserCandidate(2, 1, 3)
        const before = f.toSnapshot()

        expect(() => f.fromSnapshot(broken(change))).toThrow()

        const after = f.toSnapshot()
        expect(after.puzzle).toEqual(before.puzzle)
        expect(after.userValues).toEqual(before.userValues)
        expect(after.userCandidates).toEqual(before.userCandidates)
    })

    test('the contradictions are computed again after a restore', () => {
        // (2,1) = 2 is in conflict with the 2 of the first row, in the same column.
        const f = new Futoshiki().fromSnapshot(base())

        expect(f.hasContradiction(f.grid[2][1])).toBe(true)
        expect(f.hasContradiction(f.grid[0][1])).toBe(true)
        expect(f.hasContradiction(f.grid[1][0])).toBe(false)
    })
})

describe('Futoshiki - fromPuzzle', () => {
    test('gives back the puzzle read by toPuzzle', () => {
        const source = new Futoshiki().generate(5, {maxGuesses: 2}).toPuzzle()

        expect(new Futoshiki().fromPuzzle(source).toPuzzle()).toEqual(source)
    })

    test('builds the same game as parse', () => {
        const parsed = puzzle()

        expect(new Futoshiki().fromPuzzle(parsed.toPuzzle()).share()).toBe(parsed.share())
    })

    test('returns the game, ready to be used', () => {
        const f = new Futoshiki()

        expect(f.fromPuzzle(partial().toPuzzle())).toBe(f)
        expect(f.getSize()).toEqual({rows: 3, cols: 3})
        expect(f.getSolution()).toEqual([[1, 2, 3], [2, 3, 1], [3, 1, 2]])
    })

    test('copies the puzzle: changing it afterwards does not change the game', () => {
        const source = partial().toPuzzle()
        const f = new Futoshiki().fromPuzzle(source)

        source.givens[2][1] = 1
        source.inequalities.right[0][0] = '<'

        expect(f.grid[2][1].given).toBeNull()
        expect(f.grid[0][0].right).toBeNull()
    })

    test('replaces the previous game: values, notes and solution are forgotten', () => {
        const f = partial()
        f.setUserValue(2, 1, 1)
        f.toggleUserCandidate(2, 2, 2)
        f.getSolution()

        f.fromPuzzle(new Futoshiki().emptyGrid(3).toPuzzle())

        expect(f.grid.flat().every(cell => cell.given === null && cell.userValue === null && cell.userCandidates === 0)).toBe(true)
        expect(f.getSolution()).toBeNull()
    })

    test('replaces the size of the grid', () => {
        const f = partial()

        f.fromPuzzle(new Futoshiki().generate(4, {maxGuesses: 2}).toPuzzle())

        expect(f.getSize()).toEqual({rows: 4, cols: 4})
        expect(f.grid).toHaveLength(4)
    })

    test.each([0, 1, 2, 10])('rejects a size outside 3..9: %i', (size) => {
        expect(() => new Futoshiki().fromPuzzle({rows: size, cols: size, givens: [], inequalities: {right: [], bottom: []}})).toThrow(/size must be an integer between 3 and 9/)
    })

    test.each([
        [3, 4],
        [4, 3],
        [5, 9]
    ])('rejects a grid that is not a square: %i rows x %i columns', (rows, cols) => {
        const game = new Futoshiki().generate(3, {maxGuesses: 2})
        const before = game.toPuzzle()

        expect(() => game.fromPuzzle({rows, cols, givens: [], inequalities: {right: [], bottom: []}})).toThrow(/Futoshiki needs a square grid/)
        expect(game.toPuzzle()).toEqual(before)
    })

    describe('invalid data', () => {
        const valid = () => partial().toPuzzle()
        const fromBad = (change: (puzzle: ReturnType<typeof valid>) => void) => {
            const bad = valid()
            change(bad)
            return () => new Futoshiki().fromPuzzle(bad)
        }

        test.each([[12], [0], [-1], [1.5]])('rejects the given %s', (value) => {
            expect(fromBad(p => { p.givens[0][0] = value })).toThrow(/value is not compatible/)
        })

        test('rejects a sign that is not < or >', () => {
            expect(fromBad(p => { p.inequalities.right[0][0] = '=' as never })).toThrow(/inequalities are incorrect/)
            expect(fromBad(p => { p.inequalities.bottom[0][0] = '=' as never })).toThrow(/inequalities are incorrect/)
        })

        test('rejects a sign on the last column or on the last row', () => {
            expect(fromBad(p => { p.inequalities.right[0][2] = '<' })).toThrow(/No inequalities in the last column/)
            expect(fromBad(p => { p.inequalities.bottom[2][0] = '<' })).toThrow(/No inequalities in the last row/)
        })

        test('accepts a sign below a cell of the last column, and a sign right of a cell of the last row', () => {
            const ok = valid()
            ok.inequalities.bottom[0][2] = '<'
            ok.inequalities.right[2][0] = '>'

            expect(() => new Futoshiki().fromPuzzle(ok)).not.toThrow()
        })

        test('rejects arrays that are not square (a missing row)', () => {
            expect(fromBad(p => { p.givens.pop() })).toThrow(/Puzzle values must be a rectangular grid/)
            expect(fromBad(p => { p.inequalities.right.pop() })).toThrow(/right inequalities must be a square grid/)
            expect(fromBad(p => { p.inequalities.bottom.pop() })).toThrow(/bottom inequalities must be a square grid/)
        })

        test('rejects arrays that are not square (a short row)', () => {
            expect(fromBad(p => { p.givens[1].pop() })).toThrow(/Puzzle values must be a rectangular grid/)
            expect(fromBad(p => { p.inequalities.right[1].pop() })).toThrow(/right inequalities must be a square grid/)
            expect(fromBad(p => { p.inequalities.bottom[1].pop() })).toThrow(/bottom inequalities must be a square grid/)
        })

        test('a refused puzzle leaves the current game untouched', () => {
            const f = partial()
            f.setUserValue(2, 1, 1)
            f.toggleUserCandidate(2, 2, 2)
            const before = f.share()

            const bad = valid()
            bad.givens[0][0] = 12
            expect(() => f.fromPuzzle(bad)).toThrow()

            expect(f.share()).toBe(before)
            expect(f.grid[2][1].userValue).toBe(1)
            expect(f.getUserCandidates(2, 2)).toEqual([2])
            expect(f.getSolution()).not.toBeNull()
        })

        test('a puzzle with no solution is not an invalid puzzle', () => {
            const impossible = valid()
            impossible.givens[0][1] = 1

            expect(() => new Futoshiki().fromPuzzle(impossible)).not.toThrow()
            expect(new Futoshiki().fromPuzzle(impossible).hasUniqueSolution()).toBe(false)
        })
    })
})

describe('Futoshiki - setUserCandidates', () => {
    // The cell (2,1) is empty, the cell (0,0) is a given of the puzzle.

    test('writes exactly these notes, as a mask where the bit v is the value v', () => {
        const f = partial()

        expect(f.setUserCandidates(2, 1, [1, 3]).grid[2][1].userCandidates).toBe(0b1010)
        expect(f.getUserCandidates(2, 1)).toEqual([1, 3])
    })

    test('replaces the previous notes, it does not toggle them', () => {
        const f = partial().setUserCandidates(2, 1, [1, 2, 3])

        f.setUserCandidates(2, 1, [2])

        expect(f.getUserCandidates(2, 1)).toEqual([2])
    })

    test('the order and the repeated values do not matter', () => {
        const f = partial().setUserCandidates(2, 1, [3, 1, 3, 1])

        expect(f.getUserCandidates(2, 1)).toEqual([1, 3])
    })

    test('an empty list removes the notes', () => {
        const f = partial().setUserCandidates(2, 1, [1, 2])

        f.setUserCandidates(2, 1, [])

        expect(f.grid[2][1].userCandidates).toBe(0)
    })

    test('one call is one move of the history, and one event', () => {
        const f = partial().setUserCandidates(2, 1, [1])
        const listener = vi.fn()
        f.onChange(listener)

        f.setUserCandidates(2, 1, [2, 3])

        expect(listener).toHaveBeenCalledTimes(1)
        expect(listener.mock.calls[0][0].changes).toEqual([
            {row: 2, col: 1, kind: 'candidate', prevValue: 0b10, nextValue: 0b1100}
        ])

        f.undo()
        expect(f.getUserCandidates(2, 1)).toEqual([1])
    })

    test('the same notes again are not a move', () => {
        const f = partial().setUserCandidates(2, 1, [1])
        const listener = vi.fn()
        f.onChange(listener)

        f.setUserCandidates(2, 1, [1])

        expect(listener).not.toHaveBeenCalled()
    })

    test.each([0, 4, -1, 1.5])('refuses the value %s (the values go from 1 to the size), and keeps the notes', (value) => {
        const f = partial().setUserCandidates(2, 1, [1])

        expect(() => f.setUserCandidates(2, 1, [2, value])).toThrow(RangeError)
        expect(f.getUserCandidates(2, 1)).toEqual([1])
    })

    test('refuses null in the list: an empty note is the empty list', () => {
        const f = partial()

        expect(() => f.setUserCandidates(2, 1, [null as unknown as number])).toThrow(RangeError)
        expect(f.grid[2][1].userCandidates).toBe(0)
    })

    test('refuses a cell of the puzzle, and bad coordinates', () => {
        const f = partial()

        expect(() => f.setUserCandidates(0, 0, [1])).toThrow()
        expect(() => f.setUserCandidates(3, 0, [1])).toThrow(RangeError)
        expect(f.grid[0][0].userCandidates).toBe(0)
    })
})
