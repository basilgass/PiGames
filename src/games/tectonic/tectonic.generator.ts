import type {Difficulty, GridSize, RowCol} from "../../core/types/game.types"
import type {TectonicConfig, TectonicPuzzle} from "./tectonic.types"
import type {TakuzuConfig} from "../takuzu/takuzu.types"
import {type GeneratorSolveResult, PuzzleGenerator} from "../../core/game.generator"


interface TectonicValueClue extends RowCol {
	/** The kind of clue: always a value in Tectonic. */
	type: 'value',
	/** The value, 0 or 1. */
	value: number,
}

/** A clue of the puzzle. Tectonic has only the displayed values. */
type TectonicClue = TectonicValueClue
export const TECTONIC_PRESETS: Record<Difficulty, Partial<TectonicConfig>> = {
	easy: {maxRegionSize: 4, allowSingletons: true},
	medium: {maxRegionSize: 5, allowSingletons: true},
	hard: {maxRegionSize: 5, maxGuesses: 2, allowSingletons: false},
	expert: {maxRegionSize: 6, allowSingletons: false, maxGuesses: 4, minDifficulty: 2}
}


export function generateTectonic(size: GridSize, config?: Partial<TakuzuConfig>): TectonicPuzzle {
	return new TectonicGenerator().generate(size, config)
}

class TectonicGenerator extends PuzzleGenerator<TectonicClue, TectonicPuzzle, TectonicPuzzle, TectonicConfig> {
    protected override _buildState(size: GridSize): { state: TectonicPuzzle; clues: TectonicValueClue[] } {
        throw new Error("Method not implemented.")
    }
    protected override _hide(state: TectonicPuzzle, clue: TectonicValueClue): void {
        throw new Error("Method not implemented.")
    }
    protected override _restore(state: TectonicPuzzle, clue: TectonicValueClue): void {
        throw new Error("Method not implemented.")
    }
    protected override _solve(puzzle: TectonicPuzzle, config: Partial<TectonicConfig>): GeneratorSolveResult {
        throw new Error("Method not implemented.")
    }

}