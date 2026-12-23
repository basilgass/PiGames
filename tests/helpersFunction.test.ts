import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest'
import {randomItem, shuffleWeighted} from "../src/helpers/HelpersFunction"

/**
 * Expected API:
 *
 *   shuffleWeighted(arr, weight): T[]
 *
 *   - returns a new array holding the same elements (a permutation); arr is never modified
 *   - weight(item) must be a finite number > 0 (Error otherwise)
 *   - the higher the weight, the earlier an item tends to come (weight 1 = uniform shuffle)
 *   - uses Math.random once per item, nothing else
 */

/** Small deterministic random generator, so that a failure can always be reproduced. */
function seededRandom(seed: number): () => number {
    let a = seed

    return () => {
        a = (a + 0x6D2B79F5) | 0
        let t = Math.imul(a ^ (a >>> 15), 1 | a)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t

        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

const numbers = (n: number): number[] => Array.from({length: n}, (_, i) => i)
const sum = (values: number[]): number => values.reduce((a, b) => a + b, 0)

beforeEach(() => {
    vi.spyOn(Math, 'random').mockImplementation(seededRandom(20261129))
})

afterEach(() => {
    vi.restoreAllMocks()
})

describe('shuffleWeighted - result', () => {
    test('returns a permutation of the input', () => {
        const input = numbers(50)
        const result = shuffleWeighted(input, () => 1)

        expect(result).toHaveLength(50)
        expect([...result].sort((a, b) => a - b)).toEqual(input)
    })

    test('does not modify the input array', () => {
        const input = numbers(20)
        const copy = [...input]

        shuffleWeighted(input, item => 1 + item)

        expect(input).toEqual(copy)
    })

    test('returns a new array, even when there is nothing to shuffle', () => {
        const input = [1]

        expect(shuffleWeighted(input, () => 1)).toEqual([1])
        expect(shuffleWeighted(input, () => 1)).not.toBe(input)
    })

    test('an empty array gives an empty array', () => {
        expect(shuffleWeighted([], () => 1)).toEqual([])
    })

    test('keeps duplicates and objects (by reference)', () => {
        const a = {name: 'a'}
        const b = {name: 'b'}
        const result = shuffleWeighted([a, a, b], () => 1)

        expect(result.filter(item => item === a)).toHaveLength(2)
        expect(result.filter(item => item === b)).toHaveLength(1)
    })

    test('calls the weight function with each item', () => {
        const weight = vi.fn((_item: string) => 1)

        shuffleWeighted(['x', 'y', 'z'], weight)

        expect(weight.mock.calls.map(call => call[0]).sort()).toEqual(['x', 'y', 'z'])
    })

    test('uses Math.random once per item', () => {
        shuffleWeighted(numbers(10), () => 2)

        expect(Math.random).toHaveBeenCalledTimes(10)
    })

    test('is reproducible with the same random numbers', () => {
        vi.spyOn(Math, 'random').mockImplementation(seededRandom(3))
        const first = shuffleWeighted(numbers(30), item => 1 + (item % 3))

        vi.spyOn(Math, 'random').mockImplementation(seededRandom(3))
        const second = shuffleWeighted(numbers(30), item => 1 + (item % 3))

        expect(second).toEqual(first)
    })
})

describe('shuffleWeighted - invalid weights', () => {
    test.each([0, -1, -0.5, NaN, Infinity, -Infinity])('weight %s is rejected', (weight) => {
        expect(() => shuffleWeighted([1, 2, 3], () => weight)).toThrow(Error)
    })

    test('one invalid weight among valid ones is rejected', () => {
        expect(() => shuffleWeighted([1, 2, 3], item => item === 2 ? 0 : 1)).toThrow(Error)
    })

    test.each([0.1, 1, 2.5, 100])('weight %s is accepted', (weight) => {
        expect(() => shuffleWeighted([1, 2, 3], () => weight)).not.toThrow()
    })
})

describe('shuffleWeighted - tendency', () => {
    /** Average rank (0 = first) of the heavy items, over many shuffles. */
    function averageHeavyRank(weight: number, runs = 400): number {
        const items = numbers(20).map(id => ({id, heavy: id < 5}))
        const ranks: number[] = []

        for (let seed = 1; seed <= runs; seed++) {
            vi.spyOn(Math, 'random').mockImplementation(seededRandom(seed))
            const result = shuffleWeighted(items, item => item.heavy ? weight : 1)

            result.forEach((item, rank) => {
                if (item.heavy) ranks.push(rank)
            })
        }

        return sum(ranks) / ranks.length
    }

    test('weight 1 is a uniform shuffle: the heavy items sit in the middle on average', () => {
        // 20 items, ranks 0..19: the expected average rank is 9.5.
        expect(averageHeavyRank(1)).toBeGreaterThan(9)
        expect(averageHeavyRank(1)).toBeLessThan(10)
    })

    test('heavy items come earlier than the others', () => {
        expect(averageHeavyRank(3)).toBeLessThan(averageHeavyRank(1) - 2)
    })

    test('the higher the weight, the earlier the heavy items', () => {
        const light = averageHeavyRank(1.5)
        const medium = averageHeavyRank(3)
        const heavy = averageHeavyRank(10)

        expect(medium).toBeLessThan(light)
        expect(heavy).toBeLessThan(medium)
    })

    test('a small extra weight is only a small advantage: the items are not all in front', () => {
        // With a weight of 1.5, the heavy items must not all be in the 5 first places.
        const items = numbers(20).map(id => ({id, heavy: id < 5}))
        let allInFront = 0

        for (let seed = 1; seed <= 200; seed++) {
            vi.spyOn(Math, 'random').mockImplementation(seededRandom(seed))
            const firstFive = shuffleWeighted(items, item => item.heavy ? 1.5 : 1).slice(0, 5)

            if (firstFive.every(item => item.heavy)) allInFront++
        }

        expect(allInFront).toBe(0)
    })

    test('an item is never lost or doubled, whatever the weights', () => {
        for (let seed = 1; seed <= 50; seed++) {
            vi.spyOn(Math, 'random').mockImplementation(seededRandom(seed))
            const result = shuffleWeighted(numbers(15), item => 0.5 + item)

            expect([...result].sort((a, b) => a - b)).toEqual(numbers(15))
        }
    })
})

describe('randomItem', () => {
    afterEach(() => {
        vi.restoreAllMocks()
    })

    test('gives an item of the list', () => {
        const items = ['a', 'b', 'c']

        for (let i = 0; i < 50; i++) expect(items).toContain(randomItem(items))
    })

    test('a list of one item gives that item', () => {
        expect(randomItem([7])).toBe(7)
    })

    test('the random number picks the place: 0 gives the first item, the greatest below 1 the last one', () => {
        const items = ['a', 'b', 'c', 'd']

        vi.spyOn(Math, 'random').mockReturnValue(0)
        expect(randomItem(items)).toBe('a')

        vi.spyOn(Math, 'random').mockReturnValue(0.999999)
        expect(randomItem(items)).toBe('d')
    })

    test('every item can come, about as often as the others', () => {
        vi.spyOn(Math, 'random').mockImplementation(seededRandom(1))
        const counts = new Map<number, number>()

        for (let i = 0; i < 4000; i++) {
            const item = randomItem([0, 1, 2, 3])
            counts.set(item, (counts.get(item) ?? 0) + 1)
        }

        for (const item of [0, 1, 2, 3]) {
            expect(counts.get(item) ?? 0).toBeGreaterThan(800)
            expect(counts.get(item) ?? 0).toBeLessThan(1200)
        }
    })

    test('the list is not changed', () => {
        const items = [1, 2, 3]

        randomItem(items)

        expect(items).toEqual([1, 2, 3])
    })

    test('an empty list is an error', () => {
        expect(() => randomItem([])).toThrow(Error)
    })
})
