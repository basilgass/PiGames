import { Futoshiki } from "./Futoshiki";
export declare enum FUTOSHIKI_STATE {
    SOLVED = 1,
    NOT_VALID = -1,
    DIRTY = 0
}
export declare enum FUTOSHIKI_SOLUTION {
    NOT_YET_SOLVED = -1,
    NO_SOLUTION = 0,
    UNIQUE = 1,
    MULTI = 2
}
export interface FUTOSHIKI_GUESS {
    futoshiki: Futoshiki;
    state: FUTOSHIKI_STATE;
}
export declare class FutoshikiSolver {
    #private;
    constructor(futoshiki: Futoshiki);
    get original(): Futoshiki;
    get futoshiki(): Futoshiki;
    reset(futoshiki?: Futoshiki): void;
    setAsClean(): void;
    get solvedSteps(): number;
    set solvedSteps(value: number);
    get guessId(): number;
    set guessId(value: number);
    get guesses(): FUTOSHIKI_GUESS[];
    set guesses(value: FUTOSHIKI_GUESS[]);
    get snapshot(): Futoshiki;
    get numberOfGuesses(): number;
    get solvedStepsMaxIteration(): number;
    set solvedStepsMaxIteration(value: number);
    solve(): FUTOSHIKI_SOLUTION;
    getState(): FUTOSHIKI_SOLUTION;
    setPossibleValues(): void;
    filterValuesByRowAndColumm(): void;
    filterUniquePossibility(): void;
    private filtertUniquePossibilityInCells;
    filterChains(): void;
    filterPairs(): void;
    private filterPairsInCells;
}
//# sourceMappingURL=FutoshikiSolver.d.ts.map