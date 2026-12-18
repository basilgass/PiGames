import type {GridSize} from "../core/types/game.types"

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
 * Checks one side of a grid, its number of rows or of columns: an integer from `min` to `max`.
 *
 * @param size - the number of rows, or of columns
 * @param min - the smallest number of rows, and of columns, of the game
 * @param max - the greatest number of rows, and of columns, of the game
 * @returns `size`
 * @throws RangeError if the number is not valid
 */
export function validateSize(size: number, min: number, max: number): number {
    return validateInteger(size, min, max, 'size')
}

/**
 * Checks that a cell is inside the grid. The row is checked against the number of rows, and the column against the
 * number of columns.
 *
 * @param size - the number of rows and of columns of the grid
 * @param row - the row
 * @param col - the column
 * @throws RangeError if the row is not an integer between 0 and `rows` - 1, or the column between 0 and `cols` - 1
 */
export function validateCoordinates(size:  GridSize, row: number, col: number): void {
    validateInteger(row, 0, size.rows - 1, 'row')
    validateInteger(col, 0, size.cols - 1, 'col')
}