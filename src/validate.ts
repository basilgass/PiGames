export function validateSize(size: number, min: number, max: number): number {
    if (!Number.isSafeInteger(size) || size < min || size > max) {
        throw new RangeError(`Size must be an integer between ${min} and ${max}.`)
    }

    return size
}