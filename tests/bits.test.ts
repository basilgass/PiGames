import {describe, expect, test, vi} from 'vitest'
import {bits} from "../src/helpers/bits"

const {
    above, add, below, bit, complement, count, difference, full, has, highest, intersection, isSingle, lowest, remove, single, union, values
} = bits

/**
 * The expected results are computed with arrays and arithmetic only, never with bit operators:
 * the tests must not rely on the very tricks they are checking.
 */
const maskOf = (...list: number[]): number => list.reduce((mask, value) => mask + 2 ** value, 0)
const range = (from: number, to: number): number[] => Array.from({length: Math.max(0, to - from + 1)}, (_, i) => from + i)

// Every subset of {1..9}: 512 masks, as a list of values.
const subsets: number[][] = Array.from({length: 512}, (_, n) => range(1, 9).filter(value => Math.floor(n / 2 ** (value - 1)) % 2 === 1))

describe('bit', () => {
    test.each([
        [1, 0b10],
        [2, 0b100],
        [3, 0b1000],
        [9, 0b1000000000]
    ])('bit(%i) = %i', (value, expected) => {
        expect(bit(value)).toBe(expected)
    })

    test('stays positive up to the value 30', () => {
        expect(bit(30)).toBe(2 ** 30)
        expect(bit(30)).toBeGreaterThan(0)
    })
})

describe('has', () => {
    test('finds the values that are in the set', () => {
        expect(has(0b1010, 1)).toBe(true)
        expect(has(0b1010, 3)).toBe(true)
    })

    test('does not find the values that are not in the set', () => {
        expect(has(0b1010, 2)).toBe(false)
        expect(has(0b1010, 4)).toBe(false)
    })

    test('nothing is in an empty set', () => {
        for (const value of range(1, 30)) expect(has(0, value)).toBe(false)
    })

    test('works up to the value 30', () => {
        expect(has(bit(30), 30)).toBe(true)
        expect(has(bit(30), 29)).toBe(false)
    })

    test('agrees with the list of values, for every subset of 1..9', () => {
        for (const list of subsets) {
            const mask = maskOf(...list)
            for (const value of range(1, 9)) expect(has(mask, value)).toBe(list.includes(value))
        }
    })
})

describe('add', () => {
    test('adds a value', () => {
        expect(add(0, 2)).toBe(0b100)
        expect(add(0b1010, 2)).toBe(0b1110)
    })

    test('leaves the set unchanged when the value is already in it', () => {
        expect(add(0b1010, 3)).toBe(0b1010)
        expect(add(0b1010, 1)).toBe(0b1010)
    })

    test('works up to the value 30', () => {
        expect(add(0, 30)).toBe(2 ** 30)
    })

    test('the result contains the value, for every subset of 1..9', () => {
        for (const list of subsets) {
            for (const value of range(1, 9)) {
                expect(add(maskOf(...list), value)).toBe(maskOf(...new Set([...list, value])))
            }
        }
    })
})

describe('remove', () => {
    test('removes a value', () => {
        expect(remove(0b1110, 2)).toBe(0b1010)
        expect(remove(0b1010, 3)).toBe(0b10)
    })

    test('leaves the set unchanged when the value is not in it', () => {
        expect(remove(0b1010, 2)).toBe(0b1010)
        expect(remove(0, 1)).toBe(0)
    })

    test('removing the last value gives the empty set', () => {
        expect(remove(bit(5), 5)).toBe(0)
    })

    test('works up to the value 30', () => {
        expect(remove(full(30), 30)).toBe(full(29))
    })

    test('the result no longer contains the value, for every subset of 1..9', () => {
        for (const list of subsets) {
            for (const value of range(1, 9)) {
                expect(remove(maskOf(...list), value)).toBe(maskOf(...list.filter(v => v !== value)))
            }
        }
    })
})

describe('full', () => {
    test.each([
        [0, 0],
        [1, 0b10],
        [3, 0b1110],
        [4, 0b11110],
        [9, 0b1111111110]
    ])('full(%i) = %i', (size, expected) => {
        expect(full(size)).toBe(expected)
    })

    test('stays positive up to the size 30', () => {
        expect(full(30)).toBe(2 ** 31 - 2)
        expect(full(30)).toBeGreaterThan(0)
    })

    test('contains exactly the values 1..size', () => {
        for (const size of range(0, 30)) {
            expect(count(full(size))).toBe(size)
        }
    })
})

describe('count', () => {
    test('counts the values', () => {
        expect(count(0)).toBe(0)
        expect(count(0b1010)).toBe(2)
        expect(count(0b1110)).toBe(3)
        expect(count(full(9))).toBe(9)
    })

    test('works up to the value 30', () => {
        expect(count(full(30))).toBe(30)
        expect(count(bit(30))).toBe(1)
    })

    test('agrees with the list of values, for every subset of 1..9', () => {
        for (const list of subsets) expect(count(maskOf(...list))).toBe(list.length)
    })
})

