/**
 * Entry point of the library: everything that a user of `pigames` can import.
 *
 * The games are classes (`Futoshiki`, `Takuzu`, `Tectonic`) built on `GameFacade`, and the helpers they are built on stay
 * internal (`bits`, `grid`, `validate`).
 */

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

export * from "./helpers/HelpersFunction"

// ---------------------------------------------------------------------------
// The base of the games
// ---------------------------------------------------------------------------

/** The base class of the games: the state, the history, the events, the snapshots, the validation and the hints. */
export {GameFacade} from "./core/game.facade"

/** The types that a game gives to `GameFacade`, to write a new game. */
export type {
    CellTypeBase,
    ContradictionBase,
    GameConfigBase,
    GamePuzzleBase,
    GameSnapshotBase,
    GameSpec,
    SolverConfig,
} from "./core/types/game.types"

/** The types shared by the games: the coordinates, the size of a grid, the sides of a cell, and the events of the history. */
export type {CellDirection, Difficulty, GridSize, RowCol} from "./core/types/game.types"
export type {HintKind, HintType, SolverDeduction, SolverResult} from "./core/types/solver.types"
export type {
    PuzzleEvent,
    PuzzleGridEvent,
    PuzzleListener,
    PuzzleUserEvent,
    RecordItem
} from "./core/types/history.types"

// ---------------------------------------------------------------------------
// Futoshiki
// ---------------------------------------------------------------------------

/** The game: the only class that an interface needs. */
export {Futoshiki} from "./games/futoshiki/futoshiki"

/** The presets of difficulty for `Futoshiki.generate`, and the type of their names. */
export {FUTOSHIKI_PRESETS} from "./games/futoshiki/futoshiki.generator"

/** The solver, for the code that needs to solve or to rate a puzzle without a game (`solveFutoshiki(puzzle).difficultyRating`). */
export {solveFutoshiki} from "./games/futoshiki/futoshiki.solver"

/** The types of the data that the game gives and receives. */
export type {
    FutoshikiCell,
    FutoshikiConfig,
    FutoshikiDeductionTechnique,
    FutoshikiInequalityType,
    FutoshikiPuzzle,
    FutoshikiSnapshot,
    FutoshikiSpec,
} from "./games/futoshiki/futoshiki.types"

// ---------------------------------------------------------------------------
// Takuzu
// ---------------------------------------------------------------------------

/** The game: the only class that an interface needs. */
export {Takuzu} from "./games/takuzu/takuzu"

/** The presets of difficulty for `Takuzu.generate`. */
export {TAKUZU_PRESETS} from "./games/takuzu/takuzu.generator"

/** The solver, for the code that needs to solve a puzzle without a game. */
export {solveTakuzu} from "./games/takuzu/takuzu.solver"

/** The types of the data that the game gives and receives. */
export type {
    TakuzuCell,
    TakuzuConfig,
    TakuzuDeductionTechnique,
    TakuzuPuzzle,
    TakuzuSnapshot,
    TakuzuSpec,
} from "./games/takuzu/takuzu.types"

// ---------------------------------------------------------------------------
// Tectonic
// ---------------------------------------------------------------------------

/** The game: the only class that an interface needs. */
export {Tectonic} from "./games/tectonic/tectonic"

/** The presets of difficulty for `Tectonic.generate`. */
export {TECTONIC_PRESETS} from "./games/tectonic/tectonic.generator"

/** The solver, for the code that needs to solve or to rate a puzzle without a game. */
export {solveTectonic} from "./games/tectonic/tectonic.solver"

/** The types of the data that the game gives and receives. */
export type {
    TectonicCell,
    TectonicConfig,
    TectonicContradiction,
    TectonicDeductionTechnique,
    TectonicPuzzle,
    TectonicSnapshot,
    TectonicSpec,
} from "./games/tectonic/tectonic.types"
