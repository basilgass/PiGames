import {describe, expect, test} from 'vitest'
import {withPosition} from "../src/core/game.errors"

/** The error that a function throws. */
function thrown(run: () => unknown): Error {
    try {
        run()
    } catch (e) {
        return e as Error
    }
    throw new Error('did not throw')
}

describe('withPosition', () => {
    test('gives what the reading gives', () => {
        expect(withPosition(0, 0, () => 42)).toBe(42)
        expect(withPosition(3, 2, () => 'a')).toBe('a')
    })

    test('gives null and undefined as they are', () => {
        expect(withPosition(0, 0, () => null)).toBeNull()
        expect(withPosition(0, 0, () => undefined)).toBeUndefined()
    })

    test('calls the reading once', () => {
        let calls = 0

        withPosition(1, 1, () => ++calls)

        expect(calls).toBe(1)
    })

    test('the position starts at 1 in the message', () => {
        const error = thrown(() => withPosition(0, 0, () => {
            throw new Error('bad value')
        }))

        expect(error.message).toBe('Line 1, column 1 : bad value')
    })

    test('the line and the column are not swapped', () => {
        const error = thrown(() => withPosition(2, 5, () => {
            throw new Error('bad value')
        }))

        expect(error.message).toBe('Line 3, column 6 : bad value')
    })

    test('the original error is the cause', () => {
        const original = new RangeError('out of range')

        const error = thrown(() => withPosition(4, 1, () => {
            throw original
        }))

        expect(error.cause).toBe(original)
    })

    test('the error that is given is an Error, whatever the original one', () => {
        const error = thrown(() => withPosition(0, 0, () => {
            throw new RangeError('out of range')
        }))

        expect(error).toBeInstanceOf(Error)
        expect(error).not.toBeInstanceOf(RangeError)
    })

    test('a text that is thrown is written in the message and kept as the cause', () => {
        const error = thrown(() => withPosition(1, 2, () => {
            throw 'plain text'
        }))

        expect(error.message).toBe('Line 2, column 3 : plain text')
        expect(error.cause).toBe('plain text')
    })

    test('a value that is not an Error is written as a text', () => {
        const error = thrown(() => withPosition(0, 0, () => {
            throw 12
        }))

        expect(error.message).toBe('Line 1, column 1 : 12')
        expect(error.cause).toBe(12)
    })

    test('an empty message gives the position and nothing else', () => {
        const error = thrown(() => withPosition(0, 0, () => {
            throw new Error('')
        }))

        expect(error.message).toBe('Line 1, column 1 : ')
    })

    test('the position is the one of the cell that fails, in a loop', () => {
        const values = ['1', '2', 'x', '4']

        const error = thrown(() => values.map((value, col) => withPosition(1, col, () => {
            if (Number.isNaN(+value)) throw new Error(`Invalid value: ${value}`)
            return +value
        })))

        expect(error.message).toBe('Line 2, column 3 : Invalid value: x')
    })

    test('an error that already has a position is wrapped again', () => {
        const inner = thrown(() => withPosition(0, 0, () => {
            throw new Error('bad')
        }))

        const error = thrown(() => withPosition(2, 2, () => {
            throw inner
        }))

        expect(error.message).toBe('Line 3, column 3 : Line 1, column 1 : bad')
        expect(error.cause).toBe(inner)
    })
})
