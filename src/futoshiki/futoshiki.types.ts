// ---------------------------------------------------------------------------
// Basic types
// ---------------------------------------------------------------------------

/** A side of a cell. */
export type CellDirection = "top" | "bottom" | "left" | "right"

/** An inequality sign between two neighbour cells, or `null` when there is none. */
export type FutoshikiInequalityType = '<' | '>' | null

/** The coordinates of a cell: row and column, both starting at 0. */
export interface RowCol {
    /** The row, starting at 0. */
    row: number,
    /** The column, starting at 0. */
    col: number
}

// ---------------------------------------------------------------------------
// The game
// ---------------------------------------------------------------------------

/** A cell of a Futoshiki game. */
export interface FutoshikiCell {
    /** Row id. */
    row: number,
    /** Column id. */
    col: number,
    /** The value displayed for the puzzle (0 when hidden). */
    given: number,
    /** The value given by the user (0 when empty). */
    userValue: number,
    /**
     * The notes of the player: a bit mask where the bit `v` is set when the value `v` is noted.
     * Use `getUserCandidates` to read it as a list of values.
     */
    userCandidates: number,
    /** The sign between this cell and the cell on its right. */
    right: FutoshikiInequalityType,
    /** The sign between this cell and the cell below it. */
    bottom: FutoshikiInequalityType,
    /** The contradictions found by the validation of the user values (`validateUserValues`). */
    contradiction: {
        /** The same value is in the same row or in the same column. */
        value: boolean,
        /** The sign on the right of the cell is not respected. */
        right: boolean,
        /** The sign on the left of the cell (stored by its left neighbour) is not respected. */
        left: boolean,
        /** The sign below the cell is not respected. */
        bottom: boolean,
        /** The sign above the cell (stored by its upper neighbour) is not respected. */
        top: boolean,
    }
}

/**
 * A puzzle as the solver reads it: three n x n arrays containing the values and
 * the inequality signs (horizontally and vertically).
 */
export interface FutoshikiPuzzle {
    /** The number of rows (and of columns), from 3 to 9. */
    size: number,
    /** The displayed values, 0 for a hidden value. */
    givens: number[][],
    /** The signs between neighbour cells, each one stored once: on the left (or upper) cell of the pair. */
    inequalities: {
        /** The sign between a cell and the cell on its right (`null` on the last column). */
        right: FutoshikiInequalityType[][]
        /** The sign between a cell and the cell below it (`null` on the last row). */
        bottom: FutoshikiInequalityType[][]
    }
}

/**
 * The whole state of a game, made of numbers, texts and arrays only: it can be saved as JSON and restored with
 * `fromSnapshot`. The solution and the contradictions are not saved, they are computed again.
 */
export interface FutoshikiSnapshot {
    /** A name chosen by the caller (the game does not use it). It can be an empty text. */
    id: string,
    /** The puzzle: the displayed values and the signs. */
    puzzle: FutoshikiPuzzle,
    /** The values entered by the player (0 when empty). */
    userValues: number[][],
    /** The notes of the player, one bit mask per cell (see `FutoshikiCell.userCandidates`). */
    userCandidates: number[][]
}

// ---------------------------------------------------------------------------
// The options of the solver and of the generator
// ---------------------------------------------------------------------------

/** The options of the solver and of the generator. */
export interface FutoshikiConfig {
    /**
     * Search for the naked subsets (cells of a row or a column sharing the same candidates).
     *
     * @default true
     */
    subsets: boolean,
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
     * Used by the generator: the weight of each kind of clue when they are shuffled before being hidden.
     * The higher the weight, the earlier the clue is tried, so the more likely it is hidden in the final puzzle.
     * Values at 3 and signs at 1 (default) give few displayed values and many signs. A weight must be a finite
     * number above 0; a weight that is not given keeps its default.
     *
     * @default {values: 3, signs: 1}
     */
    clueWeight: {
        values: number,
        signs: number
    },
    /**
     * Used by the solver: list the cells found by the logic in `SolverResult.deductions`.
     * Off by default, because the generator calls the solver thousands of times.
     *
     * @default false
     */
    trackDeductions: boolean,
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
    maxAttempts?: number
}

// ---------------------------------------------------------------------------
// Hints
// ---------------------------------------------------------------------------

/** The way the logic of the solver finds a value. */
export type FutoshikiDeductionTechnique = 'single' | 'inequality' | 'hidden single' | 'subset'

/** What a hint is about: a value of the player that is wrong, or the technique that finds the next value. */
export type HintKind = 'wrong' | FutoshikiDeductionTechnique

/** A hint: the cell to look at, its right value, and why. */
export interface HintType {
    /** The row of the cell, starting at 0. */
    row: number,
    /** The column of the cell, starting at 0. */
    col: number,
    /** The value of the solution for this cell. */
    value: number,
    /** `wrong` for a wrong value of the player, otherwise the technique of the logic that finds the value. */
    kind: HintKind
}

// ---------------------------------------------------------------------------
// History and events
// ---------------------------------------------------------------------------

/** One change of one cell, as the history keeps it. For the notes, the values are bit masks. */
export interface RecordItem {
    /** The row of the cell, starting at 0. */
    row: number,
    /** The column of the cell, starting at 0. */
    col: number,
    /** The value (or the mask of notes) before the change. */
    prevValue: number | null,
    /** The value (or the mask of notes) after the change. */
    nextValue: number | null,
    /** The value of the player, or the notes of the player. */
    kind: 'value' | 'candidate'
}

/**
 * The values or the notes of the player have changed.
 * `changes` holds the net effect on each cell: one entry per cell and per kind, from the value before the
 * call to the value after it, and the cells that are back to their first value are not listed.
 * It is read only (and frozen).
 */
export interface PuzzleUserEvent {
    /** The kind of event: `user` for the values and the notes of the player. */
    type: 'user',
    /** What changed the game: the player (`edit`), `undo` or `redo`. */
    source: 'edit' | 'undo' | 'redo',
    /** The net change of each cell, from before the call to after it. */
    changes: readonly Readonly<RecordItem>[]
}

/** The whole game has been replaced: read `grid` again. The history is empty. */
export interface PuzzleGridEvent {
    /** The kind of event: `grid` when the whole game is replaced. */
    type: 'grid',
    /** The size of the new grid. */
    size: number
}

/** What the listeners of `onChange` receive. */
export type PuzzleEvent = PuzzleGridEvent | PuzzleUserEvent

/** A function that `onChange` calls when the game changes. */
export type PuzzleListener = (event: PuzzleEvent) => void
