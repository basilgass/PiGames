import {afterEach, describe, expect, test, vi} from 'vitest'
import {Futoshiki} from "../src/games/futoshiki/futoshiki"
import type {PuzzleEvent, PuzzleGridEvent, PuzzleUserEvent, RecordItem} from "../src/core/types/history.types"

/**
 * The events of a game: onChange(listener) gives back a function that removes the listener.
 *
 *   { type: 'user', source: 'edit' | 'undo' | 'redo', changes }
 *       the values or the notes of the player have changed. `changes` is the net effect: one entry per cell and
 *       per kind ('value' or 'candidate'), from the value before the call to the value after it. The cells that
 *       come back to their first value are not listed, and nothing is sent when no entry is left. The entries
 *       are frozen.
 *   { type: 'grid', size: {rows, cols} }
 *       the whole game has been replaced (emptyGrid, generate, parse, fromPuzzle, fromSnapshot). It is sent once,
 *       when the game is complete and the history is empty.
 *
 *   - a listener is called at once, after the change, and once per call of the method
 *   - a listener that throws does not stop the other ones, nor the game
 *   - the editing of the puzzle (setGiven, clearGiven, setSign) sends nothing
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

/** Listens to a game, and keeps what it receives. */
function listen(game: Futoshiki) {
    const events: PuzzleEvent[] = []
    const stop = game.onChange(event => events.push(event))

    return {events, stop}
}

const userEvent = (event: PuzzleEvent): PuzzleUserEvent => {
    if (event.type !== 'user') throw new Error(`expected a user event, got ${event.type}`)

    return event
}
const gridEvent = (event: PuzzleEvent): PuzzleGridEvent => {
    if (event.type !== 'grid') throw new Error(`expected a grid event, got ${event.type}`)

    return event
}

/** The changes as a short text: "row,col kind prev->next". */
const short = (event: PuzzleEvent): string[] => userEvent(event).changes
    .map(c => `${c.row},${c.col} ${c.kind} ${c.prevValue}->${c.nextValue}`)

afterEach(() => {
    vi.restoreAllMocks()
})

describe('events - onChange', () => {
    test('gives back a function, and the listener is not called when nothing happens', () => {
        const game = partial()
        const listener = vi.fn()

        expect(typeof game.onChange(listener)).toBe('function')
        expect(listener).not.toHaveBeenCalled()
    })

    test('the function removes the listener', () => {
        const game = partial()
        const {events, stop} = listen(game)

        game.setUserValue(2, 1, 1)
        stop()
        game.setUserValue(2, 1, 2)

        expect(events).toHaveLength(1)
    })

    test('the function can be called twice', () => {
        const game = partial()
        const {stop} = listen(game)

        stop()

        expect(() => stop()).not.toThrow()
    })

    test('the same function given twice is registered once', () => {
        const game = partial()
        const listener = vi.fn()
        game.onChange(listener)
        game.onChange(listener)

        game.setUserValue(2, 1, 1)

        expect(listener).toHaveBeenCalledTimes(1)
    })

    test('several listeners receive the event, in the order they were added', () => {
        const game = partial()
        const calls: string[] = []
        game.onChange(() => calls.push('first'))
        game.onChange(() => calls.push('second'))
        game.onChange(() => calls.push('third'))

        game.setUserValue(2, 1, 1)

        expect(calls).toEqual(['first', 'second', 'third'])
    })

    test('a listener that is removed does not stop the others', () => {
        const game = partial()
        const first = listen(game)
        const second = listen(game)
        first.stop()

        game.setUserValue(2, 1, 1)

        expect(first.events).toHaveLength(0)
        expect(second.events).toHaveLength(1)
    })

    test('a listener that removes itself while it is called does not make the next one miss the event', () => {
        const game = partial()
        const calls: string[] = []
        const stop = game.onChange(() => {
            calls.push('first')
            stop()
        })
        game.onChange(() => calls.push('second'))

        game.setUserValue(2, 1, 1)
        game.setUserValue(2, 1, 2)

        expect(calls).toEqual(['first', 'second', 'second'])
    })

    test('a listener that is added while an event is sent does not receive this event', () => {
        const game = partial()
        const late = vi.fn()
        let added = false
        game.onChange(() => {
            if (added) return
            added = true
            game.onChange(late)
        })

        game.setUserValue(2, 1, 1)
        expect(late).not.toHaveBeenCalled()

        game.setUserValue(2, 1, 2)
        expect(late).toHaveBeenCalledTimes(1)
    })

    test('every listener has its own game: two games do not share their listeners', () => {
        const first = partial()
        const second = partial()
        const {events} = listen(first)

        second.setUserValue(2, 1, 1)

        expect(events).toHaveLength(0)
    })
})

