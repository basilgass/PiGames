import type { GameConfigBase, RowCol } from "./types/game.types";
export interface GeneratorSolveResult {
    unique: boolean;
    difficultyRating: number | null;
}
export type PuzzleClue = RowCol & {
    type: string;
};
export declare abstract class PuzzleGenerator<Clue extends PuzzleClue, State, Puzzle, Config extends Pick<GameConfigBase, 'minDifficulty' | 'maxAttempts'>> {
    #private;
    generate(size: number, config?: Partial<Config>): Puzzle;
    protected abstract _buildState(size: number): {
        state: State;
        clues: Clue[];
    };
    protected _shuffle(clues: Clue[], _config: Partial<Config>): Clue[];
    protected abstract _hide(state: State, clue: Clue): void;
    protected abstract _restore(state: State, clue: Clue): void;
    protected _toPuzzle(state: State): Puzzle;
    protected abstract _solve(puzzle: Puzzle, config: Partial<Config>): GeneratorSolveResult;
}
//# sourceMappingURL=pigame.generator.d.ts.map