import {describe, expect, test} from 'vitest'
import {Futoshiki} from "../src/games/futoshiki/futoshiki"

/**
 * The history of the moves of the player (values and notes):
 *
 *   undo(steps = 1), redo(steps = 1), canUndo(), canRedo()
 *
 *   - a move is one call that changes a value or a note: setUserValue, clearUserValue, toggleUserCandidate,
 *     clearAllUserCandidates (all the notes at once are one move)
 *   - the same value again is not a move
 *   - the editing of the puzzle (setGiven, clearGiven, setSign) is not a move
 *   - a new move after an undo drops what could be redone
 *   - the history keeps the last 300 moves, and is emptied when the whole game is replaced
 *   - undo and redo throw a RangeError when there are not so many moves; canUndo and canRedo tell
 *   - the contradictions are not computed again by undo and redo
 */

const text = (...lines: string[]) => lines.join('\n')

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

const value = (game: Futoshiki, row: number, col: number) => game.grid[row][col].userValue
const mask = (game: Futoshiki, row: number, col: number) => game.grid[row][col].userCandidates

describe('history - nothing to undo', () => {
    test('a new game has no history', () => {
        const game = new Futoshiki()

        expect(game.canUndo()).toBe(false)
        expect(game.canRedo()).toBe(false)
    })

    test('a puzzle that has just been read has no history', () => {
        const game = partial()

        expect(game.canUndo()).toBe(false)
        expect(game.canRedo()).toBe(false)
    })

    test('undo and redo refuse to do nothing', () => {
        const game = partial()

        expect(() => game.undo()).toThrow(RangeError)
        expect(() => game.redo()).toThrow(RangeError)
    })
})

describe('history - the values of the player', () => {
    test('a move can be cancelled, and done again', () => {
        const game = partial()
        game.setUserValue(2, 1, 1)

        expect(game.canUndo()).toBe(true)
        expect(game.canRedo()).toBe(false)

        game.undo()
        expect(value(game, 2, 1)).toBeNull()
        expect(game.canUndo()).toBe(false)
        expect(game.canRedo()).toBe(true)

        game.redo()
        expect(value(game, 2, 1)).toBe(1)
        expect(game.canUndo()).toBe(true)
        expect(game.canRedo()).toBe(false)
    })

    test('undo and redo give back the game, so they can be chained', () => {
        const game = partial()
        game.setUserValue(2, 1, 1)

        expect(game.undo()).toBe(game)
        expect(game.redo()).toBe(game)
    })

    test('undo(2) and redo(2) go back and forth over two moves', () => {
        const game = partial()
        game.setUserValue(2, 1, 1)
        game.setUserValue(2, 2, 2)

        game.undo(2)
        expect([value(game, 2, 1), value(game, 2, 2)]).toEqual([null, null])

        game.redo(2)
        expect([value(game, 2, 1), value(game, 2, 2)]).toEqual([1, 2])
    })

    test('the moves are cancelled from the latest one', () => {
        const game = partial()
        game.setUserValue(2, 1, 1)
        game.setUserValue(2, 2, 2)

        game.undo()

        expect([value(game, 2, 1), value(game, 2, 2)]).toEqual([1, null])
    })

    test('a cell that changes three times comes back to its first value, step by step', () => {
        const game = partial()
        game.setUserValue(2, 1, 1)
        game.setUserValue(2, 1, 2)
        game.setUserValue(2, 1, 3)

        game.undo()
        expect(value(game, 2, 1)).toBe(2)
        game.undo()
        expect(value(game, 2, 1)).toBe(1)
        game.undo()
        expect(value(game, 2, 1)).toBeNull()
    })

    test('clearUserValue is a move: it can be cancelled', () => {
        const game = partial()
        game.setUserValue(2, 1, 1)
        game.clearUserValue(2, 1)

        game.undo()

        expect(value(game, 2, 1)).toBe(1)
    })

    test('writing the same value again is not a move', () => {
        const game = partial()
        game.setUserValue(2, 1, 1)
        game.setUserValue(2, 1, 1)

        game.undo()

        expect(value(game, 2, 1)).toBeNull()
        expect(game.canUndo()).toBe(false)
    })

    test('clearing an empty cell is not a move', () => {
        const game = partial()
        game.clearUserValue(2, 1)

        expect(game.canUndo()).toBe(false)
    })

    test('a value that is refused is not a move', () => {
        const game = partial()

        expect(() => game.setUserValue(0, 0, 2)).toThrow()
        expect(() => game.setUserValue(2, 1, 4)).toThrow()

        expect(game.canUndo()).toBe(false)
    })

    test('undo and redo do not change the displayed values', () => {
        const game = partial()
        const before = game.toPuzzle()
        game.setUserValue(2, 1, 1)
        game.undo()
        game.redo()

        expect(game.toPuzzle()).toEqual(before)
    })
})

