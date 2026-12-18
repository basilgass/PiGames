/**
 * Bit masks used as sets of values.
 *
 * A mask is a number in which the bit number `v` is set when the value `v` belongs to the set.
 * The games of the library use the values 1 to n (Futoshiki, like in `fillGrid`) or the values 0 and 1 (Takuzu), so
 * the bit 0 can be used: it is the value 0. The functions that take a `size` (`full`, `above`, `complement`) work
 * on the values 1 to `size`.
 *
 *     value :    4 3 2 1 0
 *     {1, 3} :   0 1 0 1 0    = 0b01010 = 10
 *
 * Rules shared by every function of this file:
 * - a value is an integer from 0 to 30 (a 32 bits number must stay positive, so the bit 31 is never used);
 * - a mask is a positive integer, and 0 is the empty set;
 * - the functions never modify their parameters, they return a new number;
 * - the functions do not validate their parameters (`validMask` is the one that checks a mask), except `single`;
 * - `lowest` and `highest` give `null` for the empty set, because 0 is a value too (the set {0}).
 *
 * The functions are grouped in the `bits` object, at the end of the file.
 */

// ---------------------------------------------------------------------------
// Building a set
// ---------------------------------------------------------------------------

/**
 * The mask that contains the single value `value`.
 *
 * bit(1) = 0b10
 * bit(3) = 0b1000
 */
function bit(value: number): number {
    return 1 << value
}

/**
 * The set of every value from 1 to `size`.
 *
 * full(0) = 0
 * full(3) = 0b1110
 * full(4) = 0b11110
 */
function full(size: number): number {
    return ((1 << size) - 1) << 1
}

// ---------------------------------------------------------------------------
// Reading a set
// ---------------------------------------------------------------------------

/**
 * Is `value` in the set `mask` ?
 *
 * has(0b1010, 1) = true
 * has(0b1010, 2) = false
 * has(0, 1)      = false
 */
function has(mask: number, value: number): boolean {
    return (mask & (1 << value)) !== 0
}

/**
 * How many values are in the set.
 *
 * count(0)      = 0
 * count(0b1010) = 2
 * count(0b1110) = 3
 */
function count(mask: number): number {
    let n = 0
    while (mask) {
        mask &= mask - 1
        n++
    }
    return n
}

/**
 * Is there exactly one value in the set ?
 * An empty set is not single.
 *
 * isSingle(0)      = false
 * isSingle(0b1000) = true
 * isSingle(0b1010) = false
 */
function isSingle(mask: number): boolean {
    return mask !== 0 && (mask & (mask - 1)) === 0 // mask & (mask - 1) : remove the lowest bit
}

/**
 * The only value of a set that has exactly one value. It is the way to read a cell that is solved: unlike `lowest`,
 * it has no `null` to check, and a set that is not single is an error, not a wrong value.
 *
 * single(0b10)   = 1
 * single(0b1000) = 3
 * single(0b1)    = 0   (the set {0})
 *
 * @param mask - a set of exactly one value
 * @returns the value
 * @throws RangeError if the set is empty or has several values
 */
function single(mask: number): number {
    if(!isSingle(mask)) throw new RangeError('The mask is not single')
    return lowestBit(mask)
}

/**
 * The smallest value of the set, or `null` when the set is empty.
 * The value 0 can be in a set too (Takuzu), so the empty set cannot be told by a number: `null` is the only answer
 * that is never a value.
 *
 * lowest(0b11000) = 3
 * lowest(0b1010)  = 1
 * lowest(0b1)     = 0      (the set {0})
 * lowest(0)       = null   (the empty set)
 *
 * @param mask - the set
 * @returns the smallest value, or `null` for the empty set
 */
function lowest(mask: number): number | null{
    if (mask === 0) return null

    return lowestBit(mask)
}

/**
 * The smallest value of a set that is not empty. It has no check, to be used where the set cannot be empty (the
 * loop of `values`); with the empty set, it gives -1. The other functions use `lowest` or `single`.
 *
 * lowestBit(0b1010) = 1
 *
 * @param mask - a set of at least one value
 * @returns the smallest value
 */
function lowestBit(mask: number): number {
    return 31 - Math.clz32(mask & -mask)  // mask & -mask : isolate the lowest bit
}

/**
 * The greatest value of the set, or `null` when the set is empty (the same remark as `lowest` for the set `{0}`).
 *
 * highest(0b11000) = 4
 * highest(0b1010)  = 3
 * highest(0b1)     = 0      (the set {0})
 * highest(0)       = null   (the empty set)
 *
 * @param mask - the set
 * @returns the greatest value, or `null` for the empty set
 */
function highest(mask: number): number | null {
    if (mask === 0) return null

    return 31 - Math.clz32(mask)
}

/**
 * The values of the set, in ascending order.
 *
 * values(0)      = []
 * values(0b1010) = [1, 3]
 * values(0b1110) = [1, 2, 3]
 */
function values(mask: number): number[] {
    const result: number[] = []

    for (let m = mask; m !== 0; m &= m - 1) {
        result.push(lowestBit(m))
    }

    return result
}

