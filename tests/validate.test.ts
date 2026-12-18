import {describe, expect, test} from 'vitest'
import {validateCoordinates, validateInteger, validateSize} from "../src/helpers/validate"

describe('validateInteger', () => {
    test('gives the value back when it is in the range, bounds included', () => {
        expect(validateInteger(3, 0, 5, 'n')).toBe(3)
        expect(validateInteger(0, 0, 5, 'n')).toBe(0)
        expect(validateInteger(5, 0, 5, 'n')).toBe(5)
    })

    test.each([-1, 6, 2.5, NaN, Infinity])('throws a RangeError for %s', (value) => {
        expect(() => validateInteger(value, 0, 5, 'n')).toThrow(RangeError)
    })

    test('the message names the parameter and the range', () => {
        expect(() => validateInteger(9, 1, 4, 'attempts')).toThrow('attempts must be an integer between 1 and 4.')
    })
})

describe('validateSize', () => {
    test('gives the size back when it is in the range, bounds included', () => {
        expect(validateSize(4, 4, 20)).toBe(4)
        expect(validateSize(20, 4, 20)).toBe(20)
    })

    test.each([3, 21, 5.5])('throws a RangeError for %s', (size) => {
        expect(() => validateSize(size, 4, 20)).toThrow(RangeError)
    })
})

describe('validateCoordinates', () => {
    const size = {rows: 2, cols: 4}

    test.each([
        [0, 0], [0, 3], [1, 0], [1, 3]
    ])('accepts the cell (%i, %i) of a 2 x 4 grid', (row, col) => {
        expect(() => validateCoordinates(size, row, col)).not.toThrow()
    })

    test('the row is checked against the rows, and the column against the columns', () => {
        // Row 2 exists in a grid of 4 rows but not of 2; column 3 exists in a grid of 4 columns but not of 2.
        expect(() => validateCoordinates(size, 2, 0)).toThrow(/row/)
        expect(() => validateCoordinates(size, 0, 4)).toThrow(/col/)
        expect(() => validateCoordinates({rows: 4, cols: 2}, 0, 3)).toThrow(/col/)
        expect(() => validateCoordinates({rows: 4, cols: 2}, 3, 1)).not.toThrow()
    })

    test.each([
        [-1, 0], [0, -1], [2, 0], [0, 4], [1.5, 0], [0, NaN]
    ])('throws a RangeError for the cell (%s, %s)', (row, col) => {
        expect(() => validateCoordinates(size, row, col)).toThrow(RangeError)
    })

    test('a grid without cells has no valid coordinate', () => {
        expect(() => validateCoordinates({rows: 0, cols: 0}, 0, 0)).toThrow(RangeError)
    })
})
