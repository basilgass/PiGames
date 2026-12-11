import type {RowCol} from "./types/game.types"

/** Raised when a grid cannot be solved; `cause` is the cell where the contradiction was found. */
export class UnsolvableError extends Error {
	override message: string
	override cause: RowCol

	constructor(value: RowCol) {
		super()
		this.message = "Puzzle cannot be solved"
		this.cause = value
	}
}

export class RandomFillAttemps extends Error {

}