// ---------------------------------------------------------------------------
// Changing one value
// ---------------------------------------------------------------------------

/**
 * The set `mask`, with `value` added.
 * If `value` is already in the set, the mask is returned unchanged.
 *
 * add(0b1010, 2) = 0b1110
 * add(0b1010, 3) = 0b1010
 */
function add(mask: number, value: number): number {
    return mask | (1 << value)
}

/**
 * The set `mask`, with `value` removed.
 * If `value` is not in the set, the mask is returned unchanged.
 *
 * remove(0b1110, 2) = 0b1010
 * remove(0b1010, 2) = 0b1010
 */
function remove(mask: number, value: number): number {
    return mask & ~(1 << value)
}

// ---------------------------------------------------------------------------
// Ranges of values
// ---------------------------------------------------------------------------

/**
 * The set of the values that are strictly lower than `value`, starting from 1.
 *
 * below(1) = 0
 * below(2) = 0b10
 * below(4) = 0b1110
 */
function below(value: number): number {
    return full(value - 1)
}

/**
 * The set of the values that are strictly greater than `value`, up to `size`.
 *
 * above(4, 4) = 0
 * above(2, 4) = 0b11000
 * above(1, 4) = 0b11100
 */
function above(value: number, size: number): number {
    return full(size) & ~full(value)
}

/**
 * The values from 1 to `size` that are not in `mask`.
 * The values of `mask` that are greater than `size` are ignored: the result never goes beyond `size`.
 *
 * complement(0b1010, 4) = 0b10100
 * complement(0, 3)      = 0b1110
 * complement(0b1110, 3) = 0
 * complement(0b1000, 2) = 0b110
 */
function complement(mask: number, size: number): number {
    return full(size) & ~mask
}

// ---------------------------------------------------------------------------
// Operations between two sets
// ---------------------------------------------------------------------------

/**
 * The values that are in `a`, in `b`, or in both.
 *
 * union(0b1010, 0b0100) = 0b1110
 * union(0b1010, 0b1010) = 0b1010
 * union(0b1010, 0)      = 0b1010
 */
function union(a: number, b: number): number {
    return a | b
}

/**
 * The values that are both in `a` and in `b`.
 *
 * intersection(0b1110, 0b11100) = 0b1100
 * intersection(0b1010, 0b0100)  = 0
 * intersection(0b1010, 0)       = 0
 */
function intersection(a: number, b: number): number {
    return a & b
}

/**
 * The values that are in `a` but not in `b`. It is `a`, minus everything that `b` contains.
 * The result never contains a value that is not in `a`.
 *
 * difference(0b1110, 0b0100) = 0b1010
 * difference(0b1010, 0b0100) = 0b1010
 * difference(0b1010, 0b1010) = 0
 *
 * `remove(mask, value)` is the same as `difference(mask, bit(value))`.
 */
function difference(a: number, b: number): number {
    return a & ~b
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

/**
 * Is `mask` a valid set of values for a game? The only function of this file that checks its parameter.
 *
 * A valid mask is an integer from 0 to 2^31 - 1 (so the bit 31 is never set), and every value that it holds is
 * accepted by `isValid`. The values that a game accepts depend on the game (1 to the number of rows for Futoshiki, 0 and 1
 * for Takuzu), so the game gives its own rule. `isValid` is not called for the empty set.
 *
 * validMask(0, () => false)                  = true
 * validMask(0b1010, v => v >= 1 && v <= 3)   = true
 * validMask(0b1, v => v >= 1 && v <= 3)      = false   (the value 0 is not accepted)
 * validMask(0b10000, v => v >= 1 && v <= 3)  = false   (the value 4 is not accepted)
 * validMask(0b11, v => v === 0 || v === 1)   = true
 * validMask(2.5, () => true)                 = false   (not an integer)
 *
 * @param mask - the number to check
 * @param isValid - tells if a value belongs to the game
 * @returns true if `mask` is a set of valid values
 */
function validMask(mask: number, isValid: (value: number)=>boolean): boolean {
    // A mask is an integer, not negative, and below 2^31: the bit 31 would make it negative.
    // Then every value of the set must belong to the game.
    return Number.isInteger(mask) && mask >= 0 && mask <= 0x7fffffff
        && values(mask).every(value=> isValid(value))
}

/**
 * The set that holds every value of the list. The order and the repeated values do not matter.
 *
 * fromValues([])        = 0
 * fromValues([1, 3])    = 0b1010
 * fromValues([3, 1, 3]) = 0b1010
 * fromValues([0, 1])    = 0b11
 *
 * @param values - the values, each one from 0 to 30
 * @returns the mask
 */
function fromValues(values: number[]): number {
    let mask = 0
    values.forEach(v=>mask = add(mask, v))

    return mask
}

/** Every function of the file, grouped as in the file. */
export const bits = {
    bit,
    full,
    has,
    count,
    isSingle,
    single,
    lowest,
    highest,
    values,
    add,
    remove,
    below,
    above,
    complement,
    union,
    intersection,
    difference,
    validMask,
    fromValues
}
