import {validateSize} from "./validate";

export function fillGrid(size: number): number[][] {
    validateSize(size, 1, 20)

    const grid: number[][] = Array.from({length: size},
        ()=>new Array<number>(size).fill(0)
    )

    const rowMask = new Array<number>(size).fill(0)
    const colMask = new Array<number>(size).fill(0)

    const place = (index: number): boolean => {
        if (index === size * size) return true

        const row = Math.floor(index / size)
        const col = index % size
        const used = rowMask[row] | colMask[col]

        // get all candidates available for this cell
        const candidates: number[] = []
        for (let v = 1; v <= size; v++) {
            if (!(used & (1 << v))) candidates.push(v)
        }

        // Shuffle the candidates values
        for (let i = candidates.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1))
            ;[candidates[i], candidates[j]] = [candidates[j], candidates[i]]
        }

        for (const v of candidates) {
            // mark the value as used and place it.
            const bit = 1 << v
            rowMask[row] |= bit
            colMask[col] |= bit
            grid[row][col] = v

            if (place(index + 1)) return true

            // dead end further on - undo this choice (backtrack)
            rowMask[row] ^= bit
            colMask[col] ^= bit
        }

        return false
    }

    place(0)

    return grid
}