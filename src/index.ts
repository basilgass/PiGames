/**
 * Entry point of the library: everything that a user of `pigames` can import.
 *
 * The games are classes (`Futoshiki`, `Takuzu`) built on `GameFacade`, and the helpers they are built on stay
 * internal (`bits`, `grid`, `validate`).
 */

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

export * from "./HelpersFunction"

// ---------------------------------------------------------------------------
// The base of the games
// ---------------------------------------------------------------------------

/** The base class of the games: the state, the history, the events, the snapshots, the validation and the hints. */
export {GameFacade} from "./pigame.facade"

/** The types that a game gives to `GameFacade`, to write a new game. */
export type {
    CellTypeBase,
    ContradictionBase,
    GameConfigBase,
    GamePuzzleBase,
    GameSnapshotBase,
    GameSpec,
    SolverConfig,
} from "./types/game.types"

/** The types shared by the games: the coordinates, the sides of a cell, and the events of the history. */
export type {CellDirection, Difficulty, RowCol} from "./types/game.types"
export type {HintKind, HintType, SolverDeduction, SolverResult} from "./types/solver.types"
export type {
    PuzzleEvent,
    PuzzleGridEvent,
    PuzzleListener,
    PuzzleUserEvent,
    RecordItem
} from "./types/history.types"

// ---------------------------------------------------------------------------
// Futoshiki
// ---------------------------------------------------------------------------

/** The game: the only class that an interface needs. */
export {Futoshiki} from "./futoshiki/futoshiki"

/** The presets of difficulty for `Futoshiki.generate`, and the type of their names. */
export {FUTOSHIKI_PRESETS} from "./futoshiki/futoshiki.generator"

/** The solver, for the code that needs to solve or to rate a puzzle without a game. */
export {rateDifficulty, solveFutoshiki} from "./futoshiki/futoshiki.solver"

/** The types of the data that the game gives and receives. */
export type {
    FutoshikiCell,
    FutoshikiConfig,
    FutoshikiDeductionTechnique,
    FutoshikiInequalityType,
    FutoshikiPuzzle,
    FutoshikiSnapshot,
    FutoshikiSpec,
} from "./futoshiki/futoshiki.types"

// ---------------------------------------------------------------------------
// Takuzu
// ---------------------------------------------------------------------------

/** The game: the only class that an interface needs. */
export {Takuzu} from "./takuzu/Takuzu"

/** The presets of difficulty for `Takuzu.generate`. */
export {TAKUZU_PRESETS} from "./takuzu/Takuzu.generator"

/** The solver, for the code that needs to solve a puzzle without a game. */
export {solveTakuzu} from "./takuzu/Takuzu.solver"

/** The types of the data that the game gives and receives. */
export type {
    TakuzuCell,
    TakuzuConfig,
    TakuzuDeductionTechnique,
    TakuzuPuzzle,
    TakuzuSnapshot,
    TakuzuSpec,
} from "./takuzu/Takuzu.types"
