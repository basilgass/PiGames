
// ---------------------------------------------------------------------------
// History and events
// ---------------------------------------------------------------------------

import type {GridSize} from "./game.types"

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
	/** The number of rows and of columns of the new grid. */
	size: GridSize
}

/** What the listeners of `onChange` receive. */
export type PuzzleEvent = PuzzleGridEvent | PuzzleUserEvent

/** A function that `onChange` calls when the game changes. */
export type PuzzleListener = (event: PuzzleEvent) => void
