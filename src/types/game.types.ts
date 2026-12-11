/** The name of a preset, from the easiest to the hardest. */
export type Difficulty = 'easy' | 'medium' | 'hard' | 'expert'

/** The coordinates of a cell: row and column, both starting at 0. */
export interface RowCol {
	/** The row, starting at 0. */
	row: number,
	/** The column, starting at 0. */
	col: number
}

export interface RowColValue {
	row: number,
	col: number,
	value: number | null
}

/** A side of a cell. */
export type CellDirection = "top" | "bottom" | "left" | "right"

export interface CellTypeBase<ContradictionType extends ContradictionBase> {
	row: number,
	col: number,
	given: number | null,
	userValue: number | null,
	userCandidates: number,
	contradiction: ContradictionType
}

export interface SolverConfig {
	/**
	 * The maximum number of guesses of one search.
	 * When it is reached, the solver stops without a verdict (`unresolved`) and never claims uniqueness.
	 * 0 means no guess at all, like `guesses: false`.
	 *
	 * @default Infinity
	 */
	maxGuesses: number,
	/**
	 * Used by the solver: list the cells found by the logic in `SolverResult.deductions`.
	 * Off by default, because the generator calls the solver thousands of times.
	 *
	 * @default false
	 */
	trackDeductions: boolean,
}

export interface GameConfigBase extends SolverConfig {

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
}

export interface GamePuzzleBase {
	size: number,
	givens: (number | null)[][]
}

export interface GameSnapshotBase {
	/** A name chosen by the caller (the game does not use it). It can be an empty text. */
	id: string,
	/** The puzzle: the displayed values and the signs. */
	puzzle: GamePuzzleBase,
	/** The values entered by the player (null when empty). */
	userValues: (number | null)[][],
	userCandidates: number[][],
}

export type ContradictionBase = Record<string, boolean>

export interface GameSpec {
	config: GameConfigBase,
	contradiction: ContradictionBase,
	cell: CellTypeBase<ContradictionBase>,
	puzzle: GamePuzzleBase,
	snapshot: GameSnapshotBase,
	technique: string
}