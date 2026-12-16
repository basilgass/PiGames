import type { FutoshikiConfig, FutoshikiPuzzle } from "./futoshiki.types";
import type { Difficulty } from "../../core/types/game.types";
export declare const FUTOSHIKI_PRESETS: Record<Difficulty, Partial<FutoshikiConfig>>;
export declare function generateFutoshiki(size: number, config?: Partial<FutoshikiConfig>): FutoshikiPuzzle;
//# sourceMappingURL=futoshiki.generator.d.ts.map