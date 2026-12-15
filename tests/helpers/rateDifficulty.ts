import {solveFutoshiki} from "../../src/games/futoshiki/futoshiki.solver"
import type {FutoshikiPuzzle} from "../../src/games/futoshiki/futoshiki.types"

/**
 * The level of a puzzle, from 0 to 6: the `difficultyRating` of one search with the default options and no limit of
 * guesses. It is `null` when the puzzle has no solution or several.
 */
export const rateDifficulty = (puzzle: FutoshikiPuzzle): number | null => solveFutoshiki(puzzle).difficultyRating
