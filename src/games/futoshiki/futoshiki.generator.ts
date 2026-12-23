import type {FutoshikiConfig, FutoshikiPuzzle} from "./futoshiki.types"
import {solveFutoshiki} from "./futoshiki.solver"
import {createGrid, forEach2D} from "../../helpers/grid"
import type {Difficulty, GridSize, RowCol} from "../../core/types/game.types"
import {shuffleWeighted} from "../../helpers/HelpersFunction"
import {fillGrid} from "../../helpers/gridFillers/fillGrid"
import {type GeneratorSolveResult, PuzzleGenerator} from "../../core/game.generator"


/** A clue that is a displayed value. */
interface FutoshikiValueClue extends RowCol {
	/** The kind of clue: a value. */
	type: 'value',
	/** The displayed value. */
	value: number,
}

/** A clue that is an inequality sign, on the right or below the cell. */
interface FutoshikiSignClue extends RowCol {
	/** The side of the cell where the sign is stored. */
	type: 'right' | 'bottom',
	/** The sign. */
	value: '>' | '<',
}

/** A clue of the puzzle: something displayed to the player, that the generator may hide. */
type FutoshikiClue = FutoshikiValueClue | FutoshikiSignClue

/**
 * Ready-made options for `Futoshiki.generate(size, config)`, one for each difficulty. Each preset is a
 * `Partial<FutoshikiConfig>`: give it as it is, or spread it to change one option
 * (`{...FUTOSHIKI_PRESETS.hard, maxGuesses: 1}`).
 *
 * - `easy`: logic without subsets and with no guess; many values, few signs
 * - `medium`: logic with subsets and with no guess; as many values as signs
 * - `hard`: logic with subsets and with no guess; few values, many signs
 * - `expert`: at most 2 guesses; few values, many signs
 *
 * `maxGuesses` is a ceiling and the game gives 20 when an option says nothing: the first three presets say
 * `maxGuesses: 0`, so that no puzzle of them needs a guess.
 *
 * The preset sets what the solver is allowed to do, not the level that the puzzle really needs: on small grids
 * (3 to 5) the levels get mixed up, and `hard` often gives an easy puzzle. `maxGuesses` is a ceiling, not a minimum.
 */
export const FUTOSHIKI_PRESETS: Record<Difficulty, Partial<FutoshikiConfig>> = {
	easy: {maxGuesses: 0, subsets: false, clueWeight: {values: 1, signs: 3}},
	medium: {maxGuesses: 0, subsets: true, clueWeight: {values: 1, signs: 1}},
	hard: {maxGuesses: 0, subsets: true, minDifficulty: 1, clueWeight: {values: 3, signs: 1}},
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
 * The difficulty comes from what the solver is allowed to do: with `maxGuesses: 0`, the puzzle is solved by the
 * logic alone; otherwise it needs at most that number of guesses. A low `maxGuesses` also makes the
 * generation much faster, and the puzzle still has exactly one solution (it only keeps more clues).
 *
 * That ceiling is not a minimum: with `minDifficulty`, a puzzle rated below that level is dropped and a new one is
 * made, up to `maxAttempts` attempts (10 by default, the first one included). The rating of an attempt is the one
 * of the last search that proved the puzzle unique, so it costs no extra search. When no attempt reaches the level,
 * the best one is given (the first of them when several are as good).
 *
 * @param size - the size of the grid, from 3 to 9
 * @param config - the options given to the solver (`subsets`, `maxGuesses`) and to the generator
 * (`clueWeight`, `minDifficulty`, `maxAttempts`)
 * @returns the generated puzzle: the first one, or the best one when `minDifficulty` is given
 * @throws RangeError if `minDifficulty` is not an integer from 0 to 6, or `maxAttempts` from 1 to 20
 */
export function generateFutoshiki(size: number, config?: Partial<FutoshikiConfig>): FutoshikiPuzzle {
	return new FutoshikiGenerator().generate({rows: size, cols: size}, config)
}

/**
 * The generator of Futoshiki (see `PuzzleGenerator`). The working data are a `FutoshikiPuzzle`: hiding a clue
 * writes `null` in its `givens` or in its `inequalities`.
 */
class FutoshikiGenerator extends PuzzleGenerator<FutoshikiClue, FutoshikiPuzzle, FutoshikiPuzzle, FutoshikiConfig> {
	/** Builds a random complete grid, and the clues: every value, and the sign between every pair of neighbour cells. */
	protected override _buildState(size: GridSize): { clues: FutoshikiClue[]; state: FutoshikiPuzzle } {
		const givens = fillGrid(size.rows)
		const state: FutoshikiPuzzle = {
			givens,
			inequalities: {
				right: createGrid(size, () => null),
				bottom: createGrid(size, () => null)
			},
			rows: size.rows,
			cols: size.cols
		}

		const clues: FutoshikiClue[] = []

		forEach2D(givens, (value, row, col) => {
			clues.push({row, col, value, type: 'value'})

			if (col < size.cols - 1) {
				const sign = givens[row][col] > givens[row][col + 1] ? '>' : '<'
				state.inequalities.right[row][col] = sign
				clues.push({row, col, value: sign, type: 'right'})
			}

			if (row < size.rows - 1) {
				const sign = givens[row][col] > givens[row + 1][col] ? '>' : '<'
				state.inequalities.bottom[row][col] = sign
				clues.push({
					row, col, value: sign,
					type: 'bottom'
				})
			}
		})


		return {clues, state}
	}

	/** Shuffles by weight: the higher the weight of a kind of clue (`clueWeight`), the earlier it is tried. */
	protected override _shuffle(clues: FutoshikiClue[], config?: Partial<FutoshikiConfig>): FutoshikiClue[] {
		const valuesClue = config?.clueWeight?.values ?? 3
		const signsClue = config?.clueWeight?.signs ?? 1

		return shuffleWeighted<FutoshikiClue>(
			clues,
			item => item.type === 'value' ? valuesClue : signsClue
		)
	}

	/** Hides a value, or a sign. */
	protected override _hide(state: FutoshikiPuzzle, clue: FutoshikiClue) {
		const {row, col} = clue
		// Remove the clue from the puzzle
		if (clue.type === 'value') {
			state.givens[row][col] = null
		} else {
			state.inequalities[clue.type][row][col] = null
		}
	}

	/** Puts a value, or a sign, back. */
	protected override _restore(state: FutoshikiPuzzle, clue: FutoshikiClue) {
		const {row, col} = clue
		// Put the clue back in the puzzle
		if (clue.type === 'value') {
			state.givens[row][col] = clue.value
		} else {
			state.inequalities[clue.type][row][col] = clue.value
		}
	}

	/** Solves the puzzle with `solveFutoshiki`, which neither changes the puzzle nor keeps it. */
	protected override _solve(puzzle: FutoshikiPuzzle, config: Partial<FutoshikiConfig>): GeneratorSolveResult {
		return solveFutoshiki(puzzle, config)
	}
}

