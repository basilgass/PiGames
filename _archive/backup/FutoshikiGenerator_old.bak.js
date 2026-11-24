import { Futoshiki, FUTOSHIKI_DIFFICULTY } from "../Futoshiki/Futoshiki";
import { randomItem, shuffleArray } from "../HelpersFunction";
import { FutoshikiCell } from "../Futoshiki/FutoshikiCell";
export class FutoshikiGenerator_oldBak extends Futoshiki {
    _solvedPuzzle;
    _futoshiki;
    constructor(size) {
        super(size);
        this._futoshiki = new Futoshiki(size);
    }
    get solvedPuzzle() {
        return this._solvedPuzzle;
    }
    set solvedPuzzle(value) {
        this._solvedPuzzle = value;
    }
    generate(difficulty) {
        difficulty = difficulty === undefined ? FUTOSHIKI_DIFFICULTY.EASY : difficulty;
        this._futoshiki.setMaxDifficulty(difficulty);
        // Reset all cells
        this.cells.flat().forEach(cell => cell.reset());
        // Fill the cells with random values
        this.generate_fill_values();
        // Generate the constraints
        this.generate_set_constraints();
        // Remove some values and constraints
        this.generate_make_puzzle(difficulty === undefined ? FUTOSHIKI_DIFFICULTY.EASY : difficulty);
        return this;
    }
    removeConstraint(cellA, cellB) {
        if (cellA === null || cellB === null)
            return false;
        cellA.lesserThan = cellA.lesserThan.filter(c => c !== cellB);
        cellA.greaterThan = cellA.greaterThan.filter(c => c !== cellB);
        cellB.lesserThan = cellB.lesserThan.filter(c => c !== cellA);
        cellB.greaterThan = cellB.greaterThan.filter(c => c !== cellA);
        return true;
    }
    generate_fill_values() {
        // Fill the cells with random values
        const values = Array.from({ length: this.size }, (_, i) => i + 1);
        // Fill the cells with values:
        // row 0: 1 to size
        // row 1: 2 to size, 1
        // row 2: 3 to size, 1, 2
        for (let i = 0; i < this.size; i++) {
            this.row(i).forEach((cell, col) => {
                cell.value = values[col + i < this.size ? col + i : col + i - this.size];
            });
        }
        // Shuffle the rows
        this.cells = shuffleArray(this.cells);
        // Shuffle the columns
        // the columns of each row must be shuffled the same way
        const columns = shuffleArray(Array.from({ length: this.size }, (_, i) => i));
        this.cells = this.cells.map(row => columns.map(col => row[col]));
    }
    generate_set_constraints() {
        // Set the constraints
        // For each cell, set the constraints with the cell at the right and the cell at the bottom
        for (let y = 0; y < this.size; y++) {
            for (let x = 0; x < this.size; x++) {
                if (x < this.size - 1) {
                    this.cells[y][x].value > this.cells[y][x + 1].value ? this.cells[y][x].greaterThan.push(this.cells[y][x + 1]) : this.cells[y][x].lesserThan.push(this.cells[y][x + 1]);
                    this.cells[y][x + 1].value > this.cells[y][x].value ? this.cells[y][x + 1].greaterThan.push(this.cells[y][x]) : this.cells[y][x + 1].lesserThan.push(this.cells[y][x]);
                }
                if (y < this.size - 1) {
                    this.cells[y][x].value > this.cells[y + 1][x].value ? this.cells[y][x].greaterThan.push(this.cells[y + 1][x]) : this.cells[y][x].lesserThan.push(this.cells[y + 1][x]);
                    this.cells[y + 1][x].value > this.cells[y][x].value ? this.cells[y + 1][x].greaterThan.push(this.cells[y][x]) : this.cells[y + 1][x].lesserThan.push(this.cells[y][x]);
                }
            }
        }
    }
    generate_make_puzzle(difficulty) {
        // Store the current (resolved) state of the puzzle
        this._solvedPuzzle = this.toInputString();
        // console.log('GENERATED PUZZLE')
        // console.log(this._solvedPuzzle)
        this._generate_init_puzzle(difficulty);
        // console.log('INIT PUZZLE')
        // console.log(this.toInputString())
        // A constraint must not have two values binded.
        this._generate_control_puzzle();
        // console.log('CONTROL PUZZLE')
        // console.log(this.toInputString())
        // Fine tune the puzzle.
        this._finetune_puzzle(difficulty);
        // console.log('FINETUNE PUZZLE')
        // console.log(this.toInputString())
        // Remove some values and check that the puzzle is still solvable
        // this._finetune_puzzle_remove_values(difficulty)
        // console.log('FINETUNE PUZZLE')
        // console.log(this.toInputString())
        // Remove some constraints
        // this._finetune_puzzle_remove_constraints(difficulty)
        // console.log('FINETUNE CONSTRAINTS')
        // console.log(this.toInputString())
    }
    _generate_init_puzzle(difficulty) {
        // Remove some values and constraints
        const ratioDifficulty = (difficulty === FUTOSHIKI_DIFFICULTY.EASY) ? 0 : difficulty === FUTOSHIKI_DIFFICULTY.MEDIUM ? -0.1 : -0.2;
        const valueRatio = 0.5 + ratioDifficulty;
        const constraintRatio = 0.4 + ratioDifficulty;
        // Initial reduce using the ratios
        let security = 0;
        while (true) {
            security++;
            if (security > 100)
                throw new Error("The ratio used are too high ! Cannot generate a puzzle");
            // Remove "ratio" of the values
            const cells = shuffleArray(this.cells.flat());
            const cellsToRemove = Math.floor((1 - valueRatio) * cells.length);
            for (let i = 0; i < cellsToRemove; i++) {
                cells[i].resetValue();
            }
            // Remove some constraints
            // Remove "ratio" constraints
            let cellsWithConstraints = cells.filter(cell => cell.lesserThan.length > 0 || cell.greaterThan.length > 0);
            const constraintsToRemove = Math.floor((1 - constraintRatio) * cellsWithConstraints.length * 2);
            let removedConstraints = 0;
            while (removedConstraints < constraintsToRemove) {
                const cell = randomItem(cellsWithConstraints);
                const constraint = randomItem(cell.lesserThan.concat(cell.greaterThan));
                this.removeConstraint(cell, constraint);
                // Get the new list of cells with constraints
                cellsWithConstraints = cellsWithConstraints.filter(cell => cell.lesserThan.length > 0 || cell.greaterThan.length > 0);
                // A constraint has been removed
                removedConstraints++;
            }
            cellsWithConstraints = cells.filter(cell => cell.lesserThan.length > 0 || cell.greaterThan.length > 0);
            // Check that the current puzzle is solvable.
            this._futoshiki.parse(this.toInputString());
            try {
                this._futoshiki.reduce();
            }
            catch {
                // Restore the puzzle
                this.parse(this._solvedPuzzle);
                continue;
            }
            if (this._futoshiki.getState() && (this._futoshiki.reduceDifficulty <= difficulty))
                break;
            // If the puzzle is not solvable, reset the cells and try again
            this.parse(this._solvedPuzzle);
        }
    }
    _generate_control_puzzle() {
        // Each constraint must have at most one value binded
        // Get all cells with value and constraints
        const cellsWithConstraints = this.cells.flat().filter(cell => cell.value !== null && (cell.lesserThan.length > 0 || cell.greaterThan.length > 0));
        cellsWithConstraints.forEach(cell => {
            cell.lesserThan.concat(cell.greaterThan).forEach(constraint => {
                if (constraint.value !== null) {
                    // constraint and cell has a value. One must be removed.
                    Math.random() > 0.5 ? cell.resetValue() : constraint.resetValue();
                }
            });
        });
    }
    _finetune_puzzle(difficulty) {
        // Make a list of all remaining items.
        // remove a random one and check if the puzzle is still solveable
        // if yes, continue with the next random item
        // if not, remove this item and continue with the next random item
        // if no items are left, stop
        let intermediatePuzzle;
        intermediatePuzzle = this.toInputString();
        // items to remove
        let items = [];
        for (let y = 0; y < this.size; y++) {
            for (let x = 0; x < this.size; x++) {
                if (this.cells[y][x].value !== null) {
                    items.push({ type: "value", cell: this.cells[y][x] });
                }
                if (this.cells[y][x].lesserThan.length > 0) {
                    this.cells[y][x].lesserThan.forEach(constraint => {
                        items.push({
                            type: "constraint",
                            cell: this.cells[y][x],
                            constraint: constraint
                        });
                    });
                }
            }
        }
        // Shuffle the items
        items = shuffleArray(items);
        // Remove the items
        while (items.length > 0) {
            const item = items.pop();
            if (item.type === "value") {
                item.cell.resetValue();
            }
            else {
                this.removeConstraint(item.cell, item.constraint);
            }
            // Check that the current puzzle is solvable.
            this._futoshiki.parse(this.toInputString());
            try {
                this._futoshiki.reduce();
            }
            catch {
                // Restore the puzzle
                this.parse(intermediatePuzzle);
                continue;
            }
            if (this._futoshiki.getState() && (this._futoshiki.reduceDifficulty <= difficulty)) {
                intermediatePuzzle = this.toInputString();
                continue;
            }
            // If the puzzle is not solvable, reset the cells and try again
            this.parse(intermediatePuzzle);
        }
    }
}
