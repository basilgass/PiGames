import type {PuzzleListener, RecordItem} from "../futoshiki/futoshiki.types"
import type {TakuzuCell} from "./Takuzu.types"


export class Takuzu {
    /** The number of rows (and of columns) of the grid; 0 while the game is empty. */
    #size = 0
    /** The smallest size of a grid. */
    readonly #minSize = 3
    /** The greatest size of a grid. */
    readonly #maxSize = 9
    #cells: TakuzuCell[][] = []

    /** True when the puzzle has exactly one solution, `null` while it is not known. */
    #isSolvable: boolean | null = null
    /** The unique solution of the puzzle; empty when it is not known, or when there is no unique solution. */
    #solution: number[][] = []

    /** The number of steps that are undone: 0 is the present, and the steps before this number can be redone. */
    #historyId = 0
    /** The greatest number of steps that the history keeps. */
    #historyMaxSize = 300
    /** The steps of the player, the latest first. A step is the list of the changes of one move. */
    #historyStack: RecordItem[][] = []

    /** The functions given to `onChange`. */
    #listeners = new Set<PuzzleListener>()

    /** Creates an empty game, without any grid. */
    constructor() {
        return this
    }
}