describe('history - a new move after an undo', () => {
    test('drops what could be redone', () => {
        const game = partial()
        game.setUserValue(2, 1, 1)
        game.setUserValue(2, 2, 2)

        game.undo()
        expect(game.canRedo()).toBe(true)

        game.setUserValue(2, 2, 3)

        expect(game.canRedo()).toBe(false)
        expect(() => game.redo()).toThrow(RangeError)
    })

    test('keeps what is before: the new move is on top of the older ones', () => {
        const game = partial()
        game.setUserValue(2, 1, 1)
        game.setUserValue(2, 2, 2)
        game.undo()
        game.setUserValue(2, 2, 3)

        game.undo()
        expect([value(game, 2, 1), value(game, 2, 2)]).toEqual([1, null])

        game.undo()
        expect([value(game, 2, 1), value(game, 2, 2)]).toEqual([null, null])
        expect(game.canUndo()).toBe(false)
    })

    test('a move that changes nothing does not drop what could be redone', () => {
        const game = partial()
        game.setUserValue(2, 1, 1)
        game.undo()

        // The cell is already empty: nothing changes.
        game.setUserValue(2, 1, null)

        expect(game.canRedo()).toBe(true)
    })

    test('the refused moves do not drop it either', () => {
        const game = partial()
        game.setUserValue(2, 1, 1)
        game.undo()

        expect(() => game.setUserValue(0, 0, 2)).toThrow()

        expect(game.canRedo()).toBe(true)
    })
})

describe('history - the notes of the player', () => {
    test('a note can be cancelled, and done again', () => {
        const game = partial()
        game.toggleUserCandidate(2, 1, 1)
        expect(mask(game, 2, 1)).toBe(2)

        game.undo()
        expect(mask(game, 2, 1)).toBe(0)

        game.redo()
        expect(mask(game, 2, 1)).toBe(2)
    })

    test('adding two notes, then cancelling them one at a time', () => {
        // The masks are 2 (the value 1), then 6 (the values 1 and 2).
        const game = partial()
        game.toggleUserCandidate(2, 1, 1)
        game.toggleUserCandidate(2, 1, 2)
        expect(mask(game, 2, 1)).toBe(6)

        game.undo()
        expect(mask(game, 2, 1)).toBe(2)

        game.undo()
        expect(mask(game, 2, 1)).toBe(0)
    })

    test('removing a note is a move too', () => {
        const game = partial()
        game.toggleUserCandidate(2, 1, 1)
        game.toggleUserCandidate(2, 1, 1)
        expect(mask(game, 2, 1)).toBe(0)

        game.undo()

        expect(mask(game, 2, 1)).toBe(2)
    })

    test('toggling a note on a cell of the puzzle is refused, and is not a move', () => {
        const game = partial()

        expect(() => game.toggleUserCandidate(0, 0, 2)).toThrow()
        expect(game.canUndo()).toBe(false)
    })

    test('a value and a note on the same cell are two separate changes', () => {
        const game = partial()
        game.setUserValue(2, 1, 1)
        game.toggleUserCandidate(2, 1, 2)

        game.undo()
        expect([value(game, 2, 1), mask(game, 2, 1)]).toEqual([1, 0])

        game.undo()
        expect([value(game, 2, 1), mask(game, 2, 1)]).toEqual([null, 0])

        game.redo(2)
        expect([value(game, 2, 1), mask(game, 2, 1)]).toEqual([1, 4])
    })
})

describe('history - clearAllUserCandidates', () => {
    const withNotes = () => {
        const game = partial()
        game.toggleUserCandidate(2, 1, 1)
        game.toggleUserCandidate(2, 2, 2)
        game.toggleUserCandidate(2, 2, 3)

        return game
    }

    test('is one move: one undo gives back every note', () => {
        const game = withNotes()
        game.clearAllUserCandidates()
        expect([mask(game, 2, 1), mask(game, 2, 2)]).toEqual([0, 0])

        game.undo()

        expect([mask(game, 2, 1), mask(game, 2, 2)]).toEqual([2, 12])
    })

    test('can be done again', () => {
        const game = withNotes()
        game.clearAllUserCandidates()
        game.undo()

        game.redo()

        expect([mask(game, 2, 1), mask(game, 2, 2)]).toEqual([0, 0])
    })

    test('counts for one step: undo(2) cancels it and the move before', () => {
        const game = withNotes()
        game.clearAllUserCandidates()

        game.undo(2)

        // The three toggles are three moves: after the clear and the last toggle, the cell (2,2) has only the value 2.
        expect([mask(game, 2, 1), mask(game, 2, 2)]).toEqual([2, 4])
    })

    test('with no note, it is not a move', () => {
        const game = partial()
        game.clearAllUserCandidates()

        expect(game.canUndo()).toBe(false)
    })

    test('keeps the values of the player', () => {
        const game = partial()
        game.setUserValue(2, 1, 1)
        game.toggleUserCandidate(2, 1, 2)
        game.clearAllUserCandidates()
        game.undo()

        expect([value(game, 2, 1), mask(game, 2, 1)]).toEqual([1, 4])
    })
})

