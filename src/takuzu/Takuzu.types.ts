export interface TakuzuCell {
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
    /** The contradictions found by the validation of the user values (`validateUserValues`). */
    contradiction: {
        /** The same value is in the same row or in the same column. */
        value: boolean,
    }
}