import {fillGrid} from "../../src/helpers/gridFillers/fillGrid"
import type {FutoshikiInequalityType, FutoshikiPuzzle} from "../../src/games/futoshiki/futoshiki.types"

/**
 * The puzzle a generator starts from: a random Latin square where every cell is a given
 * and every sign is displayed. Built here without the generator, so that the solver tests
 * do not depend on it.
 */
export function completePuzzle(size: number): FutoshikiPuzzle {
    const grid = fillGrid(size)
    const sign = (a: number, b: number): FutoshikiInequalityType => a > b ? '>' : '<'

    return {
        rows: size,
        cols: size,
        givens: grid.map(row => [...row]),
        inequalities: {
            right: grid.map((row, r) => row.map((value, c) => c < size - 1 ? sign(value, grid[r][c + 1]) : null)),
            bottom: grid.map((row, r) => row.map((value, c) => r < size - 1 ? sign(value, grid[r + 1][c]) : null)),
        }
    }
}
