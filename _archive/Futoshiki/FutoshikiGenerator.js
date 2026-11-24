import { Futoshiki } from "./Futoshiki";
import { FutoshikiCell } from "./FutoshikiCell";
import { FUTOSHIKI_SOLUTION, FutoshikiSolver } from "./FutoshikiSolver";
export class FutoshikiGenerator {
    #solution;
    #solver;
    #difficulty;
    constructor(size, config) {
        this.#difficulty = config?.difficulty || 1;
        this.#solution = new Futoshiki(size);
        this.#fillValues(size);
        this.#solver = new FutoshikiSolver(this.#solution);
        this.#removeRandomValues();
        this.#makeSolvable();
    }
    get futoshiki() {
        return this.#solver.original;
    }
    get solution() {
        return this.#solution;
    }
    #fillValues(size) {
        // Fill the values for each cell.
        const result = Latin(size);
        for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
                this.solution.setValue(x, y, result[y][x] + 1);
            }
        }
    }
    #removeRandomValues() {
        // ration is 0.2 - difficulty*0.04 + random(0, 0.1)
        const ratio = 0.3 - this.#difficulty * 0.04 + Math.random() * 0.1;
        // Number of cells to keep.
        const number_of_cells_to_keep = Math.max(Math.floor(this.futoshiki.size ** 2 * ratio), 0);
        const number_of_cells_to_remove = this.futoshiki.size ** 2 - number_of_cells_to_keep;
        while (this.futoshiki.numberEmptyCells() < number_of_cells_to_remove) {
            // give each cell a score, based on the number of values in the same row and column
            const cells = Object.values(this.futoshiki.cells);
            const scores = cells.map(cell => {
                const row = this.futoshiki.getRow(cell.y).map(cell => cell.value);
                const column = this.futoshiki.getColumn(cell.x).map(cell => cell.value);
                return row.length + column.length;
            });
            // remove the cell with the highest score
            const max_score = Math.max(...scores);
            const cells_with_max_score = cells.filter((_, index) => scores[index] === max_score);
            const random_cell = cells_with_max_score[Math.floor(Math.random() * cells_with_max_score.length)];
            random_cell.setToNull();
        }
    }
    #makeSolvable() {
        let loopCount = 0;
        let chainLength = this.futoshiki.size - 1;
        this.#addConstraints(chainLength);
        while (true) {
            loopCount++;
            this.#solver.reset();
            this.#solver.solve();
            if (this.#solver.getState() === FUTOSHIKI_SOLUTION.UNIQUE) {
                break;
            }
            if (loopCount > this.futoshiki.size ** 2) {
                console.warn('loop count exceeded', loopCount);
                console.warn('STATE', this.#solver.getState());
                console.warn('Nb of guesses', this.#solver.guesses.length);
                for (const guess of this.#solver.guesses) {
                    console.table(guess.futoshiki.toArray());
                }
                console.log('SNAPSHOT BEFORE GUESSES');
                console.table(this.#solver.snapshot.toArray());
                break;
            }
            if (chainLength > 2) {
                if (loopCount % 2 === 0) {
                    chainLength = Math.max(chainLength - 1, 2);
                }
                this.#addConstraints(chainLength);
            }
            else {
                // the chain length is 2 : means just one constraint
                // Try to get a clever constraint.
                if (!this.#addCleverConstraint()) {
                    // Need to set a value to a cell
                    const empty_cells = Object.values(this.#solver.snapshot.cells)
                        .filter(cell => cell.value === null);
                    const random_cell = empty_cells[Math.floor(Math.random() * empty_cells.length)];
                    this.futoshiki.setValue(random_cell.x, random_cell.y, this.#solution.cells[random_cell.key].value);
                }
            }
        }
        // Clean the numbers
        console.log('Removed', this.#cleanNumbers(), 'number(s)');
        console.log('Removed', this.#cleanConstraints(), 'constraint(s)');
        this.#solver.reset();
        console.log('SOLVE STATE', this.#solver.solve());
        if (this.#solver.snapshot) {
            // console.table(this.#solver.snapshot.toArray())
            console.log('SOLVED USING GUESSES');
        }
        else {
            console.log('SOLVED');
        }
    }
    #addConstraints(length) {
        // Add constraints to the futoshiki, based on the solutions values.
        const cells = this.#chain_of_n_growing_cells(length);
        for (let index = 0; index < cells.length - 1; index++) {
            this.futoshiki.setConstraintByKey(cells[index].key, '<', cells[index + 1].key);
        }
    }
    #addCleverConstraint() {
        // The idea is to get a random empty cell
        // Check the available values for this cell and compare with the values of the adjacent cells
        // if using one constraint can solve this cell, then add it
        // if not, try another cell
        const empty_cells = Object.values(this.#solver.futoshiki.cells)
            .filter(cell => cell.value === null ||
            this.solution.cells[cell.key].value !== cell.value);
        while (empty_cells.length > 0) {
            // Get a random empty cell
            const id = Math.floor(Math.random() * empty_cells.length);
            const random_cell = empty_cells.splice(id, 1)[0];
            // Get all adjacent cells without constraints
            const adjacent_cells = this.#solver.futoshiki.adjacentCells(random_cell)
                .filter(cell => !this.#solver.futoshiki.hasConstraint(cell.key, random_cell.key)); // only cell that is not constraint to.
            // No available adjacent cells ? try another cell
            if (adjacent_cells.length === 0) {
                continue;
            }
            // get the min and max value of the random_cell
            const custom_value = this.#solver.futoshiki.cells[random_cell.key].values;
            const custom_min = custom_value[0];
            const custom_max = custom_value[custom_value.length - 1];
            const custom_real_value = this.#solution.cells[random_cell.key].value;
            while (adjacent_cells.length > 0) {
                // Get a random adjacent cells
                const random_adjacent_cell = adjacent_cells.splice(Math.floor(Math.random() * adjacent_cells.length), 1)[0];
                const random_values = this.#solver.futoshiki.cells[random_adjacent_cell.key].values;
                const random_min = random_values[0];
                const random_max = random_values[random_values.length - 1];
                const adjacent_real_value = this.#solution.cells[random_adjacent_cell.key].value;
                if (custom_max < random_min) {
                    continue;
                }
                if (custom_min > random_max) {
                    continue;
                }
                // The values are overlapping
                this.futoshiki.setConstraintByKey(random_cell.key, custom_real_value > adjacent_real_value ? '>' : '<', random_adjacent_cell.key);
                return true;
            }
        }
        return false;
    }
    #cleanNumbers() {
        const cells = Object.values(this.futoshiki.cells)
            .filter(cell => cell.value !== null);
        let count = 0;
        while (cells.length > 0) {
            // Try to remove a value
            const random_cell = cells.splice(Math.floor(Math.random() * cells.length), 1)[0];
            const value = random_cell.value;
            random_cell.setToNull();
            this.#solver.reset();
            this.#solver.solve();
            if (this.#solver.getState() !== FUTOSHIKI_SOLUTION.UNIQUE) {
                // The value is needed
                this.futoshiki.setValue(random_cell.x, random_cell.y, value);
            }
            else {
                count++;
            }
        }
        return count;
    }
    #cleanConstraints() {
        // Remove constraints that are not needed
        // Each cell can have a greater or lesser constraint
        // But no need to check both greater and lesser, as a greater for a cell will be a lesser for the other
        const cells = Object.values(this.futoshiki.cells)
            .filter(cell => cell.lesserThan.length > 0);
        let count = 0;
        while (cells.length > 0) {
            const random_cell = cells.splice(Math.floor(Math.random() * cells.length), 1)[0];
            if (random_cell.lesserThan.length === 0) {
                continue;
            }
            const random_constraint = random_cell.lesserThan[Math.floor(Math.random() * random_cell.lesserThan.length)];
            this.futoshiki.removeConstraintByKeys(random_cell.key, random_constraint);
            this.#solver.reset();
            this.#solver.solve();
            if (this.#solver.getState() !== FUTOSHIKI_SOLUTION.UNIQUE) {
                this.futoshiki.setConstraintByKey(random_cell.key, '<', random_constraint);
            }
            else {
                count++;
            }
        }
        return count;
    }
    #chain_of_n_growing_cells(n) {
        const first_value = this.futoshiki.size - n + 1;
        const cells = [];
        // Get a random empty cell from #futoshiki
        // like a snake, get an adjacent empty cell in the chain
        // Get a random empty cell from #futoshiki
        const empty_cells = Object.values(this.futoshiki.cells)
            .filter(cell => cell.value === null)
            .filter(cell => this.#solution.cells[cell.key].value <= first_value);
        // Get a random value
        const random_cell = empty_cells[Math.floor(Math.random() * empty_cells.length)];
        // Add the first cell
        cells.push(random_cell);
        // like a snake, get an adjacent empty cell in the chain
        while (cells.length < n) {
            const last_cell = cells[cells.length - 1];
            // Get the adjacent cells that are greater
            const adjacent_cells = this.futoshiki.adjacentCells(last_cell)
                .filter(cell => cell.value === null)
                .filter(cell => this.#solution.cells[cell.key].value > this.#solution.cells[last_cell.key].value);
            if (adjacent_cells.length === 0) {
                break;
            }
            // Get the adjacent cell that is greater. Get the minimal
            adjacent_cells.sort((a, b) => this.#solution.cells[a.key].value - this.#solution.cells[b.key].value);
            cells.push(adjacent_cells[0]);
        }
        return cells;
    }
}
function rand2(a, b) {
    return Math.random() < 0.5 ? [a, b] : [b, a];
}
function Latin(n) {
    const xy = Array.from({ length: n }, () => Array(n).fill(0));
    const xz = Array.from({ length: n }, () => Array(n).fill(0));
    const yz = Array.from({ length: n }, () => Array(n).fill(0));
    for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
            const k = (i + j) % n;
            xy[i][j] = k;
            xz[i][k] = j;
            yz[j][k] = i;
        }
    }
    let mxy = 0, mxz = 0, myz = 0;
    let m = [0, 0, 0];
    let proper = true;
    const minIter = n * n * n;
    for (let iter = 0; iter < minIter || !proper; iter++) {
        let i, j, k, i2, j2, k2, i2_, j2_, k2_;
        if (proper) {
            do {
                i = Math.floor(Math.random() * n);
                j = Math.floor(Math.random() * n);
                k = Math.floor(Math.random() * n);
            } while (xy[i][j] === k);
            i2 = yz[j][k];
            j2 = xz[i][k];
            k2 = xy[i][j];
            i2_ = i;
            j2_ = j;
            k2_ = k;
        }
        else {
            [i, j, k] = m;
            [i2, i2_] = rand2(yz[j][k], myz);
            [j2, j2_] = rand2(xz[i][k], mxz);
            [k2, k2_] = rand2(xy[i][j], mxy);
        }
        proper = xy[i2][j2] === k2;
        if (!proper) {
            m = [i2, j2, k2];
            mxy = xy[i2][j2];
            myz = yz[j2][k2];
            mxz = xz[i2][k2];
        }
        xy[i][j] = k2_;
        xy[i][j2] = k2;
        xy[i2][j] = k2;
        xy[i2][j2] = k;
        yz[j][k] = i2_;
        yz[j][k2] = i2;
        yz[j2][k] = i2;
        yz[j2][k2] = i;
        xz[i][k] = j2_;
        xz[i][k2] = j2;
        xz[i2][k] = j2;
        xz[i2][k2] = j;
    }
    return xy;
}
