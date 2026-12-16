import type { RowCol } from "./types/game.types";
export declare class UnsolvableError extends Error {
    message: string;
    cause: RowCol;
    constructor(value: RowCol);
}
export declare class RandomFillAttempts extends Error {
}
//# sourceMappingURL=pigame.errors.d.ts.map