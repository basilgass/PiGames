# Futoshiki - API

This page describes the `Futoshiki` class, the **facade** of the game: everything needed to build an interface (grid, player input, checking, hints, undo) without knowing the solver or the generator.

```ts
import {Futoshiki} from "pigames"
```

The tables of members, fields and types of this page are **generated** from the types and the JSDoc of the code (`npm run docs:sync`): they cannot drift from the API.

## Overview

- `Futoshiki` holds **the state of a game**: a grid of cells, with the displayed values (`given`), the inequality signs between neighbour cells, the values entered by the player (`userValue`) and the player's notes (`userCandidates`).
- Most of the members come from `GameFacade`, the base class that `Futoshiki` shares with the other games of the library (`Takuzu`): the history, the events, the snapshots, the validation, the hints and the notes work the same way in all of them. `Futoshiki` adds the signs between the cells and its own rules.
- Rows and columns start at **0**. The grid is a **square**, from **3 to 9** rows and as many columns. The size is given as a number (`6`) or as `{rows: 6, cols: 6}`; a grid that is not a square is refused. An empty cell is `null`.
- The facade draws nothing. It keeps the history of the player's moves (`undo`, `redo`) and **tells the interface** when something changes (`onChange`).
- A new game is **empty** (0 rows and 0 columns): fill it with `generate`, `parse`, `fromPuzzle`, `fromSnapshot` or `emptyGrid`.
- Most of the writing methods return the game (`this`) and can be chained.

## Quick start

```ts
const game = new Futoshiki().generate(6, {maxGuesses: 2})  // a 6x6 puzzle with one solution

game.rows                     // 6
game.getSize()                // {rows: 6, cols: 6}
game.grid[0][0].given         // the displayed value (null = hidden)
game.grid[0][0].right         // '<', '>' or null: the sign between (0,0) and (0,1)

game.setUserValue(1, 2, 4)    // the player writes 4 (refused on a cell of the puzzle)
game.validateUserValues()     // updates the contradictions (duplicates, signs that are not respected)
game.hasContradiction(game.grid[1][2])

game.undo()                   // cancels the last move
game.hint()                   // { row, col, value, kind }: the next cell to find
game.getDifficulty()          // the level of the puzzle, from 0 to 6
game.isSolved()               // true when the whole grid is right
```

A grid built by hand, or read from a text:

```ts
const built = new Futoshiki()
    .emptyGrid(4)
    .setGiven(0, 0, 3)
    .setSign(1, 1, '>', 'bottom')   // the cell (1,1) is greater than (2,1)

const fromText = new Futoshiki().parse([
    '3 _<_ _',
    '       ',
    '_ _ _ _',
    '  v    ',
    '_ _ _ _',
    '       ',
    '_ _ _ _',
].join('\n'))
```

## Data model

### `FutoshikiCell`

A cell of the grid, `game.grid[row][col]`.

<!--@include: ./_generated/fields-FutoshikiCell.md-->

- A sign is always stored on the **left** cell (`right`) or on the **upper** cell (`bottom`). The last column has no `right`, the last row has no `bottom`.
- `<` means "this cell is smaller than its neighbour", `>` means "greater".
- The value that a cell shows is `getCellValue(cell)`: the given value if there is one, otherwise the player's.

The `contradiction` object is filled by `validateUserValues()`:

| Field | True when |
|---|---|
| `value` | the same value is in the row or in the column |
| `right`, `bottom` | the sign stored on the cell is not respected |
| `left`, `top` | the sign stored on the neighbour (on the left, above) is not respected |

`hasContradiction(cell)` is true when one of them is.

### `FutoshikiPuzzle`

The puzzle alone, without what the player entered, as the solver reads it.

<!--@include: ./_generated/fields-FutoshikiPuzzle.md-->

### `FutoshikiSnapshot`

The whole state of a game, with nothing computed: the puzzle, the player's values and notes (one bit mask per cell), and an `id` chosen by the caller (it can be `""`). A snapshot holds only numbers, texts and arrays: it can be saved as JSON (`localStorage`, a file, the network).

