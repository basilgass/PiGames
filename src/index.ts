/**
 * Entry point of the library: everything that a user of `pigames` can import.
 *
 * The games are classes, and the helpers they are built on stay internal (`bits`, `grid`, `validate`).
 */

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

export * from "./HelpersFunction"

// ---------------------------------------------------------------------------
// Futoshiki
// ---------------------------------------------------------------------------

/** The game: the only class that an interface needs. */
export {Futoshiki} from "./futoshiki/futoshiki"

/** The presets of difficulty for `Futoshiki.generate`, and the type of their names. */
export {FUTOSHIKI_PRESETS} from "./futoshiki/futoshiki.generator"
export type {Difficulty} from "./futoshiki/futoshiki.generator"

/** The solver, for the code that needs to solve or to rate a puzzle without a game. */
export {rateDifficulty, solveFutoshiki} from "./futoshiki/futoshiki.solver"
export type {SolverDeduction, SolverResult} from "./futoshiki/futoshiki.solver"

/** The types of the data that the game gives and receives. */
export type {
    CellDirection,
    FutoshikiCell,
    FutoshikiConfig,
    FutoshikiDeductionTechnique,
    FutoshikiInequalityType,
    FutoshikiPuzzle,
    FutoshikiSnapshot,
    HintKind,
    HintType,
    PuzzleEvent,
    PuzzleGridEvent,
    PuzzleListener,
    PuzzleUserEvent,
    RecordItem,
    RowCol
} from "./futoshiki/futoshiki.types"