describe('events - the moves of the player', () => {
    test('a value is sent as a user event, from the player', () => {
        const game = partial()
        const {events} = listen(game)

        game.setUserValue(2, 1, 1)

        expect(events).toHaveLength(1)
        expect(events[0]).toEqual({
            type: 'user',
            source: 'edit',
            changes: [{row: 2, col: 1, kind: 'value', prevValue: null, nextValue: 1}]
        })
    })

    test('the change of a value gives the old and the new value', () => {
        const game = partial()
        game.setUserValue(2, 1, 1)
        const {events} = listen(game)

        game.setUserValue(2, 1, 2)

        expect(short(events[0])).toEqual(['2,1 value 1->2'])
    })

    test('clearUserValue is sent as a change to null', () => {
        const game = partial()
        game.setUserValue(2, 1, 1)
        const {events} = listen(game)

        game.clearUserValue(2, 1)

        expect(short(events[0])).toEqual(['2,1 value 1->null'])
    })

    test('a note is sent with the masks of the notes', () => {
        const game = partial()
        const {events} = listen(game)

        game.toggleUserCandidate(2, 1, 1)
        game.toggleUserCandidate(2, 1, 2)
        game.toggleUserCandidate(2, 1, 1)

        // The masks: 0, 2 (the value 1), 6 (the values 1 and 2), 4 (the value 2).
        expect(events.map(short)).toEqual([
            ['2,1 candidate 0->2'],
            ['2,1 candidate 2->6'],
            ['2,1 candidate 6->4'],
        ])
    })

    test('the same value again sends nothing', () => {
        const game = partial()
        game.setUserValue(2, 1, 1)
        const {events} = listen(game)

        game.setUserValue(2, 1, 1)
        game.clearUserValue(2, 2)

        expect(events).toHaveLength(0)
    })

    test('a move that is refused sends nothing', () => {
        const game = partial()
        const {events} = listen(game)

        expect(() => game.setUserValue(0, 0, 2)).toThrow()
        expect(() => game.setUserValue(2, 1, 4)).toThrow()
        expect(() => game.toggleUserCandidate(0, 0, 2)).toThrow()

        expect(events).toHaveLength(0)
    })

    test('clearAllUserCandidates sends one event with the cells that had notes', () => {
        const game = partial()
        game.toggleUserCandidate(2, 1, 1)
        game.toggleUserCandidate(2, 2, 2)
        const {events} = listen(game)

        game.clearAllUserCandidates()

        expect(events).toHaveLength(1)
        expect(userEvent(events[0]).source).toBe('edit')
        expect(short(events[0])).toEqual(['2,1 candidate 2->0', '2,2 candidate 4->0'])
    })

    test('clearAllUserCandidates sends nothing when there is no note', () => {
        const game = partial()
        const {events} = listen(game)

        game.clearAllUserCandidates()

        expect(events).toHaveLength(0)
    })

    test('clearUserCandidates sends one event for the cell', () => {
        const game = partial()
        game.toggleUserCandidate(2, 1, 1)
        game.toggleUserCandidate(2, 2, 2)
        const {events} = listen(game)

        game.clearUserCandidates(2, 1)

        expect(events).toHaveLength(1)
        expect(userEvent(events[0]).source).toBe('edit')
        expect(short(events[0])).toEqual(['2,1 candidate 2->0'])
    })

    test('clearUserCandidates sends nothing when the cell has no note', () => {
        const game = partial()
        game.toggleUserCandidate(2, 2, 2)
        const {events} = listen(game)

        game.clearUserCandidates(2, 1)

        expect(events).toHaveLength(0)
    })

    test('clearUserCandidates sends nothing when the cell is refused', () => {
        const game = partial()
        const {events} = listen(game)

        expect(() => game.clearUserCandidates(3, 0)).toThrow()

        expect(events).toHaveLength(0)
    })

    test('the editing of the puzzle sends nothing', () => {
        const game = partial()
        const {events} = listen(game)

        game.setGiven(2, 1, 1)
        game.clearGiven(2, 1)
        game.setSign(0, 0, '<', 'right')

        expect(events).toHaveLength(0)
    })

    test('the checks, the solution and the hints send nothing', () => {
        const game = partial()
        const {events} = listen(game)

        game.validateUserValues()
        game.checkUserValues()
        game.getSolution()
        game.hasUniqueSolution()
        game.isSolved()
        game.hint()
        game.share()
        game.toSnapshot()

        expect(events).toHaveLength(0)
    })
})

