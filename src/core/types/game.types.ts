/** The name of a preset, from the easiest to the hardest. */
export type Difficulty = 'easy' | 'medium' | 'hard' | 'expert'

/** The coordinates of a cell: row and column, both starting at 0. */
export interface RowCol {
	/** The row, starting at 0. */
	row: number,
	/** The column, starting at 0. */
	col: number
}

/**
 * The size of a grid: its number of rows and of columns. A grid is not always a square, but a game can require one
 * (Futoshiki, Takuzu).
 */
export interface GridSize {
	/** The number of rows. */
	rows: number,
	/** The number of columns. */
	cols: number
}

/** A cell, with the value that the solver attaches to it. */
export interface RowColValue {
	/** The row of the cell, starting at 0. */
	row: number,
	/** The column of the cell, starting at 0. */
	col: number,
	/**
	 * The candidates of the cell as a bit mask: a single bit for a cell that has its value, several bits for a cell
	 * that is still ambiguous, and 0 when no value is possible (a contradiction).
	 */
	value: number
}

/** A side of a cell. */
export type CellDirection = "top" | "bottom" | "left" | "right"
/** A corner of a cell: the diagonal that goes from a cell to the one that touches it by a corner. */
export type CellDiagonalDirection = "top-left" | "top-right" | "bottom-left" | "bottom-right"

/**
 * What a cell has in every game: its place, the displayed value, the value and the notes of the player, and the
 * contradictions found by the validation. A game adds its own fields (the signs of Futoshiki).
 *
 * The values are numbers: the games of the library use 1 to n (Futoshiki) or 0 and 1 (Takuzu), and `null` is an empty cell.
 */
export interface CellTypeBase<ContradictionType extends ContradictionBase> {
	/** Row id, starting at 0. */
	row: number,
	/** Column id, starting at 0. */
	col: number,
	/** The value displayed for the puzzle (`null` when hidden). */
	given: number | null,
	/** The value given by the user (`null` when empty). */
	userValue: number | null,
	/**
	 * The notes of the player: a bit mask where the bit `v` is set when the value `v` is noted, and 0 means no note
	 * (it is never `null`). Use `getUserCandidates` to read it as a list of values.
	 */
	userCandidates: number,
	/** The contradictions found by the validation of the user values (`validateUserValues`). */
	contradiction: ContradictionType
}

/** The options of the solver, that every game has. */
export interface SolverConfig {
	/**
	 * The maximum number of guesses of one search.
	 * When it is reached, the solver stops without a verdict (`unresolved`) and never claims uniqueness.
	 * 0 means no guess at all: the logic alone.
	 *
	 * The solver of a game, called alone, has no limit by default (`Infinity`); the game itself limits it to 20 (see
	 * `GameConfigBase`).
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

/**
 * The options of the generator, that every game has, with the ones of the solver. A game adds its own options.
 * In a game, `maxGuesses` goes from 0 to 20 and is 20 by default.
 */
export interface GameConfigBase extends SolverConfig {

	/**
	 * Used by the generator: the lowest level wanted, from 0 to 6 (see `getDifficulty`). The generator makes
	 * new puzzles until one reaches the level, with a limit of attempts (`maxAttempts`); when the limit is
	 * reached, it gives the best puzzle that it made, which can be below the level. Without it (or 0), the first
	 * puzzle is given. The level must be reachable with the other options: from 2, `maxGuesses` must be at least
	 * the level minus 1.
	 *
	 * @default 0
	 * @throws RangeError when it is not an integer from 0 to 6
	 */
	minDifficulty?: number
	/**
	 * Used by the generator: the most puzzles that it makes to reach `minDifficulty`, the first one included.
	 * From 1 to 20, 10 by default. With 1, the first puzzle is given. Every attempt is a whole generation, so the
	 * time is multiplied by the number of attempts that are made: lower it with options that make the generation
	 * slow (a high `maxGuesses` on a large grid). It has no effect without `minDifficulty`.
	 *
	 * @default 10
	 * @throws RangeError when it is not an integer from 1 to 20
	 */
	maxAttempts?: number,
}

/**
 * The puzzle alone, without what the player entered: the number of rows and of columns, and the displayed values. A
 * game adds what else defines its puzzle (the signs of Futoshiki, the regions of Tectonic).
 */
export interface GamePuzzleBase extends GridSize {
	/** The displayed values, by row then by column; `null` for a hidden value. */
	givens: (number | null)[][]
}

/**
 * The whole state of a game, made of numbers, texts and arrays only: it can be saved as JSON and restored with
 * `fromSnapshot`. The solution and the contradictions are not saved, they are computed again.
 */
export interface GameSnapshotBase {
	/** A name chosen by the caller (the game does not use it). It can be an empty text. */
	id: string,
	/** The puzzle: the displayed values, and what else defines it for the game. */
	puzzle: GamePuzzleBase,
	/** The values entered by the player (`null` when empty). */
	userValues: (number | null)[][],
	/** The notes of the player, one bit mask per cell (see `CellTypeBase.userCandidates`). */
	userCandidates: number[][],
}

/** The contradictions of a cell: a flag for each kind. A cell has a contradiction when one of the flags is true. */
export type ContradictionBase = object

/**
 * The types of a game, gathered in one place: `GameFacade<Spec>` reads them as `Spec['cell']`, `Spec['puzzle']`...
 * A game writes an interface that extends it, with the precise types of the game.
 */
export interface GameSpec {
	/** The options of the solver and of the generator. */
	config: GameConfigBase,
	/** The contradictions of a cell. */
	contradiction: ContradictionBase,
	/** A cell of the grid. */
	cell: CellTypeBase<ContradictionBase>,
	/** The puzzle alone, as the solver reads it. */
	puzzle: GamePuzzleBase,
	/** The whole state of a game. */
	snapshot: GameSnapshotBase,
	/** The names of the techniques of the logic of the solver, used by the hints and the deductions. */
	technique: string
}