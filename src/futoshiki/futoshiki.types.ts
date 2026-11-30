export type CellDirection = "top" | "bottom" | "left" | "right"
export type FutoshikiInequalityType = '<' | '>' | null

export interface RowCol {
    row: number,
    col: number
}
export interface FutoshikiCell {
    row: number,        // row id
    col: number,        // column id
    value: number,      // the real value - either from a generated puzzle or from the solver.
    given: number,      // the value displayed for the puzzle
    candidate: number,  // the value given by the user
    right: FutoshikiInequalityType,
    bottom: FutoshikiInequalityType,
    contradiction: {
        value: boolean,
        right: boolean,
        left: boolean,
        bottom: boolean,
        top: boolean,
    }
}

// Three nxn array containing the values, the inequality signs horizontally and vertically.
export interface FutoshikiPuzzle {
    size: number,
    givens: number[][],
    inequalities: {
        right: FutoshikiInequalityType[][]
        bottom: FutoshikiInequalityType[][]
    }
}

export interface FutoshikiConfig {
    subsets: boolean,
    guesses: boolean,
    maxGuesses: number
}