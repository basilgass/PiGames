export interface TakuzuCell {
	/** Row id. */
	row: number,
	/** Column id. */
	col: number,
	/** The value displayed for the puzzle (0 when hidden). */
	given: number | null,
	/** The value given by the user (0 when empty). */
	userValue: number | null,
	/**
	 * The notes of the player: a bit mask where the bit `v` is set when the value `v` is noted.
	 * Use `getUserCandidates` to read it as a list of values.
	 */
	userCandidates: number | null,
	/** The contradictions found by the validation of the user values (`validateUserValues`). */
	contradiction: {
		/** The same value is in the same row or in the same column. */
		value: boolean,
	}
}

export interface TakuzuConfig {
	bigHoles: boolean,
	/**
	 * Allow the solver to make a guess when the logic alone is not enough.
	 *
	 * @default true
	 */
	guesses: boolean,
	/**
	 * The maximum number of guesses of one search.
	 * When it is reached, the solver stops without a verdict (`unresolved`) and never claims uniqueness.
	 * 0 means no guess at all, like `guesses: false`.
	 *
	 * @default Infinity
	 */
	maxGuesses: number,
	/**
	 * Used by the generator: the lowest level wanted, from 0 to 6 (see `rateDifficulty`). The generator makes
	 * new puzzles until one reaches the level, with a limit of attempts (`maxAttempts`); when the limit is
	 * reached, it gives the best puzzle that it made, which can be below the level. Without it (or 0), the first
	 * puzzle is given. The level must be reachable with the other options: from 2, `guesses` must be on and
	 * `maxGuesses` at least the level minus 1.
	 *
	 * @default 0
	 * @throws RangeError when it is not an integer from 0 to 6
	 */
	minDifficulty?: number
	/**
	 * Used by the generator: the most puzzles that it makes to reach `minDifficulty`, the first one included.
	 * From 1 to 20, 10 by default. With 1, the first puzzle is given. Every attempt is a whole generation, so the
	 * time is multiplied by the number of attempts that are made: lower it with options that make the generation
	 * slow (no `maxGuesses` on a 8x8 or a 9x9). It has no effect without `minDifficulty`.
	 *
	 * @default 10
	 * @throws RangeError when it is not an integer from 1 to 20
	 */
	maxAttempts?: number,
	/**
	 * Used by the solver: list the cells found by the logic in `SolverResult.deductions`.
	 * Off by default, because the generator calls the solver thousands of times.
	 *
	 * @default false
	 */
	trackDeductions: boolean,
}

export interface TakuzuPuzzle {
	/** The number of rows (and of columns), from 8 to 20. */
	size: number,
	/** The displayed values, 0 for a hidden value. */
	givens: (number | null)[][],
}

export type TakuzuDeductionTechnique = 'single' | 'hole' | 'remaining'

export interface TakuzuSnapshot {
	/** A name chosen by the caller (the game does not use it). It can be an empty text. */
	id: string,
	/** The puzzle: the displayed values and the signs. */
	puzzle: TakuzuPuzzle,
	/** The values entered by the player (null when empty). */
	userValues: (number | null)[][],
}