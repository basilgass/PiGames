/**
 * Checks that a number is an integer in a range, and gives it back.
 *
 * @param value - the number to check
 * @param min - the smallest value accepted
 * @param max - the greatest value accepted
 * @param name - the name of the parameter, used in the message
 * @returns `value`, so that the call can be used as an expression
 * @throws RangeError if `value` is not a safe integer from `min` to `max`
 */
export function validateInteger(value: number, min: number, max: number, name: string): number {
    if (!Number.isSafeInteger(value) || value < min || value > max) {
        throw new RangeError(`${name} must be an integer between ${min} and ${max}.`)
    }

    return value
}

/**
 * Checks the size of a grid: an integer from `min` to `max`.
 *
 * @param size - the size
 * @param min - the smallest size of the game
 * @param max - the greatest size of the game
 * @returns `size`
 * @throws RangeError if the size is not valid
 */
export function validateSize(size: number, min: number, max: number): number {
    return validateInteger(size, min, max, 'size')
}

/**
 * Checks that a cell is inside the grid.
 *
 * @param size - the size
 * @param row - the row
 * @param col - the column
 * @throws if the row or the column is not an integer between 0 and size - 1
 */
export function validateCoordinates(size: number, row: number, col: number): void {
    validateInteger(row, 0, size - 1, 'row')
    validateInteger(col, 0, size - 1, 'col')
}