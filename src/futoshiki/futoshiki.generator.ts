import type {FutoshikiConfig, FutoshikiPuzzle, RowCol} from "./futoshiki.types"
import {fillGrid} from "../fillGrid"
import {forEach2D} from "../grid"
import {shuffleWeighted} from "../HelpersFunction"
import type {Futoshiki} from "./futoshiki"
import {solveFutoshiki} from "./futoshiki.solver"
import {validateInteger} from "../validate"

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

/** The name of a preset of `FUTOSHIKI_PRESETS`, from the easiest to the hardest. */
export type Difficulty = 'easy' | 'medium' | 'hard' | 'expert'

/**
 * Ready-made options for `Futoshiki.generate(size, config)`, one for each difficulty. Each preset is a
 * `Partial<FutoshikiConfig>`: give it as it is, or spread it to change one option
 * (`{...FUTOSHIKI_PRESETS.hard, maxGuesses: 1}`).
 *
 * - `easy`: logic without subsets; many values, few signs
 * - `medium`: logic with subsets; as many values as signs
 * - `hard`: logic with subsets; few values, many signs
 * - `expert`: at most 2 guesses; few values, many signs
 *
 * The preset sets what the solver is allowed to do, not the level that the puzzle really needs: on small grids
 * (3 to 5) the levels get mixed up, and `hard` often gives an easy puzzle. `maxGuesses` is a ceiling, not a minimum.
 */
export const FUTOSHIKI_PRESETS: Record<Difficulty, Partial<FutoshikiConfig>> = {
    easy: {guesses: false, subsets: false, clueWeight: {values: 1, signs: 3}},
    medium: {guesses: false, subsets: true, clueWeight: {values: 1, signs: 1}},
    hard: {guesses: false, subsets: true, minDifficulty: 1, clueWeight: {values: 3, signs: 1}},
    expert: {maxGuesses: 2, minDifficulty: 2, clueWeight: {values: 3, signs: 1}}
}

/**
 * Generates a puzzle with exactly one solution.
 *
 * A random complete grid is built and every value and every sign is displayed. The clues are then
 * shuffled and hidden one by one: a clue is put back when the solver can no longer prove that the solution
 * is unique. The order of the shuffle depends on `clueWeight`: with the default weights (3 for the values,
 * 1 for the signs), the values come earlier than the signs, so they are more often hidden.
 *
 * The difficulty comes from what the solver is allowed to do: without `guesses`, the puzzle is solved by the
 * logic alone; with `maxGuesses`, it needs at most that number of guesses. A low `maxGuesses` also makes the
 * generation much faster, and the puzzle still has exactly one solution (it only keeps more clues).
 *
 * That ceiling is not a minimum: with `minDifficulty`, a puzzle rated below that level is dropped and a new one is
 * made, up to `maxAttempts` attempts (10 by default, the first one included). The rating of an attempt is the one
 * of the last search that proved the puzzle unique, so it costs no extra search. When no attempt reaches the level,
 * the best one is given (the first of them when several are as good).
 *
 * @param futoshiki - an empty game of the wanted size; it is used to build the puzzles
 * @param config - the options given to the solver (`subsets`, `guesses`, `maxGuesses`) and to the generator
 * (`clueWeight`, `minDifficulty`, `maxAttempts`)
 * @returns the generated puzzle: the first one, or the best one when `minDifficulty` is given
 * @throws RangeError if `minDifficulty` is not an integer from 0 to 6, or `maxAttempts` from 1 to 20
 */
export function generateFutoshikiPuzzle(futoshiki: Futoshiki, config?: Partial<FutoshikiConfig>): FutoshikiPuzzle {
    const difficulty = validateInteger(config?.minDifficulty ?? 0, 0, 6, 'difficulty')
    const maxAttempts = validateInteger(config?.maxAttempts ?? 10, 1, 20, 'attempts')

    let generated = generateOneFutoshikiPuzzle(futoshiki, config)
    let counter = 1

    let bestRating = generated.rating
    let bestPuzzle: FutoshikiPuzzle = generated.puzzle

    while (generated.rating < difficulty) {
        if (counter >= maxAttempts) break

        generated = generateOneFutoshikiPuzzle(futoshiki, config)

        if(generated.rating > bestRating){
            bestRating = generated.rating
            bestPuzzle = generated.puzzle
        }

        counter++
    }

    return bestPuzzle
}


function generateOneFutoshikiPuzzle(futoshiki: Futoshiki, config?: Partial<FutoshikiConfig>) {
    const size = futoshiki.size
    let rating = 0

    const {clues} = buildClues(size)

    clues.forEach(clue => {
        if (clue.type === 'value') {
            futoshiki.setGiven(clue.row, clue.col, clue.value)
        } else {
            futoshiki.setSign(clue.row, clue.col, clue.value, clue.type)
        }
    })

    // Shuffle the clues: the higher the weight, the earlier the clue is tried, so the more likely it is hidden.
    const valuesClue = config?.clueWeight?.values ?? 3
    const signsClue = config?.clueWeight?.signs ?? 1
    const shuffledClues = shuffleWeighted<GeneratorClue>(
        clues,
        item => item.type === 'value' ? valuesClue : signsClue
    )


    // Hide the clues one by one, and put a clue back when the solution is not unique anymore.
    shuffledClues.forEach((clue) => {
        const {row, col} = clue

        // Remove the clue from the puzzle
        if (clue.type === 'value') {
            futoshiki.setGiven(row, col, 0)
        } else {
            futoshiki.setSign(row, col, null, clue.type)
        }

        // Check if the puzzle is solvable
        const result = solveFutoshiki(futoshiki.toPuzzle(), config)

        if (result.unique) {
            rating = result.difficultyRating ?? 0
        }else{
            // Restore the clue
            if (clue.type === 'value') {
                futoshiki.setGiven(row, col, clue.value)
            } else {
                futoshiki.setSign(row, col, clue.value, clue.type)
            }
        }
    })

    return {puzzle: futoshiki.toPuzzle(), rating}
}

/**
 * Builds a random complete grid and the list of all its clues: every value, and the sign
 * between every pair of neighbour cells.
 *
 * @param size - the size of the grid
 * @returns the complete grid (not used by the caller) and its clues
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