describe('events - undo and redo', () => {
    test('undo is sent as a user event from undo, with the values going back', () => {
        const game = partial()
        game.setUserValue(2, 1, 1)
        const {events} = listen(game)

        game.undo()

        expect(events).toHaveLength(1)
        expect(events[0]).toEqual({
            type: 'user',
            source: 'undo',
            changes: [{row: 2, col: 1, kind: 'value', prevValue: 1, nextValue: null}]
        })
    })

    test('redo is sent as a user event from redo, with the values going forward', () => {
        const game = partial()
        game.setUserValue(2, 1, 1)
        game.undo()
        const {events} = listen(game)

        game.redo()

        expect(events[0]).toEqual({
            type: 'user',
            source: 'redo',
            changes: [{row: 2, col: 1, kind: 'value', prevValue: null, nextValue: 1}]
        })
    })

    test('undo(3) sends one event, not three', () => {
        const game = partial()
        game.setUserValue(2, 1, 1)
        game.setUserValue(2, 2, 2)
        game.toggleUserCandidate(2, 1, 3)
        const {events} = listen(game)

        game.undo(3)

        expect(events).toHaveLength(1)
        expect(short(events[0]).sort()).toEqual(['2,1 candidate 8->0', '2,1 value 1->null', '2,2 value 2->null'])
    })

    test('redo(2) sends one event too', () => {
        const game = partial()
        game.setUserValue(2, 1, 1)
        game.setUserValue(2, 2, 2)
        game.undo(2)
        const {events} = listen(game)

        game.redo(2)

        expect(events).toHaveLength(1)
        expect(short(events[0])).toEqual(['2,1 value null->1', '2,2 value null->2'])
    })

    test('a cell that changes several times gives one entry: the net change', () => {
        const game = partial()
        game.setUserValue(2, 1, 1)
        game.setUserValue(2, 1, 2)
        game.setUserValue(2, 1, 3)
        const {events} = listen(game)

        game.undo(3)
        game.redo(3)

        expect(events.map(short)).toEqual([['2,1 value 3->null'], ['2,1 value null->3']])
    })

    test('undo(2) of a cell that went empty, 1, 2 gives 2->null', () => {
        const game = partial()
        game.setUserValue(2, 1, 1)
        game.setUserValue(2, 1, 2)
        const {events} = listen(game)

        game.undo(2)

        expect(short(events[0])).toEqual(['2,1 value 2->null'])
    })

    test('a cell that is back to its first value sends nothing', () => {
        const game = partial()
        game.setUserValue(2, 1, 1)
        game.setUserValue(2, 1, null)
        const {events} = listen(game)

        game.undo(2)

        expect(events).toHaveLength(0)
        expect(value(game)).toBeNull()
    })

    test('only the cells that really changed are listed', () => {
        const game = partial()
        game.setUserValue(2, 1, 1)
        game.setUserValue(2, 1, null)
        game.setUserValue(2, 2, 2)
        const {events} = listen(game)

        game.undo(3)

        // The cell (2,1) is back to empty after the three moves: only the cell (2,2) changed.
        expect(short(events[0])).toEqual(['2,2 value 2->null'])
    })

    test('a value and the notes of the same cell are two entries, with their own values', () => {
        const game = partial()
        game.setUserValue(2, 1, 1)
        game.toggleUserCandidate(2, 1, 2)
        const {events} = listen(game)

        game.undo(2)
        game.redo(2)

        expect(events.map(short)).toEqual([
            ['2,1 candidate 4->0', '2,1 value 1->null'],
            ['2,1 value null->1', '2,1 candidate 0->4'],
        ])
    })

    test('the effect of an undo is the opposite of the effect of the move', () => {
        const game = partial()
        const {events} = listen(game)

        game.setUserValue(2, 1, 1)
        game.undo()

        const [move, undo] = events.map(event => userEvent(event).changes[0])
        expect({prev: undo.prevValue, next: undo.nextValue}).toEqual({prev: move.nextValue, next: move.prevValue})
    })

    test('undo and redo that are refused send nothing', () => {
        const game = partial()
        const {events} = listen(game)

        expect(() => game.undo()).toThrow(RangeError)
        expect(() => game.redo()).toThrow(RangeError)

        expect(events).toHaveLength(0)
    })

    // Reads the value of the cell (2,1) of the game that is used by the test above.
    function value(game: Futoshiki) {
        return game.grid[2][1].userValue
    }
})