<!--@include: ./_generated/fields-FutoshikiSnapshot.md-->

### Other types

<!--@include: ./_generated/type-FutoshikiInequalityType.md-->

<!--@include: ./_generated/type-CellDirection.md-->

<!--@include: ./_generated/fields-RecordItem.md-->

## The `Futoshiki` class

<!--@include: ./_generated/constructors-Futoshiki.md-->

### Accessors

<!--@include: ./_generated/members-Futoshiki-accessors.md-->

### Creating a game

<!--@include: ./_generated/members-Futoshiki-creating-a-game.md-->

**Format of the text of `parse`**: `2n-1` lines of `2n-1` characters (shorter lines are padded with spaces). The lines and the columns of the text start at 0:

| Line | Column | Content |
|---|---|---|
| even | even | a value from 1 to n, or `_` or a space for an empty cell (`0` is not a value: it is refused) |
| even | odd | `<`, `>` or a space: the sign between two cells of a row |
| odd | even | `^` (the upper cell is smaller), `v` (the upper cell is greater) or a space |
| odd | odd | a space |

When the text is invalid, `parse` throws an error that gives the **line and the column** of the text (both starting at **1**, as the user reads it, whereas the table above counts from 0), with the original error in `cause`. The game is **not changed**: nothing is replaced and no event is emitted.

### Loading and saving a game

<!--@include: ./_generated/members-Futoshiki-loading-and-saving-a-game.md-->

`fromPuzzle`, `fromSnapshot`, `generate`, `parse` and `emptyGrid` **replace the whole game**: the history is emptied and the `grid` event is emitted.

`share()` writes the puzzle in the format of `parse` (`parse(share())` gives back the same puzzle): the displayed values and the signs, never the values and the notes of the player.

### Validating data

Before loading data that comes from outside (a file, a link, the network), these methods tell if it is valid **without changing the game**. The loading methods (`fromPuzzle`, `fromSnapshot`, `generate`) throw an error that tells what is wrong instead.

<!--@include: ./_generated/members-Futoshiki-validation-of-the-data.md-->

A value must be `null` (empty) or an integer of the game, from 1 to the number of rows here. `0`, a decimal number, `NaN` or a text are refused.

### Reading the grid

<!--@include: ./_generated/members-Futoshiki-reading-the-grid.md-->

### Editing the puzzle

For a grid editor.

<!--@include: ./_generated/members-Futoshiki-editing-the-puzzle.md-->

These methods forget the known solution, but they change neither the history nor the events: they are made to build a puzzle, not to play.

### The values and the notes of the player

<!--@include: ./_generated/members-Futoshiki-the-values-and-the-notes-of-the-player.md-->

Every move is kept in the history and **emits a `user` event**. Writing the same value twice is not a move: nothing is kept and nothing is emitted.

The notes of a cell are a **bit mask**: the bit `v` is set when the value `v` is noted, and `0` means no note (never `null`). `toggleUserCandidate` adds or removes one value; `setUserCandidates` replaces all the notes of a cell in **one move** (one event, one `undo`), which is what an interface needs to cycle through states without leaving two moves in the history; `getUserCandidates` reads the notes as a list.

### Validation

<!--@include: ./_generated/members-Futoshiki-validation.md-->

The difference between the two checks: `validateUserValues` only knows the rules, so it does not report a wrong value that contradicts nothing yet; `checkUserValues` reports it. The game never calls `validateUserValues` by itself, not even after `undo` or `redo`: the interface decides when to show the errors.

### The solution and the hints

<!--@include: ./_generated/members-Futoshiki-the-solution-and-the-hints.md-->

**`hint()`** gives `{row, col, value, kind}` or `null`:

- `kind: 'wrong'`: the first wrong value of the player, with the right value;
- otherwise, the **next cell that the logic finds without any guess**, starting from the displayed values **and the player's values** (they are right, since the wrong ones are reported first). `kind` says how: `'single'` (only one value is left), `'inequality'` (because of a sign), `'hidden single'` (a value has only one place in the row or the column) or `'subset'` (cells share the same values);
- `null`: no unique solution, the grid is finished, or the logic is stuck with the values that are written (the next step needs a guess). A **right** guess of the player unblocks the logic: the next hint takes it into account.

