import type {RowCol} from "./types/game.types"

/**
 * Raised when a grid cannot be solved; `cause` is the cell where the contradiction was found.
 * It is used inside the solvers to leave a branch of the search: it does not reach the user of the game.
 */
export class UnsolvableError extends Error {
	/** The text of the error: "Puzzle cannot be solved". */
	override message: string
	/** The cell where the contradiction was found. */
	override cause: RowCol

	/** @param value - the row and the column of the cell where the contradiction was found */
	constructor(value: RowCol) {
		super()
		this.message = "Puzzle cannot be solved"
		this.cause = value
	}
}

/**
 * Raised by the generator of Takuzu when it cannot fill a grid at random: too many attempts ended in a dead end.
 * The generator catches it and starts again with a new grid.
 */
export class RandomFillAttempts extends Error {

}