/**
 * Bit masks used as sets of values.
 *
 * A mask is a number in which the bit number `v` is set when the value `v` belongs to the set.
 * The bit 0 is never used: values start at 1, exactly like in `fillGrid`.
 *
 *     value :    4 3 2 1 0
 *     {1, 3} :   0 1 0 1 0    = 0b01010 = 10
 *
 * Rules shared by every function of this file:
 * - a value is an integer from 1 to 30 (a 32 bits number must stay positive, so the bit 31 is never used);
 * - a mask is a positive integer, and 0 is the empty set;
 * - the functions never modify their parameters, they return a new number;
 * - the functions do not validate their parameters (`validMask` is the one that checks a mask).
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
 * The smallest value of the set, or 0 when the set is empty.
 *
 * lowest(0b11000) = 3
 * lowest(0b1010)  = 1
 * lowest(0)       = 0
 */
function lowest(mask: number): number {
    if (mask === 0) return 0

    return 31 - Math.clz32(mask & -mask) // mask & -mask : isolate the lowest bit
}

/**
 * The greatest value of the set, or 0 when the set is empty.
 *
 * highest(0b11000) = 4
 * highest(0b1010)  = 3
 * highest(0)       = 0
 */
function highest(mask: number): number {
    if (mask === 0) return 0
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
        result.push(lowest(m))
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
 * Is `mask` a valid set of values for a grid of `size`? The only function of this file that checks its parameter.
 *
 * A valid mask is a number from 0 to `full(size)`, whose bit 0 is not set. It cannot hold a value above `size`,
 * and a number that is not an integer (`2.5`), `NaN` or `Infinity` is refused.
 *
 * validMask(0, 3)      = true
 * validMask(0b1010, 3) = true
 * validMask(0b1110, 3) = true
 * validMask(0b1, 3)    = false   (the bit 0 is set)
 * validMask(0b10000, 3) = false  (the value 4 is above the size)
 */
function validMask(mask: number, isValid: (value: number)=>boolean): boolean {
    // Mask is null or positive (mask >= 0)
    // Mask is less than full(size)
    // Mask is even, because the 0 bit is not used.
    return Number.isInteger(mask) && mask >= 0 && mask <= 0x7fffffff
        && values(mask).every(value=> isValid(value))
}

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
