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

/**
 * Runs the reading of one cell of a text, and tells where it is when it fails. It is meant for `_parseText`: the
 * message of the error gives the line and the column (starting at 1), as `parse` promises, and `cause` keeps the
 * original error.
 *
 * Every error is wrapped, even one that already has a position: do not nest two calls for the same cell.
 *
 * @typeParam T - what the reading gives
 * @param row - the line of the cell in the text, starting at 0 (the message adds 1)
 * @param col - the column of the cell in the text, starting at 0 (the message adds 1)
 * @param read - the reading of the cell
 * @returns what `read` gives
 * @throws Error `Line {row + 1}, column {col + 1} : {reason}`, when `read` throws; the reason is the message of
 * the error (or the thrown value written as a text), and `cause` is the thrown value itself
 */
export function withPosition<T>(row: number, col: number, read: () => T): T {
	try {
		return read()
	} catch (e) {
		const reason = e instanceof Error ? e.message : String(e)
		throw new Error(`Line ${row + 1}, column ${col + 1} : ${reason}`, {cause: e})
	}
}