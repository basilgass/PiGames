export function validateInteger(value: number, min: number, max: number, name: string): number {
    if (!Number.isSafeInteger(value) || value < min || value > max) {
        throw new RangeError(`${name} must be an integer between ${min} and ${max}.`)
    }

    return value
}

export function validateSize(size: number, min: number, max: number): number {
    return validateInteger(size, min, max, 'size')
}