describe('events - the state that the listener sees', () => {
    test('the change is already made when the listener is called', () => {
        const game = partial()
        const seen: (number | null)[] = []
        game.onChange(() => seen.push(game.grid[2][1].userValue))

        game.setUserValue(2, 1, 1)
        game.setUserValue(2, 1, 2)
        game.undo()
        game.redo()

        expect(seen).toEqual([1, 2, 1, 2])
    })

    test('the notes are already changed too', () => {
        const game = partial()
        const seen: number[][] = []
        game.onChange(() => seen.push(game.getUserCandidates(2, 1)))

        game.toggleUserCandidate(2, 1, 1)
        game.toggleUserCandidate(2, 1, 3)
        game.clearAllUserCandidates()

        expect(seen).toEqual([[1], [1, 3], []])
    })

    test('canUndo and canRedo are already up to date in the listener', () => {
        const game = partial()
        const seen: [boolean, boolean][] = []
        game.onChange(() => seen.push([game.canUndo(), game.canRedo()]))

        game.setUserValue(2, 1, 1)   // a move
        game.undo()                  // everything is cancelled
        game.redo()                  // everything is done again

        expect(seen).toEqual([[true, false], [false, true], [true, false]])
    })

    test('the listener of a move sees the history with this move', () => {
        const game = partial()
        let undoable = false
        game.onChange(() => {
            undoable = game.canUndo()
        })

        game.setUserValue(2, 1, 1)

        expect(undoable).toBe(true)
    })
})

describe('events - the changes cannot be altered', () => {
    test('the list and its entries are frozen, for every source', () => {
        const game = partial()
        const {events} = listen(game)

        game.setUserValue(2, 1, 1)
        game.setUserValue(2, 1, 2)
        game.undo(2)
        game.redo(2)

        expect(events).toHaveLength(4)
        for (const event of events) {
            const changes = userEvent(event).changes

            expect(Object.isFrozen(changes)).toBe(true)
            expect(changes.every(change => Object.isFrozen(change))).toBe(true)
        }
    })

    test('a listener that tries to change the list or an entry gets an error', () => {
        const game = partial()
        const {events} = listen(game)
        game.setUserValue(2, 1, 1)
        const changes = userEvent(events[0]).changes as RecordItem[]

        expect(() => changes.push({row: 0, col: 0, kind: 'value', prevValue: null, nextValue: 5})).toThrow(TypeError)
        expect(() => {
            changes[0].nextValue = 9
        }).toThrow(TypeError)
        expect(() => {
            changes[0].row = 0
        }).toThrow(TypeError)
    })

    test('what a listener does to the event does not reach the other listeners', () => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined)
        const game = partial()
        game.onChange(event => {
            const changes = userEvent(event).changes as RecordItem[]
            changes[0].nextValue = 9
            changes.push({row: 0, col: 0, kind: 'value', prevValue: null, nextValue: 5})
        })
        const {events} = listen(game)

        game.setUserValue(2, 1, 1)

        expect(short(events[0])).toEqual(['2,1 value null->1'])
    })

    test('what a listener does to the event does not reach the history', () => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined)
        const game = partial()
        game.onChange(event => {
            for (const change of userEvent(event).changes) (change as RecordItem).prevValue = 3
        })

        game.setUserValue(2, 1, 1)
        game.undo()
        game.redo()
        game.undo()

        expect(game.grid[2][1].userValue).toBeNull()
    })

    test('each listener has its own event object', () => {
        const game = partial()
        const first = listen(game)
        const second = listen(game)

        game.setUserValue(2, 1, 1)

        expect(first.events[0]).toEqual(second.events[0])
        expect(first.events[0]).not.toBe(second.events[0])
    })
})