The hint is always a cell that is still empty, and it stays the same until the player fills that cell. To show **all** the wrong values, not only the first, use `checkUserValues()`.

<!--@include: ./_generated/fields-HintType.md-->

<!--@include: ./_generated/type-HintKind.md-->

### History

<!--@include: ./_generated/members-Futoshiki-history.md-->

- The history keeps the **last 300 moves** and is emptied when the game is replaced.
- A new move after an `undo` removes what could have been redone.
- `undo` and `redo` throw an error when there is nothing to do: test `canUndo()` and `canRedo()` first (to grey out the buttons, for instance).

### Events

<!--@include: ./_generated/members-Futoshiki-events.md-->

`onChange(listener)` registers a function that the game calls **after every change**, and gives back a function that **removes** it.

```ts
const stop = game.onChange(event => {
    if (event.type === 'grid') {
        // the whole game was replaced: read game.grid again
    } else {
        // event.source: 'edit' (the player), 'undo' or 'redo'
        // event.changes: the cells that changed, read only
        for (const change of event.changes) {
            // { row, col, kind: 'value' | 'candidate', prevValue, nextValue }
        }
    }
})

// later, when the interface goes away:
stop()
```

<!--@include: ./_generated/type-PuzzleEvent.md-->

<!--@include: ./_generated/fields-PuzzleGridEvent.md-->

<!--@include: ./_generated/fields-PuzzleUserEvent.md-->

| Event | When | Content |
|---|---|---|
| `{type: 'user', source: 'edit'}` | `setUserValue`, `clearUserValue`, `toggleUserCandidate`, `setUserCandidates`, `clearUserCandidates`, `clearAllUserCandidates` | `changes` |
| `{type: 'user', source: 'undo' \| 'redo'}` | `undo`, `redo` | `changes` |
| `{type: 'grid', size: {rows, cols}}` | `emptyGrid`, `generate`, `parse`, `fromPuzzle`, `fromSnapshot` | the new size; the history is empty |

- `changes` is the **net effect** of the call: one entry for each cell and each kind (`value` or `candidate`), from the value before to the value after. The cells that are back to their first value are not listed, and no event is emitted when nothing is left. For the notes, the values are **masks**.
- `undo(3)` emits **one** event, not three.
- The list and its entries are **frozen**: a listener that tries to change them gets an error, and the other listeners are not affected.
- The listeners are called **right away** (during the call of the method), once the change is done. A listener that throws does not disturb the game or the other listeners (the error is written with `console.error`). A listener must not change the game.
- Adding the same function twice registers it once.

## Building an interface

To draw the signs between the cells, use a grid of `2 * rows - 1` rows and `2 * cols - 1` columns (the same layout as the format of `parse`):

- even row, even column: the cell `grid[row / 2][col / 2]`
- even row, odd column: the `right` sign of the cell `grid[row / 2][(col - 1) / 2]`
- odd row, even column: the `bottom` sign of the cell `grid[(row - 1) / 2][col / 2]`

**With Vue.** The cells are changed **inside** the class, on raw objects: a `reactive` does not see these changes. So subscribe, and tell Vue to read the grid again. Never give the `Futoshiki` instance itself to `reactive` (its private `#` fields do not go through a proxy), only `game.grid`.

```ts
import {onUnmounted, shallowRef, triggerRef} from "vue"

const game = new Futoshiki().generate(6, {maxGuesses: 2})
const grid = shallowRef(game.grid)

const stop = game.onChange(event => {
    if (event.type === 'grid') grid.value = game.grid   // a new array
    triggerRef(grid)                                      // the cells changed in place
})
onUnmounted(stop)

function play(row: number, col: number, value: number) {
    if (game.isGiven(row, col)) return
    game.setUserValue(row, col, value)
    game.validateUserValues()                             // to show the errors right away
}
```

What the interface has to do:

