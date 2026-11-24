export type CellDirection = "top"|"bottom"|"left"|"right"
export type FutoshikiInequalityType = '<'|'>'|null

export interface FutoshikiCell{
    row: number,        // row id
    col: number,        // column id
    value: number,      // the real value
    locked: boolean     // it's a given value - cannot be changed
    candidate: number|null,  // the value given by the user
    suggestion: number[]// list of suggestions
    inequality: Record<CellDirection, {
        value: FutoshikiInequalityType,
        visible: boolean
    }>
}