describe('events - a listener that fails', () => {
    test('does not stop the other listeners, and the error is written', () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
        const game = partial()
        const failure = new Error('the listener is broken')
        game.onChange(() => {
            throw failure
        })
        const {events} = listen(game)

        game.setUserValue(2, 1, 1)

        expect(events).toHaveLength(1)
        expect(error).toHaveBeenCalledWith(failure)
    })

    test('does not stop the game: the move is made and kept', () => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined)
        const game = partial()
        game.onChange(() => {
            throw new Error('broken')
        })

        expect(() => game.setUserValue(2, 1, 1)).not.toThrow()

        expect(game.grid[2][1].userValue).toBe(1)
        expect(game.canUndo()).toBe(true)
    })

    test('does not stop undo and redo', () => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined)
        const game = partial()
        game.setUserValue(2, 1, 1)
        game.onChange(() => {
            throw new Error('broken')
        })

        expect(() => game.undo()).not.toThrow()
        expect(() => game.redo()).not.toThrow()
        expect(game.grid[2][1].userValue).toBe(1)
    })

    test('does not stop the replacement of the game', () => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined)
        const game = partial()
        game.onChange(() => {
            throw new Error('broken')
        })

        expect(() => game.emptyGrid(4)).not.toThrow()
        expect(game.getSize()).toEqual({rows: 4, cols: 4})
    })

    test('every failure is written', () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
        const game = partial()
        game.onChange(() => {
            throw new Error('first')
        })
        game.onChange(() => {
            throw new Error('second')
        })

        game.setUserValue(2, 1, 1)

        expect(error).toHaveBeenCalledTimes(2)
    })
})

describe('events - the whole game is replaced', () => {
    test('emptyGrid sends one grid event, with the size', () => {
        const game = new Futoshiki()
        const {events} = listen(game)

        game.emptyGrid(4)

        expect(events).toEqual([{type: 'grid', size: {rows: 4, cols: 4}}])
    })

    test('generate sends one grid event, when the puzzle is complete', () => {
        const game = new Futoshiki()
        const seen: boolean[] = []
        const {events} = listen(game)
        game.onChange(() => seen.push(game.hasUniqueSolution()))

        game.generate(4, {maxGuesses: 2})

        expect(events).toEqual([{type: 'grid', size: {rows: 4, cols: 4}}])
        // An empty grid has many solutions: a unique one means that the clues were already in place.
        expect(seen).toEqual([true])
    })

    test('generate does not send the events of the clues that it puts and removes', () => {
        const game = new Futoshiki()
        const {events} = listen(game)

        game.generate(5, {maxGuesses: 2})

        expect(events).toHaveLength(1)
    })

    test('parse sends one grid event, with the solution already known', () => {
        const game = new Futoshiki()
        const solutions: (number[][] | null)[] = []
        const {events} = listen(game)
        game.onChange(() => solutions.push(game.getSolution()))

        game.parse(text('1 2 3', '     ', '2 3 1', '     ', '3 _ _'))

        expect(events).toEqual([{type: 'grid', size: {rows: 3, cols: 3}}])
        expect(solutions).toEqual([[[1, 2, 3], [2, 3, 1], [3, 1, 2]]])
    })

    test('parse reads the whole text before it sends the event', () => {
        const game = new Futoshiki()
        const seen: string[] = []
        game.onChange(() => seen.push(game.share()))

        game.parse(text('1 2 3', '     ', '2 3 1', '     ', '3 _ _'))

        expect(seen).toEqual([text('1 2 3', '     ', '2 3 1', '     ', '3 _ _')])
    })

    test('fromPuzzle sends one grid event, with the puzzle in place', () => {
        const source = partial()
        const game = new Futoshiki()
        const seen: string[] = []
        const {events} = listen(game)
        game.onChange(() => seen.push(game.share()))

        game.fromPuzzle(source.toPuzzle())

        expect(events).toEqual([{type: 'grid', size: {rows: 3, cols: 3}}])
        expect(seen).toEqual([source.share()])
    })

    test('fromSnapshot sends one grid event, with the moves and the contradictions already in place', () => {
        // A 2 in the column of the 2 of the first row: a contradiction.
        const source = partial()
        source.setUserValue(2, 1, 2)
        source.toggleUserCandidate(2, 2, 1)

        const game = new Futoshiki()
        const seen: unknown[] = []
        const {events} = listen(game)
        game.onChange(() => seen.push({
            value: game.grid[2][1].userValue,
            notes: game.getUserCandidates(2, 2),
            contradiction: game.hasContradiction(game.grid[2][1]),
            canUndo: game.canUndo()
        }))

        game.fromSnapshot(source.toSnapshot())

        expect(events).toEqual([{type: 'grid', size: {rows: 3, cols: 3}}])
        expect(seen).toEqual([{value: 2, notes: [1], contradiction: true, canUndo: false}])
    })

    test('the history is already empty when the listener is called', () => {
        const game = partial()
        game.setUserValue(2, 1, 1)
        const seen: boolean[] = []
        game.onChange(() => seen.push(game.canUndo()))

        game.emptyGrid(3)
        game.generate(4, {maxGuesses: 2})

        expect(seen).toEqual([false, false])
    })

    test('the grid of the game is a new array: the listener has to read it again', () => {
        const game = partial()
        const before = game.grid
        let after: unknown = null
        game.onChange(event => {
            if (event.type === 'grid') after = game.grid
        })

        game.emptyGrid(3)

        expect(after).toBe(game.grid)
        expect(after).not.toBe(before)
    })

    test('the grid event carries the size of the new grid', () => {
        const game = partial()
        const {events} = listen(game)

        game.generate(6, {maxGuesses: 2})
        game.emptyGrid(4)

        expect(events.map(event => gridEvent(event).size)).toEqual([{rows: 6, cols: 6}, {rows: 4, cols: 4}])
    })
})