1. **display**: read `game.grid`, with `game.getCellValue(cell)`;
2. **enter values**: ignore the cells of the puzzle, call `setUserValue`, `toggleUserCandidate` or `setUserCandidates`;
3. **show the errors**: call `validateUserValues()` (or `checkUserValues()` for a "check" button) and color the cells whose `hasContradiction(cell)` is true;
4. **undo**: `undo()` and `redo()`, with `canUndo()` and `canRedo()` for the buttons.

## Generating a puzzle

`new Futoshiki().generate(size, config)` (`size` is a number or `{rows, cols}`) gives `config` to the solver, which is called for every clue that the generator tries to hide. Every option is optional.

<!--@include: ./_generated/fields-FutoshikiConfig.md-->

- **`maxGuesses`** is the most useful option, from **0 to 20** (20 by default: it is the limit of the game, above it a puzzle is not a game any more, and a larger value is refused with a `RangeError`). When it is reached, uniqueness is not proven, so the generator keeps the clue. The puzzle still has exactly one solution, with about as many clues, but the generation is much faster and steadier.
- **`maxGuesses: 0`** gives a puzzle that the logic alone solves: no guess at all.
- A puzzle is **unique within the limit of guesses**: a clue that the generator kept because the proof needed more guesses than the limit may be useless for a solver without any limit. So the puzzle is minimal for the game, not always for `solveFutoshiki` called with no `maxGuesses`.
- **`clueWeight`** sets the share of values and signs: with the default weights, there are few values and many signs; with `{values: 1, signs: 3}`, many values and few signs. A weight must be a finite number above 0.
- **`minDifficulty`** is a floor, where `maxGuesses` is a ceiling. The generator rates every puzzle (with no extra search: it is the rating of the last search that proved uniqueness) and makes a new one while the rating is below the level wanted. The number of attempts is limited by **`maxAttempts`** (10 by default): when no attempt reaches the level, the best puzzle is given (the first of the best ones), so **the level is not guaranteed**. With `maxAttempts: 1`, the first puzzle is given. The time is multiplied by the number of attempts that are made: on an 8x8 or a 9x9 with a high `maxGuesses` (about 2 s for a puzzle in the measures below, taken before the game was limited to 20 guesses), lower `maxAttempts` to 3 or 4.
- An option that is given with a value that is not valid is an **error** (`RangeError` for a number out of range, `Error` for a wrong type or a bad weight), and the game is **not changed**. An option that is missing, or `undefined`, takes its default.

The level must be reachable with the other options: from level 2, `maxGuesses` must be at least the level minus 1. This is not checked: the generator makes its attempts and gives the best puzzle.

To test some options before calling `generate`, use `isValidConfig`:

<!--@include: ./_generated/members-Futoshiki-options-of-the-generator.md-->

### Presets: `FUTOSHIKI_PRESETS`

The library exports four presets, indexed by `Difficulty`:

<!--@include: ./_generated/type-Difficulty.md-->

<!--@include: ./_generated/presets.md-->

```ts
import {Futoshiki, FUTOSHIKI_PRESETS, type Difficulty} from "pigames"

const game = new Futoshiki().generate(7, FUTOSHIKI_PRESETS.hard)

// change one option: copy the preset
new Futoshiki().generate(7, {...FUTOSHIKI_PRESETS.hard, maxGuesses: 1})

// fill a menu
const levels = Object.keys(FUTOSHIKI_PRESETS) as Difficulty[]
```

Each value is a `Partial<FutoshikiConfig>`. `hard` and `expert` ask for a minimum level: `hard` has `minDifficulty: 1` (the subsets are needed) and `expert` has `minDifficulty: 2` (at least one guess).

A preset sets what the solver is allowed to do, then the level asked is checked by `minDifficulty`. On small grids (3 to 5) the high levels are rarely reached: the chance that one puzzle reaches the level of its preset is about 40 % for `expert` on a 5x5, 65 % on a 6x6, 90 % on a 7x7, and about 5 % for `hard` on a 5x5, 20 to 25 % on a 6x6 or a 7x7. With 10 attempts, `hard` on a 5x5 succeeds in about 40 % of the cases only.

### Measures

