export interface RecordItem {
    row: number;
    col: number;
    prevValue: number | null;
    nextValue: number | null;
    kind: 'value' | 'candidate';
}
export interface PuzzleUserEvent {
    type: 'user';
    source: 'edit' | 'undo' | 'redo';
    changes: readonly Readonly<RecordItem>[];
}
export interface PuzzleGridEvent {
    type: 'grid';
    size: number;
}
export type PuzzleEvent = PuzzleGridEvent | PuzzleUserEvent;
export type PuzzleListener = (event: PuzzleEvent) => void;
//# sourceMappingURL=history.types.d.ts.map