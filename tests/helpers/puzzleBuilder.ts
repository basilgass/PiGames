import type {FutoshikiInequalityType, FutoshikiPuzzle} from "../../src/games/futoshiki/futoshiki.types"

/**
 * Builds puzzles for the solver tests without the Futoshiki class, which only accepts the sizes 3 to 9:
 * the solver itself works for any size, and the small grids (1x1, 2x2) are the best cases to read.
 */

/** A puzzle of the given size with no value and no sign. */
export function emptyPuzzle(size: number): FutoshikiPuzzle {
    const grid = <T>(value: T): T[][] => Array.from({length: size}, () => Array.from({length: size}, () => value))

    return {
        rows: size,
        cols: size,
        givens: grid<number | null>(null),
        inequalities: {
            right: grid<FutoshikiInequalityType>(null),
            bottom: grid<FutoshikiInequalityType>(null)
        }
    }
}

/**
 * Reads a puzzle from lines of 2n-1 characters, with the format of `Futoshiki.parse`:
 * values (or `_`) on even lines and even columns, `<` and `>` between two cells of a row,
 * `^` (upper cell is lower) and `v` (upper cell is greater) between two cells of a column.
 */
export function puzzleOf(...lines: string[]): FutoshikiPuzzle {
    const size = (lines.length + 1) / 2
    const puzzle = emptyPuzzle(size)
    const at = (line: number, col: number): string => (lines[line] ?? '').padEnd(2 * size - 1)[col]

    for (let row = 0; row < size; row++) {
        for (let col = 0; col < size; col++) {
            const value = at(2 * row, 2 * col)
            puzzle.givens[row][col] = value === '_' || value === ' ' ? null : +value

            const right = at(2 * row, 2 * col + 1)
            puzzle.inequalities.right[row][col] = right === '<' || right === '>' ? right : null

            const bottom = at(2 * row + 1, 2 * col)
            puzzle.inequalities.bottom[row][col] = bottom === '^' ? '<' : bottom === 'v' ? '>' : null
        }
    }

    return puzzle
}