describe('isSingle', () => {
    test('an empty set is not single', () => {
        expect(isSingle(0)).toBe(false)
    })

    test('a set of one value is single', () => {
        for (const value of range(1, 30)) expect(isSingle(bit(value))).toBe(true)
    })

    test('a set of several values is not single', () => {
        expect(isSingle(0b1010)).toBe(false)
        expect(isSingle(full(30))).toBe(false)
    })

    test('agrees with the list of values, for every subset of 1..9', () => {
        for (const list of subsets) expect(isSingle(maskOf(...list))).toBe(list.length === 1)
    })
})

describe('lowest', () => {
    test('is null for an empty set', () => {
        expect(lowest(0)).toBeNull()
    })

    test('tells the set {0} from the empty set', () => {
        expect(lowest(0b1)).toBe(0)
        expect(lowest(0b11)).toBe(0)
        expect(lowest(0)).not.toBe(0)
    })

    test('finds the smallest value', () => {
        expect(lowest(0b11000)).toBe(3)
        expect(lowest(0b1010)).toBe(1)
        expect(lowest(bit(30))).toBe(30)
    })

    test('agrees with the list of values, for every subset of 1..9', () => {
        for (const list of subsets) expect(lowest(maskOf(...list))).toBe(list.length === 0 ? null : Math.min(...list))
    })
})

describe('highest', () => {
    test('is null for an empty set', () => {
        expect(highest(0)).toBeNull()
    })

    test('tells the set {0} from the empty set', () => {
        expect(highest(0b1)).toBe(0)
        expect(highest(0b11)).toBe(1)
    })

    test('finds the greatest value', () => {
        expect(highest(0b11000)).toBe(4)
        expect(highest(0b1010)).toBe(3)
        expect(highest(bit(30))).toBe(30)
        expect(highest(full(30))).toBe(30)
    })

    test('agrees with the list of values, for every subset of 1..9', () => {
        for (const list of subsets) expect(highest(maskOf(...list))).toBe(list.length === 0 ? null : Math.max(...list))
    })
})

describe('single', () => {
    test('gives the only value of the set', () => {
        expect(single(0b10)).toBe(1)
        expect(single(0b1000)).toBe(3)
        expect(single(bit(30))).toBe(30)
    })

    test('gives 0 for the set {0}', () => {
        expect(single(0b1)).toBe(0)
    })

    test('throws for an empty set', () => {
        expect(() => single(0)).toThrow(RangeError)
    })

    test('throws for a set of several values', () => {
        expect(() => single(0b1010)).toThrow(RangeError)
        expect(() => single(0b11)).toThrow(RangeError)
    })

    test('agrees with the list of values, for every set of one value', () => {
        for (let value = 0; value <= 30; value++) expect(single(bit(value))).toBe(value)
    })
})

describe('below', () => {
    test.each([
        [1, 0],
        [2, 0b10],
        [4, 0b1110]
    ])('below(%i) = %i', (value, expected) => {
        expect(below(value)).toBe(expected)
    })

    test('contains every value lower than the given one', () => {
        for (const value of range(1, 30)) expect(below(value)).toBe(maskOf(...range(1, value - 1)))
    })
})

describe('above', () => {
    test.each([
        [4, 4, 0],
        [2, 4, 0b11000],
        [1, 4, 0b11100]
    ])('above(%i, %i) = %i', (value, size, expected) => {
        expect(above(value, size)).toBe(expected)
    })

    test('contains every value greater than the given one, up to the size', () => {
        for (const size of range(1, 30)) {
            for (const value of range(1, size)) expect(above(value, size)).toBe(maskOf(...range(value + 1, size)))
        }
    })

    test('stays positive up to the size 30', () => {
        expect(above(1, 30)).toBe(2 ** 31 - 2 - 2)
        expect(above(1, 30)).toBeGreaterThan(0)
    })
})

describe('below and above', () => {
    test('split the values around one value, with no overlap', () => {
        for (const size of range(1, 12)) {
            for (const value of range(1, size)) {
                const lower = below(value)
                const upper = above(value, size)

                expect(lower + bit(value) + upper).toBe(full(size))
                expect(has(lower, value)).toBe(false)
                expect(has(upper, value)).toBe(false)
                expect(count(lower) + count(upper)).toBe(size - 1)
            }
        }
    })
})

describe('values', () => {
    test('is empty for an empty set', () => {
        expect(values(0)).toEqual([])
    })

    test('lists the values in ascending order', () => {
        expect(values(0b1010)).toEqual([1, 3])
        expect(values(0b1110)).toEqual([1, 2, 3])
        expect(values(full(9))).toEqual(range(1, 9))
        expect(values(bit(30))).toEqual([30])
    })

    test('gives back the list of values, for every subset of 1..9', () => {
        for (const list of subsets) expect(values(maskOf(...list))).toEqual(list)
    })
})

