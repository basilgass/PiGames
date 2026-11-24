import { FutoshikiCell } from "./FutoshikiCell";
import { FUTOSHIKI_STATE } from "./FutoshikiSolver";
// TODO : move to FutoshikiGenerator_oldBak
export var FUTOSHIKI_DIFFICULTY;
(function (FUTOSHIKI_DIFFICULTY) {
    FUTOSHIKI_DIFFICULTY[FUTOSHIKI_DIFFICULTY["EASY"] = 1] = "EASY";
    FUTOSHIKI_DIFFICULTY[FUTOSHIKI_DIFFICULTY["MEDIUM"] = 2] = "MEDIUM";
    FUTOSHIKI_DIFFICULTY[FUTOSHIKI_DIFFICULTY["HARD"] = 3] = "HARD";
    FUTOSHIKI_DIFFICULTY[FUTOSHIKI_DIFFICULTY["EXTREME"] = 4] = "EXTREME";
})(FUTOSHIKI_DIFFICULTY || (FUTOSHIKI_DIFFICULTY = {}));
export class Futoshiki {
    // Size is between 3 and 9
    #size;
    // Cells is a 2D array of FutoshikiCell: the key is the coordinates `x,y`
    #cells;
    constructor(size) {
        if (size < 3)
            throw new Error("The size must be greater than 2");
        if (size > 9)
            throw new Error("The size must be less than 10");
        this.#size = size;
        this.#cells = {};
        // Create all the cells
        for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
                this.#cells[Futoshiki.makeKey(x, y)] = new FutoshikiCell(x, y, size);
            }
        }
    }
    get size() {
        return this.#size;
    }
    get cells() {
        return this.#cells;
    }
    getRow(y) {
        return Object.values(this.#cells).filter(cell => cell.y === y);
    }
    getColumn(x) {
        return Object.values(this.#cells).filter(cell => cell.x === x);
    }
    static makeKey(x, y) {
        return `${x},${y}`;
    }
    parse(input) {
        // Check that the input if an array of (length*2-1)x(length*2-1)
        const lines = input.split("\n");
        if (lines.length !== this.#size * 2 - 1)
            throw new Error("The input must have the correct number of lines");
        if (lines.every(line => line.length !== this.#size * 2 - 1))
            throw new Error("The input must have the correct number of characters");
        // Reset all the cells
        Object.values(this.#cells).forEach(cell => {
            cell.isGiven = false;
            cell.reset();
        });
        // Parse the input for the values
        for (let y = 0; y < this.#size; y++) {
            const line = lines[y * 2];
            for (let x = 0; x < this.#size; x++) {
                const key = Futoshiki.makeKey(x, y);
                const value = line[x * 2];
                if (value !== "_") {
                    this.#cells[key].value = parseInt(value);
                    this.#cells[key].isGiven = true;
                }
            }
        }
        // Parse the input for the constraints
        // horizontal constraints
        for (let y = 0; y < this.#size; y++) {
            const line = lines[y * 2];
            for (let x = 0; x < this.#size - 1; x++) {
                this.setConstraint(x, y, line[x * 2 + 1], x + 1, y);
            }
        }
        // vertical constraints
        for (let y = 0; y < this.#size - 1; y++) {
            const line = lines[y * 2 + 1];
            for (let x = 0; x < this.#size; x++) {
                // The constraint could also be ^ for < and v for >
                this.setConstraint(x, y, line[x * 2], x, y + 1);
            }
        }
        return this;
    }
    setValue(x, y, value) {
        if (value < 1 || value > this.#size)
            throw new Error("The value must be between 1 and size");
        const key = Futoshiki.makeKey(x, y);
        if (!this.#cells[key])
            throw new Error("The cell does not exist");
        this.#cells[key].value = value;
        this.#cells[key].isGiven = true;
    }
    hasConstraint(key1, key2) {
        return this.#cells[key1].lesserThan.includes(key2) || this.#cells[key1].greaterThan.includes(key2);
    }
    setValueByKey(key, value) {
        const [x, y] = key.split(',').map(Number);
        this.setValue(x, y, value);
    }
    setConstraint(x1, y1, constraint, x2, y2) {
        const key1 = Futoshiki.makeKey(x1, y1);
        const key2 = Futoshiki.makeKey(x2, y2);
        // The cells must exist.
        if (!this.#cells[key1] || !this.#cells[key2])
            throw new Error("The cell does not exist");
        // The cell must be adjacent, at a distance of 1
        if (Math.abs(x1 - x2) + Math.abs(y1 - y2) !== 1)
            throw new Error("The cells must be adjacent");
        if (constraint === "<" || constraint === "^") {
            this.#cells[key1].lesserThan.push(key2);
            this.#cells[key2].greaterThan.push(key1);
        }
        else if (constraint === ">" || constraint === "v") {
            this.#cells[key1].greaterThan.push(key2);
            this.#cells[key2].lesserThan.push(key1);
        }
    }
    setConstraintByKey(key1, constraint, key2) {
        const [x1, y1] = key1.split(',').map(Number);
        const [x2, y2] = key2.split(',').map(Number);
        this.setConstraint(x1, y1, constraint, x2, y2);
    }
    removeConstraint(x1, y1, x2, y2) {
        this.removeConstraintByKeys(Futoshiki.makeKey(x1, y1), Futoshiki.makeKey(x2, y2));
    }
    removeConstraintByKeys(key1, key2) {
        this.cells[key1].lesserThan = this.cells[key1].lesserThan.filter(key => key !== key2);
        this.cells[key1].greaterThan = this.cells[key1].greaterThan.filter(key => key !== key2);
        this.cells[key2].lesserThan = this.cells[key2].lesserThan.filter(key => key !== key);
        this.cells[key2].greaterThan = this.cells[key2].greaterThan.filter(key => key !== key);
    }
    toInputString() {
        // result string
        let inputString = "";
        for (let y = 0; y < this.#size; y++) {
            // Start a new line if it's not the first line
            if (y > 0) {
                inputString += "\n";
            }
            // Add a line of values and constraints
            for (let x = 0; x < this.#size; x++) {
                const key = Futoshiki.makeKey(x, y);
                // Add the value if it exists, otherwise add " "
                inputString += this.#cells[key].value === null ? "_" : this.#cells[key].value;
                // Add the constraint if it exists, otherwise add " "
                // Check in lessertThan and greaterThan arrays for a cell at x+1, y coordinates
                // If it exists, add the constraint
                // If it doesn't exist, add " "
                if (x < this.#size - 1) {
                    const adjacentKey = Futoshiki.makeKey(x + 1, y);
                    inputString +=
                        this.#cells[key].lesserThan.includes(this.#cells[adjacentKey].key) ? "<" :
                            this.#cells[key].greaterThan.includes(this.#cells[adjacentKey].key) ? ">" : " ";
                }
            }
            // If it's not the last line, add the constraints between the rows
            if (y < this.#size - 1) {
                inputString += "\n";
                // Add the constraints between the rows
                for (let x = 0; x < this.#size; x++) {
                    const key = Futoshiki.makeKey(x, y);
                    const adjacentKey = Futoshiki.makeKey(x, y + 1);
                    // Check in lesserThan and greaterThan arrays for a cell at x, y+1 coordinates
                    // If it exists, add the constraint
                    // If it doesn't exist, add " "
                    inputString +=
                        this.#cells[key].lesserThan.includes(this.#cells[adjacentKey].key) ? "^" :
                            this.#cells[key].greaterThan.includes(this.#cells[adjacentKey].key) ? "v" : " ";
                    // Add a space between the constraints if not at the end
                    if (x < this.#size - 1)
                        inputString += " ";
                }
            }
        }
        return inputString;
    }
    toValuesString() {
        let valuesString = "";
        for (let y = 0; y < this.#size; y++) {
            if (y > 0)
                valuesString += "\n";
            for (let x = 0; x < this.#size; x++) {
                const key = Futoshiki.makeKey(x, y);
                valuesString += this.#cells[key].value === null ? "_" : this.#cells[key].value;
                if (x < this.#size - 1)
                    valuesString += " ";
            }
        }
        return valuesString;
    }
    logCellsValues() {
        console.log(Object.entries(this.cells)
            .map(([k, c]) => `${k} => ${c.values.join(',')}`).join('\n'));
    }
    clone() {
        // Create a new empty futoshiki
        const F = new Futoshiki(this.size);
        // Copy each cell (values)
        Object.entries(this.cells)
            .map(([k, c]) => {
            F.cells[k] = c.clone();
        });
        return F;
    }
    copy(futoshiki) {
        Object.entries(futoshiki.cells)
            .forEach(([key, cell]) => {
            this.cells[key].copy(cell);
        });
    }
    getState() {
        // If there is some empty cells, the futoshiki is not solvable
        if (Object.values(this.cells)
            .some(cell => cell.values.length === 0)) {
            return FUTOSHIKI_STATE.NOT_VALID;
        }
        // At least, all cells has one value
        if (Object.values(this.cells)
            .some(cell => cell.values.length > 1)) {
            return FUTOSHIKI_STATE.DIRTY;
        }
        // All values in a row must be unique
        for (let y = 0; y < this.size; y++) {
            const rowValues = this.getRow(y).map(cell => cell.value);
            if (new Set(rowValues).size !== rowValues.length)
                return FUTOSHIKI_STATE.NOT_VALID;
        }
        // All values in a column must be unique
        for (let x = 0; x < this.size; x++) {
            const columnValues = this.getColumn(x).map(cell => cell.value);
            if (new Set(columnValues).size !== columnValues.length)
                return FUTOSHIKI_STATE.NOT_VALID;
        }
        // Check if all the constraints are respected
        let allConstraintsRespected = true;
        Object.values(this.cells).forEach(cell => {
            cell.lesserThan.forEach(lesserKey => {
                if (cell.value >= this.cells[lesserKey].value) {
                    allConstraintsRespected = false;
                }
            });
            cell.greaterThan.forEach(greaterKey => {
                if (cell.value <= this.cells[greaterKey].value) {
                    allConstraintsRespected = false;
                }
            });
        });
        if (!allConstraintsRespected)
            return FUTOSHIKI_STATE.NOT_VALID;
        return FUTOSHIKI_STATE.SOLVED;
    }
    isDirty() {
        return Object.values(this.cells)
            .some(cell => cell.isDirty);
    }
    numberEmptyCells() {
        return Object.values(this.cells)
            .filter(cell => cell.value === null)
            .length;
    }
    adjacentCells(cell) {
        return [
            this.cells[Futoshiki.makeKey(cell.x - 1, cell.y)],
            this.cells[Futoshiki.makeKey(cell.x + 1, cell.y)],
            this.cells[Futoshiki.makeKey(cell.x, cell.y - 1)],
            this.cells[Futoshiki.makeKey(cell.x, cell.y + 1)]
        ].filter(cell => cell);
    }
    toArray() {
        const array = [];
        for (let y = 0; y < this.size; y++) {
            const row = this.getRow(y).map(cell => cell.value);
            array.push(row);
        }
        return array;
    }
}
