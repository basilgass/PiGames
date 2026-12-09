export function validateInteger(value: number, min: number, max: number, name: string): number {
    if (!Number.isSafeInteger(value) || value < min || value > max) {
        throw new RangeError(`${name} must be an integer between ${min} and ${max}.`)
    }

    return value
}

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