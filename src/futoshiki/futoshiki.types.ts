/** A side of a cell. */
export type CellDirection = "top" | "bottom" | "left" | "right"

/** An inequality sign between two neighbour cells, or `null` when there is none. */
export type FutoshikiInequalityType = '<' | '>' | null

/** The coordinates of a cell: row and column, both starting at 0. */
export interface RowCol {
    row: number,
    col: number
}

/** A cell of a Futoshiki game. */
export interface FutoshikiCell {
    /** Row id. */
    row: number,
    /** Column id. */
    col: number,
    /** The real value - either from a generated puzzle or from the solver. */
    value: number,
    /** The value displayed for the puzzle (0 when hidden). */
    given: number,
    /** The value given by the user (0 when empty). */
    userValue: number,
    /** The sign between this cell and the cell on its right. */
    right: FutoshikiInequalityType,
    /** The sign between this cell and the cell below it. */
    bottom: FutoshikiInequalityType,
    /** The contradictions found by the validation of the user values. */
    contradiction: {
        /** The same value is in the same row or in the same column. */
        value: boolean,
        right: boolean,
        left: boolean,
        bottom: boolean,
        top: boolean,
    }
}

/**
 * A puzzle as the solver reads it: three n x n arrays containing the values and
 * the inequality signs (horizontally and vertically).
 */
export interface FutoshikiPuzzle {
    size: number,
    /** The displayed values, 0 for a hidden value. */
    givens: number[][],
    inequalities: {
        /** The sign between a cell and the cell on its right (`null` on the last column). */
        right: FutoshikiInequalityType[][]
        /** The sign between a cell and the cell below it (`null` on the last row). */
        bottom: FutoshikiInequalityType[][]
    }
}

/** The options of the solver and of the generator. */
export interface FutoshikiConfig {
    /** Search for the naked subsets (cells of a row or a column sharing the same candidates). */
    subsets: boolean,
    /** Allow the solver to make a guess when the logic alone is not enough. */
    guesses: boolean,
    /**
     * The maximum number of guesses of one search.
     * When it is reached, the solver stops without a verdict (`unresolved`) and never claims uniqueness.
     */
    maxGuesses: number
}