describe('history - clearUserCandidates', () => {
    const withNotes = () => {
        const game = partial()
        game.toggleUserCandidate(2, 1, 1)
        game.toggleUserCandidate(2, 2, 2)
        game.toggleUserCandidate(2, 2, 3)

        return game
    }

    test('is one move: one undo gives back the notes of the cell, and only them', () => {
        const game = withNotes()
        game.clearUserCandidates(2, 2)
        expect([mask(game, 2, 1), mask(game, 2, 2)]).toEqual([2, 0])

        game.undo()

        expect([mask(game, 2, 1), mask(game, 2, 2)]).toEqual([2, 12])
    })

    test('can be done again', () => {
        const game = withNotes()
        game.clearUserCandidates(2, 2)
        game.undo()

        game.redo()

        expect([mask(game, 2, 1), mask(game, 2, 2)]).toEqual([2, 0])
    })

    test('with no note, it is not a move', () => {
        const game = partial()
        game.clearUserCandidates(2, 1)

        expect(game.canUndo()).toBe(false)
    })

    test('keeps the value of the player', () => {
        const game = partial()
        game.setUserValue(2, 1, 1)
        game.toggleUserCandidate(2, 1, 2)
        game.clearUserCandidates(2, 1)
        game.undo()

        expect([value(game, 2, 1), mask(game, 2, 1)]).toEqual([1, 4])
    })
})

describe('history - the number of steps', () => {
    test('undo needs a whole number of moves from 1 to the number of moves', () => {
        const game = partial()
        game.setUserValue(2, 1, 1)
        game.setUserValue(2, 2, 2)

        expect(() => game.undo(0)).toThrow(RangeError)
        expect(() => game.undo(1.5)).toThrow(RangeError)
        expect(() => game.undo(-1)).toThrow(RangeError)
        expect(() => game.undo(3)).toThrow(RangeError)
        expect(() => game.undo(2)).not.toThrow()
    })

    test('a refused undo changes nothing', () => {
        const game = partial()
        game.setUserValue(2, 1, 1)

        expect(() => game.undo(2)).toThrow(RangeError)

        expect(value(game, 2, 1)).toBe(1)
        expect(game.canUndo()).toBe(true)
    })

    test('redo needs a whole number of moves from 1 to the number of cancelled moves', () => {
        const game = partial()
        game.setUserValue(2, 1, 1)
        game.setUserValue(2, 2, 2)
        game.undo(2)

        expect(() => game.redo(0)).toThrow(RangeError)
        expect(() => game.redo(3)).toThrow(RangeError)
        expect(() => game.redo(2)).not.toThrow()
    })

    test('undo and redo can be mixed: the state is always the one of the step', () => {
        const game = partial()
        game.setUserValue(2, 1, 1)
        game.setUserValue(2, 2, 2)
        game.setUserValue(2, 1, 3)

        game.undo(2)
        expect([value(game, 2, 1), value(game, 2, 2)]).toEqual([1, null])

        game.redo()
        expect([value(game, 2, 1), value(game, 2, 2)]).toEqual([1, 2])

        game.undo(2)
        game.redo(2)
        expect([value(game, 2, 1), value(game, 2, 2)]).toEqual([1, 2])

        game.redo()
        expect([value(game, 2, 1), value(game, 2, 2)]).toEqual([3, 2])
        expect(game.canRedo()).toBe(false)
    })
})

describe('history - the limit', () => {
    test('keeps the last 300 moves', () => {
        const game = partial()
        // 400 moves on the same cell: 1, 2, 1, 2...
        for (let i = 0; i < 400; i++) game.setUserValue(2, 1, i % 2 === 0 ? 1 : 2)

        let undone = 0
        while (game.canUndo()) {
            game.undo()
            undone++
        }

        expect(undone).toBe(300)
    })

    test('the oldest moves are the ones that are dropped', () => {
        const game = partial()
        for (let i = 0; i < 400; i++) game.setUserValue(2, 1, i % 2 === 0 ? 1 : 2)

        game.undo(300)

        // The 100 first moves are forgotten: the cell goes back to the value it had before the move 101.
        // The move 101 (index 100) wrote a 1, the cell had a 2 before.
        expect(value(game, 2, 1)).toBe(2)
    })

    test('one clearAllUserCandidates counts for one move', () => {
        const game = partial()
        for (let i = 0; i < 299; i++) game.setUserValue(2, 1, i % 2 === 0 ? 1 : 2)
        game.toggleUserCandidate(2, 2, 1)
        game.clearAllUserCandidates()

        let undone = 0
        while (game.canUndo()) {
            game.undo()
            undone++
        }

        expect(undone).toBe(300)
    })
})

