export type CellDirection = "top" | "bottom" | "left" | "right"
export type FutoshikiInequalityType = '<' | '>' | null

export interface FutoshikiCellView {
    row: number,        // row id
    col: number,        // column id
    value: number,      // the real value
    given: number | null,  // the value given by the user
    right: FutoshikiInequalityType,
    bottom: FutoshikiInequalityType
}

export interface FutoshikiPuzzle {
    size: number,
    givens: number[][],

}