// Every pair of subsets of {1..6}: 64 x 64 = 4096 pairs, as lists of values.
const smallSubsets: number[][] = subsets.filter(list => list.every(value => value <= 6))
const pairs: [number[], number[]][] = smallSubsets.flatMap(a => smallSubsets.map(b => [a, b] as [number[], number[]]))
const unique = (list: number[]): number[] => [...new Set(list)]

describe('union', () => {
    test.each([
        [0b1010, 0b0100, 0b1110],
        [0b1010, 0b1010, 0b1010],
        [0b1010, 0, 0b1010],
        [0, 0, 0]
    ])('union(%i, %i) = %i', (a, b, expected) => {
        expect(union(a, b)).toBe(expected)
    })

    test('works up to the value 30', () => {
        expect(union(bit(30), bit(29))).toBe(2 ** 30 + 2 ** 29)
        expect(union(full(29), bit(30))).toBe(full(30))
    })

    test('agrees with the lists of values, for every pair of subsets of 1..6', () => {
        for (const [a, b] of pairs) expect(union(maskOf(...a), maskOf(...b))).toBe(maskOf(...unique([...a, ...b])))
    })

    test('does not depend on the order', () => {
        for (const [a, b] of pairs) expect(union(maskOf(...a), maskOf(...b))).toBe(union(maskOf(...b), maskOf(...a)))
    })
})

describe('intersection', () => {
    test.each([
        [0b1110, 0b11100, 0b1100],
        [0b1010, 0b0100, 0],
        [0b1010, 0b1010, 0b1010],
        [0b1010, 0, 0]
    ])('intersection(%i, %i) = %i', (a, b, expected) => {
        expect(intersection(a, b)).toBe(expected)
    })

    test('works up to the value 30', () => {
        expect(intersection(full(30), bit(30))).toBe(2 ** 30)
        expect(intersection(full(29), bit(30))).toBe(0)
    })

    test('agrees with the lists of values, for every pair of subsets of 1..6', () => {
        for (const [a, b] of pairs) {
            expect(intersection(maskOf(...a), maskOf(...b))).toBe(maskOf(...a.filter(value => b.includes(value))))
        }
    })

    test('does not depend on the order', () => {
        for (const [a, b] of pairs) {
            expect(intersection(maskOf(...a), maskOf(...b))).toBe(intersection(maskOf(...b), maskOf(...a)))
        }
    })
})

describe('difference', () => {
    test.each([
        [0b1110, 0b0100, 0b1010],
        [0b1010, 0b0100, 0b1010],
        [0b1010, 0b1010, 0],
        [0b1010, 0, 0b1010],
        [0, 0b1010, 0]
    ])('difference(%i, %i) = %i', (a, b, expected) => {
        expect(difference(a, b)).toBe(expected)
    })

    test('works up to the value 30', () => {
        expect(difference(full(30), bit(30))).toBe(full(29))
        expect(difference(full(30), 0)).toBe(full(30))
        expect(difference(bit(30), bit(30))).toBe(0)
    })

    test('agrees with the lists of values, for every pair of subsets of 1..6', () => {
        for (const [a, b] of pairs) {
            expect(difference(maskOf(...a), maskOf(...b))).toBe(maskOf(...a.filter(value => !b.includes(value))))
        }
    })

    test('is the same as removing a single value', () => {
        for (const list of subsets) {
            for (const value of range(1, 9)) {
                expect(difference(maskOf(...list), bit(value))).toBe(remove(maskOf(...list), value))
            }
        }
    })

    test('splits a set into what is shared with another one and what is not', () => {
        for (const [a, b] of pairs) {
            const maskA = maskOf(...a)
            const maskB = maskOf(...b)

            expect(union(difference(maskA, maskB), intersection(maskA, maskB))).toBe(maskA)
            expect(intersection(difference(maskA, maskB), maskB)).toBe(0)
        }
    })
})

describe('complement', () => {
    test.each([
        [0b1010, 4, 0b10100],
        [0, 3, 0b1110],
        [0b1110, 3, 0],
        [0b1000, 2, 0b110]
    ])('complement(%i, %i) = %i', (mask, size, expected) => {
        expect(complement(mask, size)).toBe(expected)
    })

    test('the complement of the empty set is the full set', () => {
        for (const size of range(0, 30)) expect(complement(0, size)).toBe(full(size))
    })

    test('the complement of the full set is empty', () => {
        for (const size of range(0, 30)) expect(complement(full(size), size)).toBe(0)
    })

    test('ignores the values that are greater than the size', () => {
        expect(complement(bit(9), 3)).toBe(full(3))
        expect(complement(full(9), 3)).toBe(0)
    })

    test('stays positive up to the size 30', () => {
        expect(complement(0, 30)).toBe(2 ** 31 - 2)
        expect(complement(bit(30), 30)).toBe(full(29))
    })

    test('agrees with the lists of values, for every subset of 1..9 and every size up to 9', () => {
        for (const list of subsets) {
            for (const size of range(1, 9)) {
                expect(complement(maskOf(...list), size)).toBe(maskOf(...range(1, size).filter(value => !list.includes(value))))
            }
        }
    })

    test('the complement of the complement is the set itself', () => {
        for (const list of subsets) {
            const mask = maskOf(...list)

            expect(complement(complement(mask, 9), 9)).toBe(mask)
        }
    })
})

