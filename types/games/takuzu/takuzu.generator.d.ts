import type { TakuzuConfig, TakuzuPuzzle } from "./takuzu.types";
import type { Difficulty } from "../../core/types/game.types";
export declare const TAKUZU_PRESETS: Record<Difficulty, Partial<TakuzuConfig>>;
export declare function generateTakuzu(size: number, config?: Partial<TakuzuConfig>): TakuzuPuzzle;
//# sourceMappingURL=takuzu.generator.d.ts.map