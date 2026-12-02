import type {FutoshikiConfig, FutoshikiPuzzle, RowCol} from "./futoshiki.types"
import {fillGrid} from "../fillGrid"
import {forEach2D} from "../grid"
import {shuffleWeighted} from "../HelpersFunction"
import type {Futoshiki} from "./futoshiki"
import {solveFutoshiki} from "./futoshiki.solver"

/** A clue that is a displayed value. */
interface GeneratorValueClue extends RowCol {
    type: 'value',
    value: number,
}

/** A clue that is an inequality sign, on the right or below the cell. */
interface GeneratorSignClue extends RowCol {
    type: 'right' | 'bottom',
    value: '>' | '<',
}

/** A clue of the puzzle: something displayed to the player, that the generator may hide. */
type GeneratorClue = GeneratorValueClue | GeneratorSignClue

/**
 * Generates a puzzle with exactly one solution.
 *
 * A random complete grid is built and every value and every sign is displayed. The clues are then
 * shuffled (the values come earlier than the signs) and hidden one by one: a clue is put back
 * when the solver can no longer prove that the solution is unique.
 *
 * @param futoshiki - an empty game of the wanted size; it is filled with the generated puzzle
 * @param config - the options given to the solver (see `maxGuesses` to speed up the generation)
 * @returns the generated puzzle
 */
export function generateFutoshikiPuzzle(futoshiki: Futoshiki, config?: Partial<FutoshikiConfig>): FutoshikiPuzzle {
    const size = futoshiki.size

    const {clues} = buildClues(size)

    clues.forEach(clue => {
        if (clue.type === 'value') {
            futoshiki.setGiven(clue.row, clue.col, clue.value)
        } else {
            futoshiki.setSign(clue.row, clue.col, clue.value, clue.type)
        }
    })

    // shuffle the clues
    const shuffledClues = shuffleWeighted<GeneratorClue>(
        clues,
        item => item.type==='value' ? 3 : 1
    )


    shuffledClues.forEach((clue) => {
        const {row, col} = clue

        // Remove the clue from the puzzle
        if(clue.type==='value'){
            futoshiki.setGiven(row, col, 0)
        }else{
            futoshiki.setSign(row, col, null, clue.type)
        }

        // Check if the puzzle is solvable
        const result = solveFutoshiki(futoshiki.toPuzzle(), config)

        if(!result.unique){
            // Restore the clue
            if(clue.type==='value'){
                futoshiki.setGiven(row, col, clue.value)
            }else{
                futoshiki.setSign(row, col, clue.value, clue.type)
            }
        }
    })

    return futoshiki.toPuzzle()
}

/**
 * Builds a random complete grid and the list of all its clues: every value, and the sign
 * between every pair of neighbour cells.
 *
 * @param size - the size of the grid
 * @returns the complete grid and its clues
 */
function buildClues(size: number): { grid: number[][], clues: GeneratorClue[] } {
    const grid = fillGrid(size)

    const clues: GeneratorClue[] = []
    forEach2D(grid, (value, row, col) => {
        clues.push({
            row, col, value,
            type: 'value'
        })

        if (col < size - 1) {
            clues.push({
                row, col, value: grid[row][col] > grid[row][col + 1] ? '>' : '<',
                type: 'right'
            })
        }

        if (row < size - 1) {
            clues.push({
                row, col, value: grid[row][col] > grid[row + 1][col] ? '>' : '<',
                type: 'bottom'
            })
        }
    })

    return {grid, clues}
}
