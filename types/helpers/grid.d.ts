import type { CellDirection } from "../core/types/game.types";
type ReadonlyGrid<T> = readonly (readonly T[])[];
export declare function forEach2D<T>(grid: ReadonlyGrid<T>, callback: (value: T, row: number, col: number, grid: ReadonlyGrid<T>) => void): void;
export declare function forEachInColumn<T>(grid: ReadonlyGrid<T>, col: number, callback: (value: T, row: number, col: number, grid: ReadonlyGrid<T>) => void): void;
export declare function forEachInRow<T>(grid: ReadonlyGrid<T>, row: number, callback: (value: T, row: number, col: number, grid: ReadonlyGrid<T>) => void): void;
export declare function forEachInOrthogonal<T>(grid: ReadonlyGrid<T>, row: number, col: number, callback: (value: T, row: number, col: number, grid: ReadonlyGrid<T>) => void, includeSelf?: boolean): void;
export declare function map2D<T, U>(grid: ReadonlyGrid<T>, callback: (value: T, row: number, col: number, grid: ReadonlyGrid<T>) => U): U[][];
export interface TFilter2D<T> {
    row: number;
    col: number;
    value: T;
}
export declare function filter2D<T>(grid: ReadonlyGrid<T>, callback: (value: T, row: number, col: number, grid: ReadonlyGrid<T>) => boolean): TFilter2D<T>[];
export declare function createGrid<T>(size: number, callback: (row: number, col: number) => T): T[][];
export declare function every2D<T>(grid: ReadonlyGrid<T>, callback: (value: T, row: number, col: number, grid: ReadonlyGrid<T>) => boolean): boolean;
export declare function some2D<T>(grid: ReadonlyGrid<T>, callback: (value: T, row: number, col: number, grid: ReadonlyGrid<T>) => boolean): boolean;
export declare function getOrthogonals<T>(grid: ReadonlyGrid<T>, row: number, col: number, includeSelf?: boolean): T[];
export interface GridCellAdjacent<T> {
    top: T | null;
    bottom: T | null;
    left: T | null;
    right: T | null;
}
export declare function getAdjacentCells<T>(grid: ReadonlyGrid<T>, row: number, col: number, offset?: number): GridCellAdjacent<T>;
export declare function isGridSquare(grid: unknown[][], targetSize?: number): boolean;
export declare function getCell(grid: number[][], row: number, col: number): number | null;
export declare function getNeighbours<T>(grid: T[][], row: number, col: number, direction: CellDirection, maxNeighbours?: number): T[];
export {};
//# sourceMappingURL=grid.d.ts.map