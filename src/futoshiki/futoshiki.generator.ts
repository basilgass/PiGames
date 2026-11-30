import type {FutoshikiConfig, FutoshikiPuzzle, RowCol} from "./futoshiki.types"
import {fillGrid} from "../fillGrid"
import {forEach2D} from "../grid"
import {shuffleWeighted} from "../HelpersFunction"
import type {Futoshiki} from "./futoshiki"
import {solveFutoshiki} from "./futoshiki.solver"

export interface FutoshikiGeneratorConfig {
    size: number,
    difficulty: number
}

interface GeneratorFutoshikiIndexValue extends RowCol {
    type: 'value',
    value: number,
}

interface GeneratorFutoshikiIndexInequality extends RowCol {
    type: 'right' | 'bottom',
    value: '>' | '<',
}

type GeneratorFutoshikiIndex = GeneratorFutoshikiIndexValue | GeneratorFutoshikiIndexInequality

export function generateFutoshikiPuzzle(puzzle: Futoshiki, config?: Partial<FutoshikiConfig>): FutoshikiPuzzle {
    const size = puzzle.size

    const {grid, clues} = initGrid(size)

    clues.forEach(clue => {
        if (clue.type === 'value') {
            puzzle.setGiven(clue.row, clue.col, clue.value)
        } else {
            puzzle.setConstraint(clue.row, clue.col, clue.value, clue.type)
        }
    })

    // shuffle the clues
    const shuffleClues = shuffleWeighted<GeneratorFutoshikiIndex>(
        clues,
        item => item.type==='value' ? 3 : 1
    )


    shuffleClues.forEach((clue, index) => {
        const {row, col} = clue

        // Remove the clue from the puzzle
        if(clue.type==='value'){
            puzzle.setGiven(row, col, 0)
        }else{
            puzzle.setConstraint(row, col, null, clue.type)
        }

        // Check if the puzzle is solvable
        const result = solveFutoshiki(puzzle.toPuzzle(), config)

        if(!result.unique){
            // Restore the clue
            if(clue.type==='value'){
                puzzle.setGiven(row, col, clue.value)
            }else{
                puzzle.setConstraint(row, col, clue.value, clue.type)
            }
        }
    })

    return puzzle.toPuzzle()
}

function initGrid(size: number): { grid: number[][], clues: GeneratorFutoshikiIndex[] } {
    const grid = fillGrid(size)

    const clues: GeneratorFutoshikiIndex[] = []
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