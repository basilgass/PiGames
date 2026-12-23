import type {TakuzuConfig, TakuzuPuzzle} from "./takuzu.types"
import {solveTakuzu} from "./takuzu.solver"
import type {Difficulty, GridSize, RowCol} from "../../core/types/game.types"
import {forEach2D} from "../../helpers/grid"
import {type GeneratorSolveResult, PuzzleGenerator} from "../../core/game.generator"
import {fillTakuzuGrid} from "../../helpers/gridFillers/fillTakuzu"

/** A clue of the puzzle: a displayed value, that the generator may hide. */
interface TakuzuValueClue extends RowCol {
	/** The kind of clue: always a value in Takuzu. */
	type: 'value',
	/** The value, 0 or 1. */
	value: number,
}

/** A clue of the puzzle. Takuzu has only the displayed values. */
type TakuzuClue = TakuzuValueClue

/**
 * Ready-made options for `Takuzu.generate(size, config)`, one for each difficulty. Each preset is a
 * `Partial<TakuzuConfig>`: give it as it is, or spread it to change one option.
 *
 * - `easy`: the logic alone, with no guess
 * - `medium`: the logic alone, with the big holes (they are on by default, so it is the same as `easy` today)
 * - `hard`: with the big holes, at most 2 guesses
 * - `expert`: at most 4 guesses, and a puzzle of level 2 at least
 *
 * `maxGuesses` is a ceiling and the game gives 20 when an option says nothing: a preset that must give a puzzle for the
 * logic alone says `maxGuesses: 0`. Without it, the puzzles of `easy` needed 14 to 17 guesses (level 5).
 */
export const TAKUZU_PRESETS: Record<Difficulty, Partial<TakuzuConfig>> = {
	easy: {maxGuesses: 0},
	medium: {maxGuesses: 0, bigHoles: true},
	hard: {bigHoles: true, maxGuesses: 2},
	expert: {maxGuesses: 4, minDifficulty: 2}
}

/**
 * Generates a puzzle with exactly one solution (within the limit of guesses).
 *
 * A random complete grid is built and every value is displayed. The values are then shuffled and hidden one by
 * one: a value is put back when the solver can no longer prove that the solution is unique. With `minDifficulty`,
 * a puzzle rated below that level is dropped and a new one is made, up to `maxAttempts` attempts; when no attempt
 * reaches the level, the best one is given.
 *
 * @param size - the size of the grid: an even number from 4 to 20
 * @param config - the options given to the solver and to the generator
 * @returns the generated puzzle
 * @throws RangeError if the size is not from 4 to 20, if `minDifficulty` is not an integer from 0 to 6, or if
 * `maxAttempts` is not from 1 to 20
 * @throws Error if the size is odd, or if no grid could be built
 */
export function generateTakuzu(size: number, config?: Partial<TakuzuConfig>): TakuzuPuzzle {
	return new TakuzuGenerator().generate({rows: size, cols: size}, config)
}

/**
 * The generator of Takuzu (see `PuzzleGenerator`). The working data are a `TakuzuPuzzle`: hiding a clue writes
 * `null` in its `givens`. The order of the clues is uniform (the default of `_shuffle`).
 */
class TakuzuGenerator extends PuzzleGenerator<TakuzuClue, TakuzuPuzzle, TakuzuPuzzle, TakuzuConfig> {
	/** Builds a random complete grid, and the clues: every value. */
	protected override _buildState(size: GridSize): { clues: TakuzuClue[]; state: TakuzuPuzzle } {
		const grid = fillTakuzuGrid(size.rows)
		const state: TakuzuPuzzle = {
			rows: size.rows, cols: size.cols,
			givens: grid
		}

		const clues: TakuzuClue[] = []

		forEach2D(grid, (value, row, col) => {
			clues.push({row, col, value, type: "value"})
		})

		return {clues, state}
	}

	/** Hides a value. */
	protected override _hide(state: TakuzuPuzzle, clue: TakuzuValueClue) {
		const {row, col} = clue

		state.givens[row][col] = null
	}

	/** Puts a value back. */
	protected override _restore(state: TakuzuPuzzle, clue: TakuzuValueClue) {
		const {row, col} = clue

		state.givens[row][col] = clue.value
	}

	/** Solves the puzzle with `solveTakuzu`, which neither changes the puzzle nor keeps it. */
	protected override _solve(puzzle: TakuzuPuzzle, config: Partial<TakuzuConfig>): GeneratorSolveResult {
		return solveTakuzu(puzzle, config)
	}
}