describe('validMask', () => {
    const { validMask } = bits

    /** The values of a game: from `min` to `max` (1 to the size for Futoshiki, 0 to 1 for Takuzu). */
    const between = (min: number, max: number) => (value: number) => value >= min && value <= max

    test.each([3, 4, 9])('size %i: every set of values from 1 to the size is a valid mask', (size) => {
        // 2 ** size sets of values: each one is built with arithmetic, from its index.
        for (let index = 0; index < 2 ** size; index++) {
            const list = Array.from({length: size}, (_, i) => i + 1).filter((_, i) => Math.floor(index / 2 ** i) % 2 === 1)

            expect(validMask(maskOf(...list), between(1, size)), `values ${list.join(',')}`).toBe(true)
        }
    })

    test('the empty set (0) and the full set are valid', () => {
        expect(validMask(0, between(1, 3))).toBe(true)
        expect(validMask(full(3), between(1, 3))).toBe(true)
        expect(validMask(full(9), between(1, 9))).toBe(true)
    })

    test('the empty set is valid whatever the values of the game: the function is never asked', () => {
        const isValid = vi.fn(() => false)

        expect(validMask(0, isValid)).toBe(true)
        expect(isValid).not.toHaveBeenCalled()
    })

    test.each([3, 4, 9])('size %i: with the values 1 to the size, a mask holding the bit 0 is not valid', (size) => {
        expect(validMask(1, between(1, size))).toBe(false)
        expect(validMask(full(size) + 1, between(1, size))).toBe(false)
        expect(validMask(maskOf(0, 2), between(1, size))).toBe(false)
    })

    test('with the values 0 and 1 (Takuzu), the bit 0 is a value', () => {
        expect(validMask(0b01, between(0, 1))).toBe(true)
        expect(validMask(0b10, between(0, 1))).toBe(true)
        expect(validMask(0b11, between(0, 1))).toBe(true)
        expect(validMask(0b100, between(0, 1))).toBe(false)
    })

    test('with the single value 1 (Hanji), only the bit 1 is valid', () => {
        expect(validMask(0b10, between(1, 1))).toBe(true)
        expect(validMask(0b01, between(1, 1))).toBe(false)
        expect(validMask(0b110, between(1, 1))).toBe(false)
    })

    test.each([3, 4, 9])('size %i: a mask holding a value above the size is not valid', (size) => {
        expect(validMask(maskOf(size + 1), between(1, size))).toBe(false)
        expect(validMask(full(size) + 2 ** (size + 1), between(1, size))).toBe(false)
    })

    test('a negative number, a decimal number, NaN and Infinity are not masks', () => {
        for (const value of [-2, -1, 2.5, 4.5, NaN, Infinity, -Infinity]) {
            expect(validMask(value, () => true), `${value}`).toBe(false)
        }
    })

    test('a mask that does not fit in 31 bits is not valid, even when every value is accepted', () => {
        expect(validMask(2 ** 31 - 1, () => true)).toBe(true)
        expect(validMask(2 ** 31, () => true)).toBe(false)
        expect(validMask(2 ** 40, () => true)).toBe(false)
    })

    test('the same mask can be valid for a game and not for another', () => {
        expect(validMask(maskOf(1, 4), between(1, 4))).toBe(true)
        expect(validMask(maskOf(1, 4), between(1, 3))).toBe(false)
    })
})

describe('fromValues', () => {
    const { fromValues } = bits

    test('builds the mask of a list of values', () => {
        expect(fromValues([])).toBe(0)
        expect(fromValues([1])).toBe(0b10)
        expect(fromValues([1, 3])).toBe(0b1010)
        expect(fromValues([0, 1])).toBe(0b11)
    })

    test('the order and the repeated values do not matter', () => {
        expect(fromValues([3, 1, 3, 1])).toBe(fromValues([1, 3]))
    })

    test('is the inverse of values', () => {
        for (const list of [[], [1], [2, 5, 9], [0, 1], [1, 2, 3, 4, 5, 6, 7, 8, 9]]) {
            expect(bits.values(fromValues(list))).toEqual(list)
        }
    })
})