Averages on generated grids, **without** `minDifficulty`. The "real" level is the one of the weakest solver that proves the puzzle unique: basic logic (singles, inequalities, hidden singles), then with subsets, then with one or more guesses.

| Level | Options | 7x7: values + signs | 9x9: values + signs | Real level (9x9) |
|---|---|---|---|---|
| Easy | `{maxGuesses: 0, subsets: false, clueWeight: {values: 1, signs: 3}}` | 17 + 2 | 30 + 5 | basic logic |
| Medium | `{maxGuesses: 0, subsets: true, clueWeight: {values: 1, signs: 1}}` | 12 + 8 | 21 + 18 | basic logic or subsets |
| Hard | `{maxGuesses: 0, subsets: true, clueWeight: {values: 3, signs: 1}}` | 7 + 15 | 14 + 28 | subsets |
| Expert | `{maxGuesses: 2, clueWeight: {values: 3, signs: 1}}` | 7 + 16 | 14 + 31 | 0 to 2 guesses, most often 2 |

These measures show why `minDifficulty` exists: without it, the "hard" options give a level-0 puzzle most of the time (15 puzzles out of 20 on a 7x7, 19 out of 20 on a 5x5), and the "expert" options a level-0 puzzle in half of the cases on a 5x5. `maxGuesses` guarantees "at most this number of guesses", not "at least".

### Duration of the generation

The generation is **synchronous**: it blocks the main thread. Orders of magnitude, in milliseconds:

| Size | `maxGuesses: 2` | before the limit of 20 (average) |
|---|---|---|
| 3 to 6 | 1 to 20 | 1 to 30 |
| 7 | 40 | 130 |
| 8 | 95 | 1,100 (up to 13,000) |
| 9 | 180 | 2,000 (up to 5,500) |