describe('history - when the whole game is replaced', () => {
    const playedGame = () => {
        const game = partial()
        game.setUserValue(2, 1, 1)
        game.toggleUserCandidate(2, 2, 2)
        game.undo()

        // One move can be cancelled, and one can be done again.
        expect(game.canUndo()).toBe(true)
        expect(game.canRedo()).toBe(true)

        return game
    }

    test.each([
        ['emptyGrid', (game: Futoshiki) => game.emptyGrid(4)],
        ['generate', (game: Futoshiki) => game.generate(4, {maxGuesses: 2})],
        ['parse', (game: Futoshiki) => game.parse(text('1 2 3', '     ', '2 3 1', '     ', '3 _ _'))],
        ['fromPuzzle', (game: Futoshiki) => game.fromPuzzle(partial().toPuzzle())],
        ['fromSnapshot', (game: Futoshiki) => game.fromSnapshot(partial().toSnapshot())],
    ])('%s empties the history', (_, replace) => {
        const game = playedGame()

        replace(game)

        expect(game.canUndo()).toBe(false)
        expect(game.canRedo()).toBe(false)
        expect(() => game.undo()).toThrow(RangeError)
        expect(() => game.redo()).toThrow(RangeError)
    })

    test('a game that is restored from a snapshot starts a new history', () => {
        const game = partial()
        game.setUserValue(2, 1, 1)
        const restored = new Futoshiki().fromSnapshot(game.toSnapshot())

        expect(restored.canUndo()).toBe(false)

        restored.setUserValue(2, 2, 2)
        restored.undo()

        // Only the move after the restoration is cancelled: the restored value stays.
        expect(value(restored, 2, 1)).toBe(1)
        expect(value(restored, 2, 2)).toBeNull()
    })

    test('a replacement that is refused keeps the history', () => {
        const game = playedGame()

        expect(() => game.emptyGrid(2)).toThrow(RangeError)
        expect(() => game.generate(10)).toThrow(RangeError)
        expect(() => game.fromPuzzle({rows: 3, cols: 3, givens: [], inequalities: {right: [], bottom: []}})).toThrow()

        expect(game.canUndo()).toBe(true)
        expect(game.canRedo()).toBe(true)
    })
})

describe('history - what is not a move', () => {
    test('the editing of the puzzle is not in the history', () => {
        const game = partial()
        game.setGiven(2, 1, 1)
        game.clearGiven(2, 1)
        game.setSign(0, 0, '<', 'right')

        expect(game.canUndo()).toBe(false)
    })

    test('the checks and the hints are not in the history', () => {
        const game = partial()
        game.validateUserValues()
        game.checkUserValues()
        game.hint()
        game.getSolution()
        game.isSolved()

        expect(game.canUndo()).toBe(false)
    })

    test('the snapshot does not keep the history', () => {
        const game = partial()
        game.setUserValue(2, 1, 1)

        expect(game.toSnapshot()).not.toHaveProperty('history')
        expect(Object.keys(game.toSnapshot()).sort()).toEqual(['id', 'puzzle', 'userCandidates', 'userValues'])
    })
})

describe('history - the contradictions', () => {
    test('are not computed again by undo and redo: the interface decides', () => {
        const game = partial()
        // A 2 in the column of the 2 of the first row: a contradiction.
        game.setUserValue(2, 1, 2)
        game.validateUserValues()
        expect(game.hasContradiction(game.grid[2][1])).toBe(true)

        game.undo()

        // The value is gone, but the flag is still there until the next validation.
        expect(value(game, 2, 1)).toBeNull()
        expect(game.hasContradiction(game.grid[2][1])).toBe(true)

        game.validateUserValues()
        expect(game.hasContradiction(game.grid[2][1])).toBe(false)
    })

    test('the solution does not depend on the moves of the player', () => {
        const game = partial()
        const solution = game.getSolution()
        game.setUserValue(2, 1, 2)
        game.undo()
        game.redo()

        expect(game.getSolution()).toEqual(solution)
    })

    test('isSolved follows undo and redo', () => {
        const game = partial()
        game.setUserValue(2, 1, 1)
        game.setUserValue(2, 2, 2)
        expect(game.isSolved()).toBe(true)

        game.undo()
        expect(game.isSolved()).toBe(false)

        game.redo()
        expect(game.isSolved()).toBe(true)
    })
})
