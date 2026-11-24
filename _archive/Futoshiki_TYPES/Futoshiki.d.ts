import { FutoshikiCell } from "./FutoshikiCell";
import { FUTOSHIKI_STATE } from "./FutoshikiSolver";
export declare enum FUTOSHIKI_DIFFICULTY {
    EASY = 1,
    MEDIUM = 2,
    HARD = 3,
    EXTREME = 4
}
export declare class Futoshiki {
    #private;
    constructor(size: number);
    get size(): number;
    get cells(): Record<string, FutoshikiCell>;
    getRow(y: number): FutoshikiCell[];
    getColumn(x: number): FutoshikiCell[];
    static makeKey(x: number, y: number): string;
    parse(input: string): this;
    setValue(x: number, y: number, value: number): void;
    hasConstraint(key1: string, key2: string): boolean;
    setValueByKey(key: string, value: number): void;
    setConstraint(x1: number, y1: number, constraint: '<' | '>' | '^' | 'v', x2: number, y2: number): void;
    setConstraintByKey(key1: string, constraint: '<' | '>' | '^' | 'v', key2: string): void;
    removeConstraint(x1: any, y1: any, x2: any, y2: any): void;
    removeConstraintByKeys(key1: any, key2: any): void;
    toInputString(): string;
    toValuesString(): string;
    logCellsValues(): void;
    clone(): Futoshiki;
    copy(futoshiki: Futoshiki): void;
    getState(): FUTOSHIKI_STATE;
    isDirty(): boolean;
    numberEmptyCells(): number;
    adjacentCells(cell: FutoshikiCell): FutoshikiCell[];
    toArray(): number[][];
}
//# sourceMappingURL=Futoshiki.d.ts.map