describe('events - a replacement that fails', () => {
    test('generate with a wrong size sends nothing', () => {
        const game = partial()
        const {events} = listen(game)

        expect(() => game.generate(2)).toThrow(RangeError)
        expect(() => game.generate(10)).toThrow(RangeError)

        expect(events).toHaveLength(0)
    })

    test('emptyGrid with a wrong size sends nothing, and keeps the game', () => {
        const game = partial()
        game.setUserValue(2, 1, 1)
        const {events} = listen(game)

        expect(() => game.emptyGrid(2)).toThrow(RangeError)

        expect(events).toHaveLength(0)
        expect(game.getSize()).toEqual({rows: 3, cols: 3})
        expect(game.grid[2][1].userValue).toBe(1)
    })

    test('fromPuzzle with a wrong puzzle sends nothing, and keeps the game', () => {
        const game = partial()
        const {events} = listen(game)
        const wrong = partial().toPuzzle()
        wrong.givens[0][0] = 12

        expect(() => game.fromPuzzle(wrong)).toThrow()

        expect(events).toHaveLength(0)
        expect(game.share()).toBe(partial().share())
    })

    test('fromSnapshot with a wrong snapshot sends nothing, and keeps the game', () => {
        const game = partial()
        game.setUserValue(2, 1, 1)
        const {events} = listen(game)
        const wrong = partial().toSnapshot()
        wrong.userValues[0][0] = 2

        expect(() => game.fromSnapshot(wrong)).toThrow()

        expect(events).toHaveLength(0)
        expect(game.grid[2][1].userValue).toBe(1)
    })

    test('parse with a wrong text sends nothing', () => {
        const game = partial()
        const {events} = listen(game)

        expect(() => game.parse(text('1 2 x', '     ', '2 3 1', '     ', '3 _ _'))).toThrow(/Line 1, column 5/)

        expect(events).toHaveLength(0)
    })

    test('the listeners still work after a replacement that failed', () => {
        const game = partial()
        const {events} = listen(game)
        expect(() => game.emptyGrid(2)).toThrow()

        game.setUserValue(2, 1, 1)

        expect(events).toHaveLength(1)
    })
})

describe('events - without listener', () => {
    test('the game works the same', () => {
        const game = partial()

        game.setUserValue(2, 1, 1)
        game.toggleUserCandidate(2, 1, 2)
        game.clearAllUserCandidates()
        game.undo(2)
        game.redo()

        expect(game.grid[2][1].userValue).toBe(1)
        expect(game.canUndo()).toBe(true)
        expect(game.canRedo()).toBe(true)
    })

    test('the game works the same after the last listener is removed', () => {
        const game = partial()
        const {stop} = listen(game)
        stop()

        game.setUserValue(2, 1, 1)
        game.undo()

        expect(game.grid[2][1].userValue).toBeNull()
    })

    test('the listeners can be added after some moves: they only receive what comes next', () => {
        const game = partial()
        game.setUserValue(2, 1, 1)
        const {events} = listen(game)

        game.undo()

        expect(events).toHaveLength(1)
        expect(userEvent(events[0]).source).toBe('undo')
    })
})
