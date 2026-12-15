import {validateSize} from "../validate"
import {bits} from "../bits"

/**
 * Builds a random Latin square: a grid where each value from 1 to `size` appears exactly once in every row and every
 * column. The cells are filled one by one, with a random order of the values, and the search goes back when it
 * reaches a dead end.
 *
 * @param size - the size of the grid, from 1 to 20
 * @returns the grid, by row then by column
 * @throws RangeError if the size is not valid
 */
export function fillGrid(size: number): number[][] {
    validateSize(size, 1, 20)

    const grid: number[][] = Array.from({length: size},
        () => new Array<number>(size).fill(0)
    )

    const rowMask = new Array<number>(size).fill(0)
    const colMask = new Array<number>(size).fill(0)

    const place = (index: number): boolean => {
        if (index === size * size) return true

        const row = Math.floor(index / size)
        const col = index % size
        const used = rowMask[row] | colMask[col]

        // get all candidates available for this cell
        const candidates = bits.values(bits.complement(used, size))

        // Shuffle the candidates values
        for (let i = candidates.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1))
            ;[candidates[i], candidates[j]] = [candidates[j], candidates[i]]
        }

        for (const v of candidates) {
            // mark the value as used and place it.
            rowMask[row] = bits.add(rowMask[row], v)
            colMask[col] = bits.add(colMask[col], v)
            grid[row][col] = v

            if (place(index + 1)) return true

            // dead end further on - undo this choice (backtrack)
            rowMask[row] = bits.remove(rowMask[row], v)
            colMask[col] = bits.remove(colMask[col], v)
        }

        return false
    }

    place(0)

    return grid
}