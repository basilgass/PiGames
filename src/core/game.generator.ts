import type {GameConfigBase, GridSize, RowCol} from "./types/game.types"
import {validateInteger} from "../helpers/validate"
import {shuffleArray} from "../helpers/HelpersFunction"

/** What a generator needs to know of the answer of a solver. */
export interface GeneratorSolveResult {
	/** True when the solver proved that the puzzle has exactly one solution. */
	unique: boolean,
	/** The level of the puzzle, from the search that proved it unique; `null` when the search rated nothing. */
	difficultyRating: number | null
}

/** A clue of a puzzle: something displayed to the player, that the generator may hide. `type` tells what kind. */
export type PuzzleClue = RowCol & { type: string }

/**
 * Builds a puzzle with exactly one solution: a random complete grid is built with every clue displayed, then the
 * clues are shuffled and hidden one by one, and a clue is put back when the solver can no longer prove that the
 * solution is unique.
 *
 * The generator works on data, never on a game: there is no validation, no event and no history in the loop. A
 * game extends this class and writes the hooks (`_buildState`, `_hide`, `_restore`, `_solve`). `_shuffle` and
 * `_toPuzzle` have a default and can be overridden. `generate` is the only public method.
 *
 * The data are changed in place while the clues are hidden: the puzzle given to `_solve` is the working data
 * itself, so a solver must not modify it, nor keep it after it has answered.
 *
 * @typeParam Clue - a clue of the game
 * @typeParam State - the data that the clues are hidden from
 * @typeParam Puzzle - the puzzle that the solver reads and that `generate` returns; it is the same type as `State`
 * when the game has no other working data
 * @typeParam Config - the options of the solver and of the generator; `minDifficulty` and `maxAttempts` are the
 * ones used here
 */
export abstract class PuzzleGenerator<
	Clue extends PuzzleClue,
	State,
	Puzzle,
	Config extends Pick<GameConfigBase, 'minDifficulty' | 'maxAttempts'>
> {

	/**
	 * Generates a puzzle: the first one, or the best one when `minDifficulty` is given. A puzzle rated below
	 * `minDifficulty` is dropped and a new one is made, up to `maxAttempts` attempts (10 by default, the first one
	 * included). The rating of an attempt is the one of the last search that proved the puzzle unique, so it costs no
	 * extra search. When no attempt reaches the level, the best one is given (the first of them when several are as
	 * good).
	 *
	 * @param size - the number of rows and of columns of the grid; the game says which sizes are valid
	 * @param config - the options of the solver and of the generator
	 * @returns the generated puzzle
	 * @throws RangeError if `minDifficulty` is not an integer from 0 to 6, or `maxAttempts` from 1 to 20
	 */
	generate(size: GridSize, config: Partial<Config> = {}): Puzzle {
		const minDifficulty = validateInteger(config.minDifficulty ?? 0, 0, 6, 'difficulty')
		const maxAttempts = validateInteger(config.maxAttempts ?? 10, 1, 20, 'attempts')

		let best = this.#generateOne(size, config)

		for (let attempt = 1; attempt < maxAttempts && best.rating < minDifficulty; attempt++) {
			const next = this.#generateOne(size, config)
			if (next.rating > best.rating) best = next
		}

		return best.puzzle
	}

	/**
	 * Generates one puzzle, and rates it.
	 *
	 * @param size - the number of rows and of columns of the grid
	 * @param config - the options of the solver and of the generator
	 * @returns the puzzle, and its rating (the one of the last search that proved the puzzle unique)
	 */
	#generateOne(size: GridSize, config: Partial<Config>): { puzzle: Puzzle, rating: number } {
		const {state, clues} = this._buildState(size, config)
		let rating = 0

		for (const clue of this._shuffle(clues, config)) {
			this._hide(state, clue)

			const result = this._solve(this._toPuzzle(state), config)

			if (result.unique) {
				rating = result.difficultyRating ?? 0
			} else {
				this._restore(state, clue)
			}
		}

		return {puzzle: this._toPuzzle(state), rating}
	}

	/**
	 * Hook: builds a random complete grid, with every clue displayed. A new data object is made at each call, so the
	 * puzzles of two attempts never share an array.
	 *
	 * @param size - the number of rows and of columns of the grid
	 * @param config - the options of the solver and of the generator, as the caller gave them: a missing option has no
	 * default here, the game uses its own. A game that needs none of them can leave this parameter out
	 * @returns the data to hide the clues from, and the list of all the clues
	 * @throws Error if the size is not valid for the game, or if no grid could be built
	 */
	protected abstract _buildState(size: GridSize, config: Partial<Config>): { state: State, clues: Clue[] }

	/**
	 * Hook: gives the order in which the clues are tried: the earlier a clue is, the more likely it is hidden. By
	 * default, the order is uniform.
	 *
	 * @param clues - all the clues
	 * @param _config - the options of the generator (the weights of the clues, for instance)
	 * @returns the clues, shuffled
	 */
	protected _shuffle(clues: Clue[], _config: Partial<Config>): Clue[] {
		return shuffleArray(clues)
	}

	/**
	 * Hook: hides a clue in the data.
	 *
	 * @param state - the data of the generator
	 * @param clue - the clue to hide
	 */
	protected abstract _hide(state: State, clue: Clue): void

	/**
	 * Hook: puts a clue back in the data.
	 *
	 * @param state - the data of the generator
	 * @param clue - the clue to display again
	 */
	protected abstract _restore(state: State, clue: Clue): void

	/**
	 * Hook: gives the puzzle that the data stand for. By default, the data are the puzzle. A game whose data are not
	 * a puzzle must override it: the cast hides the difference from the compiler.
	 *
	 * @param state - the data of the generator
	 * @returns the puzzle given to the solver, and returned by `generate`
	 */
	protected _toPuzzle(state: State): Puzzle {
		return state as unknown as Puzzle
	}

	/**
	 * Hook: solves a puzzle with the solver of the game.
	 *
	 * @param puzzle - the puzzle; it must not be modified, nor kept
	 * @param config - the options of the solver
	 * @returns whether the solution is unique, and the level of the puzzle
	 */
	protected abstract _solve(puzzle: Puzzle, config: Partial<Config>): GeneratorSolveResult

}