The right column was measured **before** the limit of 20 guesses was added to the game: it is the order of magnitude of a search with no limit, and a search that stops at 20 guesses is not slower. With `minDifficulty`, the time is multiplied by the number of attempts that are made. To keep the interface free, use a **low ceiling** (the generation stays under 0.3 s), or generate in a Web Worker (see [Possible improvements](#possible-improvements)). There is no asynchronous version in the library.

## Rating the difficulty

```ts
import {solveFutoshiki} from "pigames"

solveFutoshiki(game.toPuzzle()).difficultyRating   // 0 to 6, or null
game.getDifficulty()                               // the same, kept until the puzzle changes
```

The level is the one of the weakest solver that proves the puzzle unique:

| Level | What it takes |
|---|---|
| 0 | the basic logic (singles, inequalities, hidden singles) |
| 1 | the logic with the subsets |
| 2 to 5 | 1, 2, 3 or 4 guesses |
| 6 | 5 guesses or more (the level never goes above 6) |

`null` when the puzzle does not have exactly one solution. `solveFutoshiki` gives the rating with the solution, in the same search, and `game.getDifficulty()` reads it without a new search when the solution is already known. `solveFutoshiki` has no limit of guesses by default: on a hard 8x8 or 9x9 puzzle, the rating can take a few seconds. `game.getDifficulty()` stops at the limit of the game, **20 guesses**, and gives `null` beyond.

The level is the one of the puzzle, not of a player: it depends on the order in which the solver tries the cells, so another solver could count another number of guesses.

<!--@include: ./_generated/functions.md-->

## The solver alone

The solver does not depend on the game. It reads a `FutoshikiPuzzle` (so `game.toPuzzle()`) and does not change it:

```ts
import {solveFutoshiki} from "pigames"

const result = solveFutoshiki(game.toPuzzle())
```

The cells of `result.ambiguousCells` have a `value` that is a **mask of candidates**: the bit `v` is set when the value `v` is still possible. For a puzzle with several solutions, they are the cells that the logic could not decide (more than one bit). For a puzzle without a solution, it is one cell with the mask `0`, where the contradiction was found.

<!--@include: ./_generated/fields-SolverResult.md-->

<!--@include: ./_generated/fields-SolverDeduction.md-->

<!--@include: ./_generated/type-FutoshikiDeductionTechnique.md-->

## Errors

| Case | Error |
|---|---|
| size out of 3 to 9, or a grid that is not a square (`rows` different from `cols`) | `RangeError` |
| row, column or value out of the limits (`setGiven`, `setUserValue`, `setUserCandidates`, `getRow`...): `0`, a decimal number, `NaN`, or `null` in a list of notes | `RangeError` |
| a sign other than `<`, `>`, `null`; an unknown direction; a sign on the last row or column; an entry on a cell of the puzzle | `Error` |
| invalid text for `parse` | `Error`, with the line and the column of the text in the message; the game is not changed |
| invalid `fromPuzzle`, `fromSnapshot` | `Error`, with what is wrong in the message (a size out of 3 to 9, or a grid that is not a square, is a `RangeError`); the game is not changed. `isValidPuzzle` and `isValidSnapshot` answer `false` instead of throwing |
| invalid option of `generate` (`minDifficulty`, `maxAttempts`, `maxGuesses` out of 0 to 20, `clueWeight`, wrong type); `isValidConfig` answers `false` instead of throwing | `RangeError` for a number out of range, `Error` otherwise; the game is not changed |
| `undo` or `redo` with nothing to do, or too many steps | `RangeError` |

## Possible improvements

What is missing, or could be done, with the reason when it is known. Nothing here is a bug.

**Generation**

- **Generation in a Web Worker.** The generation blocks the main thread (up to a few seconds on a 9x9 without a ceiling). A worker would generate in parallel: it receives the size and the options, calls `generate`, and sends back `game.toPuzzle()`, which is plain data; the main thread rebuilds the game with `fromPuzzle`. The messages go through the structured clone algorithm, so the options must be plain data (`Infinity` is fine, a function is not). To cancel, the worker has to be terminated and created again. In VitePress, the worker must be created in the browser only (`onMounted`). The messages of this scheme are already tested by simulation (`tests/futoshiki.worker.test.ts`); the worker itself has not been run in a browser. Not worth it for the sizes 3 to 6 (under 30 ms).
- **A guaranteed level.** `minDifficulty` is a best effort within `maxAttempts`. Options: an adaptive limit (more attempts on small grids, which are fast), or a time budget (not reproducible with a seeded `Math.random`), or reject a level that cannot be reached on a size.
- **Check the combination of options.** A level that the other options cannot reach (level 2 or more with `maxGuesses: 0`, a level above `maxGuesses + 1`) is accepted: the generator makes all its attempts for nothing.
- **A puzzle minimal for a solver without any limit.** The generator keeps a clue when the proof of uniqueness needs more guesses than the limit of the game (20), so a few clues may be useless for `solveFutoshiki` with no `maxGuesses`. A second pass with a larger limit, or an option to lift the limit, could remove them.
- **Faster generation.** Without a ceiling, an 8x8 or a 9x9 can take several seconds. The search spends 25 to 33 % of its time grouping the cells by mask in the subsets, which is the first thing to optimise.
- **Re-use the rating of the generator.** After `generate`, `getDifficulty()` searches again; the generator already knows the rating of its puzzle, but only for its own options.

**Rating and hints**

- **A finer rating.** The solver already counts the hidden singles (`hiddenSingle` of its counter); a rating could use the techniques that are needed, not only the number of guesses. The level also depends on the order in which the solver tries the cells.
- **A "reveal" hint in the library.** When the logic is stuck, `hint()` gives `null`. The fallback (choose an empty cell and give its value from `getSolution()`) exists only in the demo (`nextHint` of `Futoshiki.vue`).

**The game**

- **Editing the puzzle with the history.** `setGiven`, `clearGiven` and `setSign` go through neither the history nor the events. A grid editor with undo would need them.
- **Automatic validation.** The game never validates the player's values by itself. An option could validate after every move.
- **Stricter options.** `maxGuesses` accepts a decimal number (`1.5`), which behaves like its integer part.

**Documentation**

- **Check the examples.** PiMath runs the examples of its guide (`docs:check`). The examples of this page are not run: a script could do it, and fail on a wrong comment.
