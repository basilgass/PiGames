// src/helpers/HelpersFunction.ts
function e(e) {
	return e.length === 0 ? null : e[Math.floor(Math.random() * e.length)];
}
function t(e) {
	let t = Object.values(e);
	for (let e = t.length - 1; e > 0; e--) {
		let n = Math.floor(Math.random() * (e + 1)), r = t[e];
		t[e] = t[n], t[n] = r;
	}
	return t;
}
function n(e, t) {
	let n = e.map((e) => {
		let n = t(e);
		if (!Number.isFinite(n) || n <= 0) throw Error(`The weight ( ${n} ) is not valid`);
		return {
			value: e,
			key: Math.random() ** (1 / n)
		};
	});
	return n.sort((e, t) => t.key - e.key), n.map((e) => e.value);
}
// src/helpers/grid.ts
function r(e, t) {
	for (let n = 0; n < e.length; n++) for (let r = 0; r < e[n].length; r++) t(e[n][r], n, r, e);
}
function i(e, t, n) {
	for (let r = 0; r < e.length; r++) {
		if (e[r][t] === void 0) throw Error(`The col ( ${t} ) is in the correct range.`);
		n(e[r][t], r, t, e);
	}
}
function a(e, t, n) {
	if (e[t] === void 0) throw Error(`The row ( ${t} ) is in the correct range.`);
	for (let r = 0; r < e[t].length; r++) n(e[t][r], t, r, e);
}
function o(e, t, n, r, i) {
	i && r(e[t][n], t, n, e);
	for (let i = 0; i < e.length; i++) i !== t && r(e[i][n], i, n, e);
	for (let i = 0; i < e[t].length; i++) i !== n && r(e[t][i], t, i, e);
}
function s(e, t) {
	return e.map((n, r) => n.map((n, i) => t(n, r, i, e)));
}
function c(e, t) {
	let n = [];
	for (let r = 0; r < e; r++) {
		let i = [];
		for (let n = 0; n < e; n++) i.push(t(r, n));
		n.push(i);
	}
	return n;
}
function l(e, t) {
	for (let n = 0; n < e.length; n++) for (let r = 0; r < e[n].length; r++) if (!t(e[n][r], n, r, e)) return !1;
	return !0;
}
function u(e, t) {
	for (let n = 0; n < e.length; n++) for (let r = 0; r < e[n].length; r++) if (t(e[n][r], n, r, e)) return !0;
	return !1;
}
function d(e, t, n, r) {
	let i = [];
	r && i.push(e[t][n]);
	for (let r = 0; r < e.length; r++) r !== t && i.push(e[r][n]);
	for (let r = 0; r < e[t].length; r++) r !== n && i.push(e[t][r]);
	return i;
}
function f(e, t, n, r = 1) {
	return {
		top: e[t - r]?.[n] ?? null,
		bottom: e[t + r]?.[n] ?? null,
		left: e[t]?.[n - r] ?? null,
		right: e[t]?.[n + r] ?? null
	};
}
function p(e, t = 0) {
	if (!Array.isArray(e)) return !1;
	let n = e.length;
	return t > 0 && t !== n ? !1 : e.every((e) => Array.isArray(e) && e.length === n);
}
function m(e, t, n) {
	return t < 0 || n < 0 ? null : e[t][n];
}
function h(e, t, n, r, i = 2) {
	let a = r === "top" || r === "bottom" ? 0 : 1, o = r === "right" || r === "left" ? 0 : 1, s = r === "right" ? 1 : -1, c = r === "bottom" ? 1 : -1, l = [];
	for (let r = 1; r <= i; r++) {
		let i = t + c * o * r, u = n + s * a * r;
		i >= 0 && i < e.length && u >= 0 && u < e[i].length && l.push(e[i][u]);
	}
	return l;
}
// src/helpers/validate.ts
function g(e, t, n, r) {
	if (!Number.isSafeInteger(e) || e < t || e > n) throw RangeError(`${r} must be an integer between ${t} and ${n}.`);
	return e;
}
function _(e, t, n) {
	return g(e, t, n, "size");
}
function v(e, t, n) {
	g(t, 0, e - 1, "row"), g(n, 0, e - 1, "col");
}
// src/helpers/bits.ts
function y(e) {
	return 1 << e;
}
function b(e) {
	return (1 << e) - 1 << 1;
}
function x(e, t) {
	return !!(e & 1 << t);
}
function S(e) {
	let t = 0;
	for (; e;) e &= e - 1, t++;
	return t;
}
function C(e) {
	return e !== 0 && !(e & e - 1);
}
function w(e) {
	if (!C(e)) throw RangeError("The mask is not single");
	return E(e);
}
function T(e) {
	return e === 0 ? null : E(e);
}
function E(e) {
	return 31 - Math.clz32(e & -e);
}
function ee(e) {
	return e === 0 ? null : 31 - Math.clz32(e);
}
function D(e) {
	let t = [];
	for (let n = e; n !== 0; n &= n - 1) t.push(E(n));
	return t;
}
function O(e, t) {
	return e | 1 << t;
}
function k(e, t) {
	return e & ~(1 << t);
}
function A(e) {
	return b(e - 1);
}
function j(e, t) {
	return b(t) & ~b(e);
}
function M(e, t) {
	return b(t) & ~e;
}
function N(e, t) {
	return e | t;
}
function P(e, t) {
	return e & t;
}
function F(e, t) {
	return e & ~t;
}
function I(e, t) {
	return Number.isInteger(e) && e >= 0 && e <= 2147483647 && D(e).every((e) => t(e));
}
function L(e) {
	let t = 0;
	return e.forEach((e) => t = O(t, e)), t;
}
var R = {
	bit: y,
	full: b,
	has: x,
	count: S,
	isSingle: C,
	single: w,
	lowest: T,
	highest: ee,
	values: D,
	add: O,
	remove: k,
	below: A,
	above: j,
	complement: M,
	union: N,
	intersection: P,
	difference: F,
	validMask: I,
	fromValues: L
}, z = class {
	_size = 0;
	_cells = [];
	_maxGuesses = 20;
	_isSolvable = null;
	_solution = [];
	_rating = null;
	#e = 0;
	#t = 300;
	#n = [];
	#r = /* @__PURE__ */ new Set();
	get grid() {
		return this._cells;
	}
	get size() {
		return this._size;
	}
	emptyGrid(e) {
		return this.#i(e), this._emit({
			type: "grid",
			size: this._size
		}), this;
	}
	#i(e) {
		this._size = this._validateSize(e), this._cells = c(this._size, (e, t) => this.#a(e, t)), this._isSolvable = null, this._solution = [], this.#e = 0, this.#n = [], this._rating = null;
	}
	#a(e, t) {
		return v(this._size, e, t), this._createCell(e, t);
	}
	generate(e, t) {
		this._validateSize(e);
		let n = this.#s(t);
		return this.#i(e), this.#o(this._generatePuzzle(n)), this._emit({
			type: "grid",
			size: this._size
		}), this;
	}
	parse(e) {
		let t = this._parseText(e);
		return this.#o(t), this.hasUniqueSolution(), this._emit({
			type: "grid",
			size: this._size
		}), this;
	}
	toPuzzle(e = !1) {
		return {
			size: this._size,
			givens: s(this._cells, (t) => e ? this.getCellValue(t) : t.given),
			...this._extraPuzzle()
		};
	}
	fromPuzzle(e) {
		return this.#o(e), this._emit({
			type: "grid",
			size: this._size
		}), this;
	}
	#o(e) {
		this.#u(e), this.#i(e.size), r(this._cells, (t, n, r) => {
			t.given = e.givens[n][r];
		}), this._loadExtraPuzzle(e);
	}
	_extraPuzzle() {
		return {};
	}
	_loadExtraPuzzle(e) {}
	toSnapshot(e = "") {
		return {
			id: e,
			puzzle: this.toPuzzle(),
			userValues: c(this._size, (e, t) => this._cells[e][t].userValue),
			userCandidates: c(this._size, (e, t) => this._cells[e][t].userCandidates),
			...this._extraSnapshot()
		};
	}
	fromSnapshot(e) {
		return this.#d(e), this.#o(e.puzzle), this._loadExtraSnapshot(e), r(e.userValues, (t, n, r) => {
			this._cells[n][r].userValue = t, this._cells[n][r].userCandidates = e.userCandidates[n][r];
		}), this.validateUserValues(), this._emit({
			type: "grid",
			size: this._size
		}), this;
	}
	_extraSnapshot() {
		return {};
	}
	_loadExtraSnapshot(e) {}
	_toShare() {
		let e = [];
		for (let t = 0; t < this._size; t++) {
			let n = [];
			for (let e = 0; e < this._size; e++) {
				let r = this._cells[t][e];
				n.push(r.given === null ? "_" : String(r.given));
			}
			e.push(n.join(""));
		}
		return e.join("\n");
	}
	share() {
		return this._toShare();
	}
	#s(e) {
		let t = {
			maxGuesses: this._maxGuesses,
			minDifficulty: 0,
			maxAttempts: 10,
			trackDeductions: !1
		};
		if (e == null) return {
			...t,
			...this._validateExtraConfig({})
		};
		if (e.maxGuesses !== void 0) {
			if (typeof e.maxGuesses == "number" && e.maxGuesses >= 0 && e.maxGuesses <= this._maxGuesses) t.maxGuesses = e.maxGuesses;
			else throw Error("config.maxGuesses must be non negative");
		}
		if (t.minDifficulty = g(e?.minDifficulty ?? 0, 0, 6, "difficulty"), t.maxAttempts = g(e?.maxAttempts ?? 10, 1, 20, "attempts"), e.trackDeductions !== void 0) {
			if (typeof e.trackDeductions == "boolean") t.trackDeductions = e.trackDeductions;
			else throw Error("config.trackDeductions must be a boolean");
		}
		let n = this._validateExtraConfig(e);
		return {
			...t,
			...n
		};
	}
	_validateExtraConfig(e) {
		return e;
	}
	isValidConfig(e) {
		try {
			return this.#s(e), !0;
		} catch {
			return !1;
		}
	}
	_validateSize(e) {
		return _(e, this._minSize, this._maxSize);
	}
	_validateExtraPuzzle(e) {}
	#c(e, t) {
		return e === null || Number.isInteger(e) && this._validatePuzzleValue(e, t);
	}
	_validateValue(e) {
		if (!this.#c(e, this._size)) throw RangeError(`Invalid value: ${e}`);
		return e;
	}
	#l(e, t) {
		return R.validMask(e, (e) => this._validatePuzzleValue(e, t));
	}
	#u(e) {
		let t = this._validateSize(e.size);
		if (!p(e.givens, t)) throw Error("Puzzle values must be a square grid");
		return r(e.givens, (t, n, r) => {
			if (!this.#c(t, e.size)) throw Error(`(${n};${r}): value is not compatible`);
		}), this._validateExtraPuzzle(e), e;
	}
	isValidPuzzle(e) {
		try {
			return this.#u(e), !0;
		} catch {
			return !1;
		}
	}
	#d(e) {
		if (typeof e.id != "string") throw Error("Id must be a string");
		if (this.#u(e.puzzle), !p(e.userValues, e.puzzle.size)) throw Error(`User value is not a grid square of ${e.puzzle.size}`);
		if (u(e.userValues, (t, n, r) => e.puzzle.givens[n][r] !== null && e.userValues[n][r] !== null)) throw Error("UserValues cannot be over a given value.");
		if (u(e.userValues, (t) => !this.#c(t, e.puzzle.size))) throw Error("UserValues are not compatible");
		if (!p(e.userCandidates, e.puzzle.size)) throw Error(`User candidates value is not a grid square of ${e.puzzle.size}`);
		return r(e.userCandidates, (t, n, r) => {
			if (t !== 0) {
				if (e.puzzle.givens[n][r] !== null && e.userCandidates[n][r] !== 0) throw Error("UserCandidates cannot be over a given value.");
				if (!this.#l(e.userCandidates[n][r], e.puzzle.size)) throw Error(`User candidates value (${n}, ${r}) is incorrect`);
			}
		}), this._validateExtraSnapshot(e), e;
	}
	_validateExtraSnapshot(e) {}
	isValidSnapshot(e) {
		try {
			return this.#d(e), !0;
		} catch {
			return !1;
		}
	}
	getCellValue(e) {
		return e.given === null ? e.userValue : e.given;
	}
	getRow(e) {
		return g(e, 0, this._size - 1, "row"), [...this._cells[e]];
	}
	getColumn(e) {
		return g(e, 0, this._size - 1, "col"), this._cells.map((t) => t[e]);
	}
	isGiven(e, t) {
		return v(this._size, e, t), this._cells[e][t].given !== null;
	}
	hasContradiction(e) {
		return Object.values(e.contradiction).some(Boolean);
	}
	setGiven(e, t, n) {
		return v(this._size, e, t), this._validateValue(n), this._cells[e][t].given = n, this._isSolvable = null, this._solution = [], this._rating = 0, this;
	}
	clearGiven(e, t) {
		return this.setGiven(e, t, null);
	}
	setUserValue(e, t, n) {
		if (v(this._size, e, t), this._validateValue(n), this._cells[e][t].given !== null) throw Error("Cannot update a given cell value");
		let r = this._cells[e][t].userValue;
		return this._cells[e][t].userValue = n, this._changed([{
			row: e,
			col: t,
			prevValue: r,
			nextValue: n,
			kind: "value"
		}]), this;
	}
	clearUserValue(e, t) {
		return this.setUserValue(e, t, null), this;
	}
	toggleUserCandidate(e, t, n) {
		if (v(this._size, e, t), this._validateValue(n), this._cells[e][t].given !== null) throw Error("Cannot update a given cell value");
		let r = this._cells[e][t].userCandidates, i = R.has(r, n) ? R.remove(r, n) : R.add(r, n);
		return this._cells[e][t].userCandidates = i, this._changed([{
			row: e,
			col: t,
			prevValue: r,
			nextValue: i,
			kind: "candidate"
		}]), this;
	}
	setUserCandidates(e, t, n) {
		if (v(this._size, e, t), n.forEach((e) => {
			if (e === null) throw RangeError("Invalid value: null");
			this._validateValue(e);
		}), this._cells[e][t].given !== null) throw Error("Cannot update a given cell value");
		let r = this._cells[e][t].userCandidates, i = R.fromValues(n);
		return this._cells[e][t].userCandidates = i, this._changed([{
			row: e,
			col: t,
			prevValue: r,
			nextValue: i,
			kind: "candidate"
		}]), this;
	}
	clearUserCandidates(e, t) {
		return v(this._size, e, t), this._cells[e][t].userCandidates === 0 ? this : this.setUserCandidates(e, t, []);
	}
	clearAllUserCandidates() {
		let e = [];
		return r(this._cells, (t, n, r) => {
			t.userCandidates !== 0 && e.push({
				row: n,
				col: r,
				prevValue: t.userCandidates,
				nextValue: 0,
				kind: "candidate"
			}), t.userCandidates = 0;
		}), this._changed(e), this;
	}
	getUserCandidates(e, t) {
		return v(this._size, e, t), R.values(this._cells[e][t].userCandidates);
	}
	hasUniqueSolution() {
		let e = this._solveGame(this.toPuzzle(), { maxGuesses: this._maxGuesses });
		return e.solution === null || !e.unique ? (this._isSolvable = !1, this._solution = [], this._rating = null, !1) : (this._isSolvable = !0, this._solution = e.solution, this._rating = e.difficultyRating, !0);
	}
	getSolution() {
		return this._isSolvable === null && this.hasUniqueSolution(), this._isSolvable ? c(this._size, (e, t) => this._solution[e][t]) : null;
	}
	getDifficulty() {
		return this._isSolvable === null && this.hasUniqueSolution(), this._isSolvable ? this._rating : null;
	}
	checkUserValues() {
		if (this._isSolvable === null && this.hasUniqueSolution(), !this._isSolvable) return null;
		let e = [];
		return r(this._cells, (t, n, r) => {
			let i = this.getCellValue(t);
			i !== null && i !== this._solution[n][r] && e.push(t);
		}), e;
	}
	isSolved() {
		return this._isSolvable === null && this.hasUniqueSolution(), this._isSolvable ? l(this._cells, (e, t, n) => this.getCellValue(e) === this._solution[t][n]) : !1;
	}
	hint() {
		if (this._isSolvable === null && this.hasUniqueSolution(), !this._isSolvable) return null;
		let e = this.checkUserValues();
		if (e !== null && e.length > 0) {
			let { row: t, col: n } = e[0];
			return {
				row: t,
				col: n,
				kind: "wrong",
				value: this._solution[t][n]
			};
		}
		let { deductions: t } = this._solveGame(this.toPuzzle(!0), { trackDeductions: !0 });
		for (let { row: e, col: n, value: r, technique: i } of t) if (this.getCellValue(this._cells[e][n]) === null) return {
			row: e,
			col: n,
			kind: i,
			value: r
		};
		return null;
	}
	undo(e = 1) {
		g(e, 1, this.#n.length - this.#e, "history steps");
		let t = this.#e + e, n = [];
		for (; this.#e < t;) {
			let e = this.#n[this.#e];
			e.forEach((e) => this.#f(e, e.prevValue)), this.#e++, n.push(...e.map((e) => {
				let { row: t, col: n, prevValue: r, kind: i, nextValue: a } = e;
				return {
					row: t,
					col: n,
					kind: i,
					prevValue: a,
					nextValue: r
				};
			}));
		}
		return this._emit({
			type: "user",
			changes: n,
			source: "undo"
		}), this;
	}
	redo(e = 1) {
		g(e, 1, this.#e, "history steps");
		let t = this.#e - e, n = [];
		for (; this.#e > t;) {
			this.#e--;
			let e = this.#n[this.#e];
			e.forEach((e) => this.#f(e, e.nextValue)), n.push(...e);
		}
		return this._emit({
			type: "user",
			changes: n,
			source: "redo"
		}), this;
	}
	canUndo() {
		return this.#e < this.#n.length;
	}
	canRedo() {
		return this.#e > 0;
	}
	#f(e, t) {
		let n = this._cells[e.row][e.col];
		e.kind === "value" ? n.userValue = t : n.userCandidates = t;
	}
	_changed(e) {
		let t = e.filter((e) => e.prevValue !== e.nextValue);
		t.length !== 0 && (this._record(t), this._emit({
			type: "user",
			changes: t,
			source: "edit"
		}));
	}
	_record(e) {
		this.#e > 0 && (this.#n = this.#n.splice(this.#e)), this.#e = 0, this.#n.unshift(e), this.#n.length > this.#t && (this.#n = this.#n.slice(0, this.#t));
	}
	onChange(e) {
		return this.#r.add(e), () => this.#r.delete(e);
	}
	_emit(e) {
		if (this.#r.size !== 0) {
			if (e.type === "user") {
				let t = this.#p(e.changes);
				if (t.length === 0) return;
				t.forEach((e) => Object.freeze(e)), Object.freeze(t), e.changes = t;
			}
			[...this.#r].forEach((t) => {
				try {
					t({ ...e });
				} catch (e) {
					console.error(e);
				}
			});
		}
	}
	#p(e) {
		let t = /* @__PURE__ */ new Map();
		for (let n of e) {
			let { row: e, col: r, kind: i } = n, a = `${e}-${r}:${i}`, o = t.get(a);
			o ? o.nextValue = n.nextValue : t.set(a, { ...n });
		}
		return [...t.values()].filter((e) => e.nextValue !== e.prevValue);
	}
}, B = class extends Error {
	message;
	cause;
	constructor(e) {
		super(), this.message = "Puzzle cannot be solved", this.cause = e;
	}
}, V = class extends Error {}, H = class {
	_size;
	_config;
	_givens = [];
	_candidates = [];
	_gridStack = [];
	_deductions = [];
	_guesses = 0;
	_technique;
	_techniqueCounts = /* @__PURE__ */ new Map();
	#e = [];
	constructor(e, t, n) {
		this._size = e, this._config = n, this._givens = t.map((e) => [...e]);
	}
	run() {
		this._guesses = 0, this._deductions = [], this._techniqueCounts = /* @__PURE__ */ new Map(), this.#e = this._levels();
		let e = s(this._givens, (e) => e === null ? this._fullMask() : R.bit(e));
		this._initialize(e);
		let t, n = 0, r = [], i = !1;
		do {
			let e;
			try {
				this._gridStack.length > 0 && this._popGrid(), e = this.#t();
			} catch (t) {
				if (t instanceof B) e = {
					result: "contradiction",
					cause: [{
						row: t.cause.row,
						col: t.cause.col,
						value: 0
					}]
				};
				else throw t;
			}
			if (e.result === "resolved") n++, t === void 0 && (t = this._solution());
			else if (e.result === "ambiguous") {
				if (r.length === 0 && (r = e.cause), this._guesses >= this._config.maxGuesses) {
					i = !0;
					break;
				}
				this._guesses++, this._guessGrid();
			} else if (this._gridStack.length === 0 && n === 0) return this.#n({ ambiguousCells: e.cause });
		} while (this._gridStack.length > 0 && n < 2);
		return i ? this.#n() : n === 1 ? this.#n({
			unique: !0,
			unresolved: !1,
			solution: t,
			difficultyRating: this._rating()
		}) : n >= 2 ? this.#n({
			unresolved: !1,
			solution: t,
			ambiguousCells: r
		}) : this.#n({ ambiguousCells: r });
	}
	#t() {
		try {
			let e = !0;
			for (; e;) {
				e = !1;
				for (let t of this.#e) if (!t.enabledBy || this._config[t.enabledBy]) {
					for (let n of t.steps) if (this._technique = n.technique, n.run()) {
						this._techniqueCounts.set(n.technique, (this._techniqueCounts.get(n.technique) ?? 0) + 1), e = !0;
						break;
					}
					if (e) break;
					if (this._isResolved()) return {
						result: "resolved",
						cause: []
					};
				}
				if (!e) {
					if (this._config.maxGuesses > 0) {
						let e = this._ambiguousCells();
						if (e.length > 0) return {
							result: "ambiguous",
							cause: e
						};
					}
					return {
						result: "unresolved",
						cause: []
					};
				}
			}
		} catch (e) {
			if (e instanceof B) {
				let { row: t, col: n } = e.cause;
				return {
					result: "contradiction",
					cause: [{
						row: t,
						col: n,
						value: 0
					}]
				};
			}
			throw Error("Unknown error", { cause: e });
		}
		return {
			result: "unresolved",
			cause: []
		};
	}
	#n(e) {
		return Object.assign({}, {
			unique: !1,
			unresolved: !0,
			solution: null,
			deductions: this._deductions,
			ambiguousCells: [],
			guesses: this._guesses,
			difficultyRating: null
		}, e);
	}
	_ambiguousCells() {
		let e = [];
		return r(this._candidates, (t, n, r) => {
			R.isSingle(t) || e.push({
				row: n,
				col: r,
				value: t
			});
		}), e;
	}
	_guessGrid() {
		let e = this._chooseGuessCell();
		if (e === null) throw Error("Guess cell not found.");
		let t = c(this._size, (e, t) => this._candidates[e][t]);
		this._gridStack.push({
			row: e.row,
			col: e.col,
			grid: t
		});
	}
	_popGrid() {
		if (this._gridStack.length === 0) return;
		let { row: e, col: t, grid: n } = this._gridStack.pop(), r = R.lowest(n[e][t]);
		if (r === null) throw new B({
			row: e,
			col: t
		});
		try {
			this._restoreGrid(n, e, t, r);
		} finally {
			n[e][t] = R.remove(n[e][t], r), n[e][t] !== 0 && this._gridStack.push({
				row: e,
				col: t,
				grid: n
			});
		}
	}
	_solution() {
		return c(this._size, (e, t) => R.single(this._candidates[e][t]));
	}
};
// src/games/futoshiki/futoshiki.solver.ts
function U(e, t) {
	return new W(e, t).run();
}
var W = class extends H {
	#e;
	#t;
	#n;
	#r;
	constructor(e, t) {
		super(e.size, e.givens, Object.assign({}, {
			subsets: !0,
			maxGuesses: Infinity,
			clueWeight: {
				values: 3,
				signs: 1
			},
			trackDeductions: !1
		}, t)), this.#e = e.inequalities, this.#t = [], r(this.#e.right, (e, t, n) => {
			if (e !== null) {
				let r = e === ">" ? {
					row: t,
					col: n
				} : {
					row: t,
					col: n + 1
				}, i = e === ">" ? {
					row: t,
					col: n + 1
				} : {
					row: t,
					col: n
				};
				this.#t.push({
					value: e,
					greater: r,
					smaller: i,
					isResolved: !1
				});
			}
		}), r(this.#e.bottom, (e, t, n) => {
			if (e !== null) {
				let r = e === ">" ? {
					row: t,
					col: n
				} : {
					row: t + 1,
					col: n
				}, i = e === ">" ? {
					row: t + 1,
					col: n
				} : {
					row: t,
					col: n
				};
				this.#t.push({
					value: e,
					greater: r,
					smaller: i,
					isResolved: !1
				});
			}
		}), this.#n = [], this.#r = { singles: 0 };
	}
	_fullMask() {
		return R.full(this._size);
	}
	_initialize(e) {
		this._technique = "single", this.#f((t, n) => e[t][n], !0);
	}
	_levels() {
		return [{ steps: [
			{
				technique: "single",
				run: () => this.#i()
			},
			{
				technique: "inequality",
				run: () => this.#a()
			},
			{
				technique: "hidden single",
				run: () => this.#s()
			}
		] }, {
			enabledBy: "subsets",
			steps: [{
				technique: "subset",
				run: () => this.#l()
			}]
		}];
	}
	_isResolved() {
		return this.#r.singles === this._size ** 2 && l(this._candidates, (e, t, n) => !(!R.isSingle(e) || !this.#d(t, n, "col") || !this.#d(t, n, "row")));
	}
	_chooseGuessCell() {
		let e = {
			row: -1,
			col: -1
		}, t = this._size + 1;
		return r(this._candidates, (n, r, i) => {
			R.isSingle(n) || R.count(n) < t && (t = R.count(n), e = {
				row: r,
				col: i
			});
		}), e.row === -1 ? null : e;
	}
	_restoreGrid(e, t, n, r) {
		this.#f((t, n) => e[t][n], !1), this.#m(t, n, R.bit(r)) || this.#n.push({
			row: t,
			col: n,
			value: r
		});
	}
	_rating() {
		return this._guesses >= 1 ? Math.min(this._guesses + 1, 6) : +!!this._techniqueCounts.get("subset");
	}
	#i() {
		let e = !1;
		for (; this.#n.length > 0;) {
			let { row: t, col: n, value: r } = this.#n.pop();
			o(this._candidates, t, n, (t, n, i) => {
				if (R.has(t, r)) {
					let a = this.#m(n, i, R.remove(t, r));
					e ||= a;
				}
			});
		}
		return e;
	}
	#a() {
		let e = !1;
		return this.#t.forEach((t) => {
			if (t.isResolved) return;
			let n = this.#o(t);
			e ||= n;
		}), e;
	}
	#o(e) {
		let { row: t, col: n } = e.greater, { row: r, col: i } = e.smaller, a = this._candidates[t][n], o = this._candidates[r][i], s = R.lowest(o);
		if (s === null) throw new B({
			row: r,
			col: i
		});
		a = R.remove(a, s), a = R.difference(a, R.below(s));
		let c = R.highest(a);
		if (c === null) throw new B({
			row: t,
			col: n
		});
		o = R.remove(o, c), o = R.difference(o, R.above(c, this._size));
		let l = !1;
		if (a !== this._candidates[t][n]) {
			let e = this.#m(t, n, a);
			l ||= e;
		}
		if (o !== this._candidates[r][i]) {
			let e = this.#m(r, i, o);
			l ||= e;
		}
		return e.isResolved = R.isSingle(a) && R.isSingle(o), l;
	}
	#s() {
		let e = !1;
		for (let t = 0; t < this._size; t++) {
			let n = this.#c(t, "row");
			e ||= n;
			let r = this.#c(t, "col");
			e ||= r;
		}
		return e;
	}
	#c(e, t) {
		let n = !1, r = 0, o = 0, s = t === "col" ? i : a;
		if (s(this._candidates, e, (e) => {
			o = R.union(o, R.intersection(r, e)), r = R.union(r, e);
		}), R.count(r) !== this._size) throw new B({
			row: t === "col" ? 0 : e,
			col: t === "col" ? e : 0
		});
		let c = R.values(R.difference(r, o));
		for (let t of c) s(this._candidates, e, (e, r, i) => {
			if (R.has(e, t)) {
				let e = this.#m(r, i, R.bit(t));
				n ||= e;
			}
		});
		return n;
	}
	#l() {
		let e = !1;
		for (let t = 0; t < this._size; t++) {
			let n = this.#u(t, "col"), r = this.#u(t, "row");
			e = e || n || r;
		}
		return e;
	}
	#u(e, t) {
		let n = !1, r = R.full(this._size), i = t === "col";
		for (let t of R.values(r)) {
			if (!R.has(r, t)) continue;
			r = R.remove(r, t);
			let a = i ? this.#p(t - 1, e) : this.#p(e, t - 1);
			if (R.isSingle(a) || R.count(a) === this._size) continue;
			let o = 0;
			for (let t of R.values(r)) {
				let n = i ? this.#p(t - 1, e) : this.#p(e, t - 1);
				R.isSingle(n) || R.count(n) === this._size ? r = R.remove(r, t) : n === a && (r = R.remove(r, t), o++);
			}
			if (o === 0) continue;
			o++;
			let s = R.count(a);
			if (o > s) throw new B({
				row: i ? t - 1 : e,
				col: i ? e : t - 1
			});
			if (!(o < s)) for (let t of R.values(R.full(this._size))) {
				let r = i ? this.#p(t - 1, e) : this.#p(e, t - 1);
				if (r !== a) {
					let o = this.#m(i ? t - 1 : e, i ? e : t - 1, R.difference(r, a));
					n ||= o;
				}
			}
		}
		return n;
	}
	#d(e, t, n) {
		let r = n === "col" ? this.#e.bottom[e][t] : this.#e.right[e][t];
		if (r === null) return !0;
		let i = n === "col" ? e + 1 : e, a = n === "col" ? t : t + 1, o = r === ">" ? R.lowest(this._candidates[e][t]) : R.lowest(this._candidates[i][a]), s = r === ">" ? R.lowest(this._candidates[i][a]) : R.lowest(this._candidates[e][t]);
		return o === null || s === null || o > s;
	}
	#f(e, t) {
		this.#n = [], this.#r.singles = 0, this._candidates = c(this._size, (n, r) => {
			let i = e(n, r);
			return i !== 0 && R.isSingle(i) && (this.#r.singles++, t && this.#n.push({
				row: n,
				col: r,
				value: R.single(i)
			})), i;
		}), this.#t.forEach((e) => {
			let t = this._candidates[e.greater.row][e.greater.col], n = this._candidates[e.smaller.row][e.smaller.col];
			e.isResolved = !1, R.isSingle(n) && R.isSingle(t) && (e.isResolved = R.single(t) > R.single(n));
		});
	}
	#p(e, t) {
		return this._candidates[e][t];
	}
	#m(e, t, n) {
		if (n === 0) throw new B({
			row: e,
			col: t
		});
		if (n === this._candidates[e][t]) return !1;
		if (this._candidates[e][t] = n, R.isSingle(n)) {
			let r = R.single(n);
			this.#n.push({
				row: e,
				col: t,
				value: r
			}), this.#r.singles++, this._config.trackDeductions && this._guesses === 0 && this._deductions.push({
				row: e,
				col: t,
				value: r,
				technique: this._technique
			});
		}
		return !0;
	}
};
// src/helpers/gridFillers/fillGrid.ts
function G(e) {
	_(e, 1, 20);
	let t = Array.from({ length: e }, () => Array(e).fill(0)), n = Array(e).fill(0), r = Array(e).fill(0), i = (a) => {
		if (a === e * e) return !0;
		let o = Math.floor(a / e), s = a % e, c = n[o] | r[s], l = R.values(R.complement(c, e));
		for (let e = l.length - 1; e > 0; e--) {
			let t = Math.floor(Math.random() * (e + 1));
			[l[e], l[t]] = [l[t], l[e]];
		}
		for (let e of l) {
			if (n[o] = R.add(n[o], e), r[s] = R.add(r[s], e), t[o][s] = e, i(a + 1)) return !0;
			n[o] = R.remove(n[o], e), r[s] = R.remove(r[s], e);
		}
		return !1;
	};
	return i(0), t;
}
// src/core/pigame.generator.ts
var K = class {
	generate(e, t = {}) {
		let n = g(t.minDifficulty ?? 0, 0, 6, "difficulty"), r = g(t.maxAttempts ?? 10, 1, 20, "attempts"), i = this.#e(e, t);
		for (let a = 1; a < r && i.rating < n; a++) {
			let n = this.#e(e, t);
			n.rating > i.rating && (i = n);
		}
		return i.puzzle;
	}
	#e(e, t) {
		let { state: n, clues: r } = this._buildState(e), i = 0;
		for (let e of this._shuffle(r, t)) {
			this._hide(n, e);
			let r = this._solve(this._toPuzzle(n), t);
			r.unique ? i = r.difficultyRating ?? 0 : this._restore(n, e);
		}
		return {
			puzzle: this._toPuzzle(n),
			rating: i
		};
	}
	_shuffle(e, n) {
		return t(e);
	}
	_toPuzzle(e) {
		return e;
	}
}, q = {
	easy: {
		subsets: !1,
		clueWeight: {
			values: 1,
			signs: 3
		}
	},
	medium: {
		subsets: !0,
		clueWeight: {
			values: 1,
			signs: 1
		}
	},
	hard: {
		subsets: !0,
		minDifficulty: 1,
		clueWeight: {
			values: 3,
			signs: 1
		}
	},
	expert: {
		maxGuesses: 2,
		minDifficulty: 2,
		clueWeight: {
			values: 3,
			signs: 1
		}
	}
};
function J(e, t) {
	return new Y().generate(e, t);
}
var Y = class extends K {
	_buildState(e) {
		let t = G(e), n = {
			givens: t,
			inequalities: {
				right: c(e, () => null),
				bottom: c(e, () => null)
			},
			size: e
		}, i = [];
		return r(t, (r, a, o) => {
			if (i.push({
				row: a,
				col: o,
				value: r,
				type: "value"
			}), o < e - 1) {
				let e = t[a][o] > t[a][o + 1] ? ">" : "<";
				n.inequalities.right[a][o] = e, i.push({
					row: a,
					col: o,
					value: e,
					type: "right"
				});
			}
			if (a < e - 1) {
				let e = t[a][o] > t[a + 1][o] ? ">" : "<";
				n.inequalities.bottom[a][o] = e, i.push({
					row: a,
					col: o,
					value: e,
					type: "bottom"
				});
			}
		}), {
			clues: i,
			state: n
		};
	}
	_shuffle(e, t) {
		let r = t?.clueWeight?.values ?? 3, i = t?.clueWeight?.signs ?? 1;
		return n(e, (e) => e.type === "value" ? r : i);
	}
	_hide(e, t) {
		let { row: n, col: r } = t;
		t.type === "value" ? e.givens[n][r] = null : e.inequalities[t.type][n][r] = null;
	}
	_restore(e, t) {
		let { row: n, col: r } = t;
		t.type === "value" ? e.givens[n][r] = t.value : e.inequalities[t.type][n][r] = t.value;
	}
	_solve(e, t) {
		return U(e, t);
	}
}, X = class extends z {
	_minSize = 3;
	_maxSize = 9;
	getSign(e, t, n) {
		if (v(this._size, e, t), n === "right") return this._cells[e][t].right;
		if (n === "bottom") return this._cells[e][t].bottom;
		if (n === "top") return g(e, 1, this._size - 1, "row"), this._cells[e - 1][t].bottom;
		if (n === "left") return g(t, 1, this._size - 1, "col"), this._cells[e][t - 1].right;
		throw Error("Direction must be \"top\", \"bottom\", \"left\" or \"right\".");
	}
	setSign(e, t, n, r) {
		if (v(this._size, e, t), [
			"<",
			">",
			null
		].indexOf(n) === -1) throw Error("Inequality sign must be \"<\", \">\" or null");
		if (r !== "right" && r !== "bottom") throw Error("Direction must be 'right' or 'bottom'");
		if (r === "right") {
			if (t + 1 >= this._size) throw Error("Cannot add sign at the end of a row");
			this._cells[e][t].right = n;
		} else {
			if (e + 1 >= this._size) throw Error("Cannot add sign at the end of a column");
			this._cells[e][t].bottom = n;
		}
		return this._isSolvable = null, this._solution = [], this._rating = null, this;
	}
	validateUserValues() {
		r(this._cells, (e) => {
			e.contradiction.value = !1, e.contradiction.right = !1, e.contradiction.bottom = !1, e.contradiction.left = !1, e.contradiction.top = !1;
		}), r(this._cells, (e, t, n) => {
			let r = this.getCellValue(e);
			if (r === null) return;
			let i = d(this._cells, t, n);
			e.contradiction.value = i.some((e) => this.getCellValue(e) === r), this.#e(e);
		});
		let e = [];
		return r(this._cells, (t) => {
			this.hasContradiction(t) && e.push(t);
		}), e;
	}
	#e(e) {
		let { row: t, col: n } = e, r = f(this._cells, t, n), i = this.getCellValue(e);
		if (i === null) return;
		let a = r.bottom === null ? null : this.getCellValue(r.bottom);
		if (e.bottom !== null && r.bottom !== null && a !== null) {
			let t = e.bottom === ">" ? i <= a : i >= a;
			e.contradiction.bottom = t, r.bottom.contradiction.top = t;
		}
		let o = r.right === null ? null : this.getCellValue(r.right);
		if (e.right !== null && r.right !== null && o !== null) {
			let t = e.right === ">" ? i <= o : i >= o;
			e.contradiction.right = t, r.right.contradiction.left = t;
		}
	}
	_createCell(e, t) {
		return {
			row: e,
			col: t,
			given: null,
			userValue: null,
			userCandidates: 0,
			right: null,
			bottom: null,
			contradiction: {
				value: !1,
				right: !1,
				bottom: !1,
				left: !1,
				top: !1
			}
		};
	}
	_validatePuzzleValue(e, t) {
		return e >= 1 && e <= t;
	}
	_validateExtraPuzzle(e) {
		let t = e.size;
		if (!e.inequalities?.right || !e.inequalities?.bottom) throw Error("Puzzle inequalities are missing");
		if (!p(e.inequalities.right, t)) throw Error("Puzzle right inequalities must be a square grid");
		if (!p(e.inequalities.bottom, t)) throw Error("Puzzle bottom inequalities must be a square grid");
		r(e.inequalities.bottom, (e, n) => {
			if (e !== null) {
				if (n === t - 1) throw Error("No inequalities in the last row");
				if (e !== "<" && e !== ">") throw Error("Some (bottom) inequalities are incorrect");
			}
		}), r(e.inequalities.right, (e, n, r) => {
			if (e !== null) {
				if (r === t - 1) throw Error("No inequalities in the last column");
				if (e !== "<" && e !== ">") throw Error("Some (right) inequalities are incorrect");
			}
		});
	}
	_extraPuzzle() {
		return { inequalities: {
			right: s(this._cells, (e) => e.right),
			bottom: s(this._cells, (e) => e.bottom)
		} };
	}
	_loadExtraPuzzle(e) {
		r(this._cells, (t, n, r) => {
			t.right = e.inequalities.right[n][r], t.bottom = e.inequalities.bottom[n][r];
		});
	}
	_validateExtraConfig(e) {
		let t = { subsets: !0 };
		if (e.subsets !== void 0) {
			if (typeof e.subsets == "boolean") t.subsets = e.subsets;
			else throw Error("config.subsets must be a boolean");
		}
		let n = {
			values: 3,
			signs: 1
		};
		if (e.clueWeight) {
			if (e.clueWeight.values !== void 0) {
				if (Number.isFinite(e.clueWeight.values) && e.clueWeight.values > 0) n.values = e.clueWeight.values;
				else throw Error(`The weight ( ${e.clueWeight.values} ) is not valid`);
			}
			if (e.clueWeight.signs !== void 0) {
				if (Number.isFinite(e.clueWeight.signs) && e.clueWeight.signs > 0) n.signs = e.clueWeight.signs;
				else throw Error(`The weight ( ${e.clueWeight.signs} ) is not valid`);
			}
		}
		return {
			...t,
			clueWeight: n
		};
	}
	_parseText(e) {
		let t = e.split(/\r?\n/), n = t.length;
		if (n % 2 == 0) throw Error("There must be an odd number of lines.");
		t.forEach((e, t) => {
			if (e.length > n) throw Error(`Line ${t + 1} must have at most ${n} characters.`);
		});
		let i = t.map((e) => e.padEnd(n).split("")), a = (i.length + 1) / 2;
		r(i, (e, t, n) => {
			if (t % 2 == 1 && n % 2 == 1 && e !== " ") throw Error(`Line ${t + 1}, column ${n + 1} : No sign at intersection`, { cause: /* @__PURE__ */ Error("No sign at intersection") });
		});
		let o = (e) => e === void 0 || e === "_" || e === " " ? null : g(+e, 1, a, "given");
		function s(e, t) {
			if (e === void 0 || e === " ") return null;
			if (t === "bottom") {
				if (e === "^") return "<";
				if (e === "v") return ">";
				throw Error("Inequality sign must be '^', 'v' or ' ' (empty space)");
			}
			if (e === ">" || e === "<") return e;
			throw Error("Inequality sign must be '<', '>' or ' ' (empty space)");
		}
		let l = (e, t, n) => {
			try {
				return n();
			} catch (n) {
				let r = n instanceof Error ? n.message : String(n);
				throw Error(`Line ${e}, column ${t} : ${r}`, { cause: n });
			}
		}, u = c(a, (e, t) => l(e * 2 + 1, t * 2 + 1, () => o(i[e * 2][t * 2]))), d = c(a, (e, t) => l(e * 2 + 2, t * 2 + 1, () => s(i[e * 2 + 1]?.[t * 2], "bottom")));
		return {
			size: a,
			givens: u,
			inequalities: {
				right: c(a, (e, t) => l(e * 2 + 1, t * 2 + 2, () => s(i[e * 2]?.[t * 2 + 1], "right"))),
				bottom: d
			}
		};
	}
	_toShare() {
		let e = [];
		for (let t = 0; t < this._size; t++) {
			let n = [], r = [];
			for (let e = 0; e < this._size; e++) {
				let i = this._cells[t][e], a = i.given, o = i.right === null ? " " : i.right, s = i.bottom === null ? " " : i.bottom === ">" ? "v" : "^";
				n.push(a === null ? "_" : a.toString()), r.push(s), e < this._size - 1 && (n.push(o), r.push(" "));
			}
			e.push(n.join("")), t < this._size - 1 && e.push(r.join(""));
		}
		return e.join("\n");
	}
	_solveGame(e, t) {
		return U(e, t);
	}
	_generatePuzzle(e) {
		return J(this._size, e);
	}
}, Z = R.fromValues([0, 1]);
function Q(e, t) {
	return new te(e, t).run();
}
var te = class extends H {
	#e;
	constructor(e, t) {
		super(e.size, e.givens, Object.assign({}, {
			bigHoles: !0,
			maxGuesses: Infinity,
			trackDeductions: !1
		}, t)), this._candidates = [], this.#e = {
			singles: 0,
			row0Count: Array(this._size).fill(0),
			row1Count: Array(this._size).fill(0),
			col0Count: Array(this._size).fill(0),
			col1Count: Array(this._size).fill(0)
		};
	}
	_fullMask() {
		return Z;
	}
	_initialize(e) {
		this._technique = "single", this.#u(e);
	}
	_levels() {
		return [{ steps: [{
			technique: "single",
			run: () => this.#t()
		}, {
			technique: "remaining",
			run: () => this.#i()
		}] }, {
			enabledBy: "bigHoles",
			steps: [{
				technique: "hole",
				run: () => this.#o()
			}]
		}];
	}
	_isResolved() {
		let e = this._size / 2;
		if (this.#e.row0Count.some((t) => t !== e) || this.#e.row1Count.some((t) => t !== e) || this.#e.col0Count.some((t) => t !== e) || this.#e.col1Count.some((t) => t !== e)) return !1;
		for (let e = 0; e < this._size; e++) for (let t = e + 1; t < this._size; t++) if (this.#c(e) === this.#c(t)) return !1;
		for (let e = 0; e < this._size; e++) for (let t = e + 1; t < this._size; t++) if (this.#l(e) === this.#l(t)) return !1;
		return !0;
	}
	_chooseGuessCell() {
		let e = {
			row: -1,
			col: -1
		}, t = -1;
		return r(this._candidates, (n, r, i) => {
			if (!R.isSingle(n)) {
				let n = this._candidates[r].filter((e) => R.isSingle(e)).length + this._candidates.filter((e) => R.isSingle(e[i])).length;
				n > t && (t = n, e = {
					row: r,
					col: i
				});
			}
		}), e.row === -1 ? null : e;
	}
	_restoreGrid(e, t, n, r) {
		this.#u(e), this.#d(t, n, R.bit(r));
	}
	_rating() {
		return this._guesses >= 1 ? Math.min(this._guesses, 5) : 0;
	}
	#t() {
		let e = !1;
		return r(this._candidates, (t, n, r) => {
			let i = [f(this._candidates, n, r, 1), f(this._candidates, n, r, 2)];
			for (let t of [
				"left",
				"right",
				"top",
				"bottom"
			]) {
				let a = this.#r(i, t);
				if (R.isSingle(a)) {
					let t = this.#d(n, r, a);
					e ||= t;
				}
			}
		}), e;
	}
	#n(e) {
		return e === "left" ? "right" : e === "right" ? "left" : e === "top" ? "bottom" : "top";
	}
	#r(e, t) {
		return e[0][t] !== null && R.isSingle(e[0][t]) && e[0][t] === e[1][t] || e[0][t] !== null && R.isSingle(e[0][t]) && e[0][t] === e[0][this.#n(t)] ? R.difference(Z, e[0][t]) : 0;
	}
	#i() {
		let e = !1;
		for (let t = 0; t < this._size; t++) {
			if (this.#e.row0Count[t] === this._size / 2) {
				let n = this.#a("row", t, 1);
				e ||= n;
			}
			if (this.#e.row1Count[t] === this._size / 2) {
				let n = this.#a("row", t, 0);
				e ||= n;
			}
			if (this.#e.col0Count[t] === this._size / 2) {
				let n = this.#a("col", t, 1);
				e ||= n;
			}
			if (this.#e.col1Count[t] === this._size / 2) {
				let n = this.#a("col", t, 0);
				e ||= n;
			}
		}
		return e;
	}
	#a(e, t, n) {
		let r = !1;
		return e === "row" ? (this._candidates[t].forEach((e, i) => {
			if (!R.isSingle(e)) {
				let e = this.#d(t, i, R.bit(n));
				r ||= e;
			}
		}), r) : (this._candidates.forEach((e, i) => {
			if (!R.isSingle(e[t])) {
				let e = this.#d(i, t, R.bit(n));
				r ||= e;
			}
		}), r);
	}
	#o() {
		let e = this.#s("row"), t = this.#s("col");
		return e || t;
	}
	#s(e) {
		let t = !1, n = [e === "row" ? this.#e.row0Count : this.#e.col0Count, e === "row" ? this.#e.row1Count : this.#e.col1Count];
		for (let r = 0; r < this._size; r++) for (let i of [0, 1]) if (this._size / 2 - n[i][r] == 1) {
			let n = e === "row" ? this.#c(r) : this.#l(r), a = 1 - i, o = R.bit(a), s = n.indexOf(`${a}___`);
			if (s >= 0) {
				let n = e === "row" ? this.#d(r, s + 3, o) : this.#d(s + 3, r, o);
				t ||= n;
			}
			if (s = n.indexOf(`___${a}`), s >= 0) {
				let n = e === "row" ? this.#d(r, s, o) : this.#d(s, r, o);
				t ||= n;
			}
			if (s = n.indexOf("____"), s >= 0) {
				let n = e === "row" ? this.#d(r, s, o) : this.#d(s, r, o);
				t ||= n;
			}
			if (s >= 0) {
				let n = e === "row" ? this.#d(r, s + 3, o) : this.#d(s + 3, r, o);
				t ||= n;
			}
		}
		return t;
	}
	#c(e) {
		return this._candidates[e].map((e) => R.isSingle(e) ? R.lowest(e) : "_").join("");
	}
	#l(e) {
		return this._candidates.map((t) => R.isSingle(t[e]) ? R.lowest(t[e]) : "_").join("");
	}
	#u(e) {
		this.#e.singles = 0, this.#e.row0Count = Array(this._size).fill(0), this.#e.row1Count = Array(this._size).fill(0), this.#e.col0Count = Array(this._size).fill(0), this.#e.col1Count = Array(this._size).fill(0), this._candidates = c(this._size, (t, n) => {
			let r = e[t][n];
			if (R.isSingle(r)) {
				this.#e.singles++;
				let e = R.lowest(r);
				e === 0 && (this.#e.row0Count[t]++, this.#e.col0Count[n]++), e === 1 && (this.#e.row1Count[t]++, this.#e.col1Count[n]++);
			}
			return r;
		});
	}
	#d(e, t, n) {
		let r = this._candidates[e][t], i = R.intersection(r, n);
		if (r === i) return !1;
		if (i === 0) throw new B({
			row: e,
			col: t
		});
		this.#e.singles++;
		let a = R.single(i);
		return a === 0 ? (this.#e.row0Count[e]++, this.#e.col0Count[t]++) : (this.#e.row1Count[e]++, this.#e.col1Count[t]++), this._candidates[e][t] = i, this.#f(e, t), this._config.trackDeductions && this._guesses === 0 && this._deductions.push({
			row: e,
			col: t,
			value: a,
			technique: this._technique
		}), !0;
	}
	#f(e, t) {
		let n = this._size / 2;
		if (this.#e.row0Count[e] > n || this.#e.col0Count[t] > n || this.#e.row1Count[e] > n || this.#e.col1Count[t] > n) throw new B({
			row: e,
			col: t
		});
		for (let n of [
			"right",
			"top",
			"left",
			"bottom"
		]) {
			let r = h(this._candidates, e, t, n);
			if (r.length >= 2 && r.every((n) => n === this._candidates[e][t])) throw new B({
				row: e,
				col: t
			});
		}
	}
}, $ = 300, ne = 2e3;
function re(e) {
	if (_(e, 4, 20), e % 2 == 1) throw Error("The size must be even.");
	let t = 0;
	for (; t < ne;) try {
		return ie(e);
	} catch (e) {
		if (e instanceof V) t++;
		else throw e;
	}
	throw Error("Unable to create a grid");
}
function ie(e) {
	let n = Array.from({ length: e }, () => Array(e).fill(-1)), r = [Array(e).fill(e / 2), Array(e).fill(e / 2)], i = [Array(e).fill(e / 2), Array(e).fill(e / 2)];
	function a(t, a, o) {
		if (r[o][t] === 0 || i[o][a] === 0) return !1;
		let s = (o + 1) % 2;
		if (r[s][t] > 2 * r[o][t] || i[s][a] > 2 * i[o][a]) return !1;
		let c = m(n, t - 1, a), l = m(n, t - 2, a);
		if (c === o && l === o) return !1;
		let u = m(n, t, a - 1), d = m(n, t, a - 2);
		if (u === o && d === o) return !1;
		if (a === e - 1 && t > 0) {
			let r = n[t].map((t, n) => n < e - 1 ? t : o).join("");
			for (let e = 0; e < t; e++) if (n[e].join("") === r) return !1;
		}
		if (t === e - 1 && a > 0) {
			let t = n.map((t, n) => n < e - 1 ? t[a] : o).join("");
			for (let e = 0; e < a; e++) if (n.map((t) => t[e]).join("") === t) return !1;
		}
		return !0;
	}
	let o = 0, s = (c) => {
		if (c === e * e) return !0;
		let l = Math.floor(c / e), u = c % e, d = [];
		a(l, u, 0) && d.push(0), a(l, u, 1) && d.push(1);
		let f = t(d);
		for (let e of f) {
			if (r[e][l]--, i[e][u]--, n[l][u] = e, s(c + 1)) return !0;
			if (o++, o > $) throw new V("");
			r[e][l]++, i[e][u]++;
		}
		return !1;
	};
	return s(0), n;
}
// src/games/takuzu/takuzu.generator.ts
var ae = {
	easy: {},
	medium: { bigHoles: !0 },
	hard: {
		bigHoles: !0,
		maxGuesses: 2
	},
	expert: {
		maxGuesses: 4,
		minDifficulty: 2
	}
};
function oe(e, t) {
	return new se().generate(e, t);
}
var se = class extends K {
	_buildState(e) {
		let t = re(e), n = {
			size: e,
			givens: t
		}, i = [];
		return r(t, (e, t, n) => {
			i.push({
				row: t,
				col: n,
				value: e,
				type: "value"
			});
		}), {
			clues: i,
			state: n
		};
	}
	_hide(e, t) {
		let { row: n, col: r } = t;
		e.givens[n][r] = null;
	}
	_restore(e, t) {
		let { row: n, col: r } = t;
		e.givens[n][r] = t.value;
	}
	_solve(e, t) {
		return Q(e, t);
	}
}, ce = class extends z {
	_minSize = 4;
	_maxSize = 20;
	validateUserValues() {
		r(this._cells, (e) => e.contradiction.value = !1), r(this._cells, (e, t, n) => {
			let r = this.getCellValue(e);
			if (r === null) return;
			let i = h(this._cells, t, n, "right");
			if (i.length >= 2) {
				let e = this.getCellValue(i[0]), a = this.getCellValue(i[1]);
				e !== null && a !== null && r === e && r === a && (this._cells[t][n].contradiction.value = !0, i[0].contradiction.value = !0, i[1].contradiction.value = !0);
			}
			let a = h(this._cells, t, n, "bottom");
			if (a.length >= 2) {
				let e = this.getCellValue(a[0]), i = this.getCellValue(a[1]);
				e !== null && i !== null && r === e && r === i && (this._cells[t][n].contradiction.value = !0, a[0].contradiction.value = !0, a[1].contradiction.value = !0);
			}
		});
		for (let e = 0; e < this._size; e++) {
			let t = this._cells[e].filter((e) => this.getCellValue(e) === 0);
			t.length > this._size / 2 && t.forEach((e) => e.contradiction.value = !0);
			let n = this._cells[e].filter((e) => this.getCellValue(e) === 1);
			n.length > this._size / 2 && n.forEach((e) => e.contradiction.value = !0);
			let r = this._cells.map((t) => t[e]).filter((e) => this.getCellValue(e) === 0);
			r.length > this._size / 2 && r.forEach((e) => e.contradiction.value = !0);
			let i = this._cells.map((t) => t[e]).filter((e) => this.getCellValue(e) === 1);
			i.length > this._size / 2 && i.forEach((e) => e.contradiction.value = !0);
		}
		let e = (e) => this._cells[e].map((e) => this.getCellValue(e)).join(""), t = (e) => this._cells.map((t) => this.getCellValue(t[e])).join("");
		for (let t = 0; t < this._size; t++) for (let n = t + 1; n < this._size; n++) {
			let r = e(t), i = e(n);
			r.length === this._size && r === i && (this._cells[t].forEach((e) => e.contradiction.value = !0), this._cells[n].forEach((e) => e.contradiction.value = !0));
		}
		for (let e = 0; e < this._size; e++) for (let n = e + 1; n < this._size; n++) {
			let r = t(e), i = t(n);
			r.length === this._size && r === i && this._cells.forEach((t) => {
				t[e].contradiction.value = !0, t[n].contradiction.value = !0;
			});
		}
		let n = [];
		return r(this._cells, (e) => {
			this.hasContradiction(e) && n.push(e);
		}), n;
	}
	_createCell(e, t) {
		return {
			row: e,
			col: t,
			given: null,
			userValue: null,
			userCandidates: 0,
			contradiction: { value: !1 }
		};
	}
	_validateSize(e) {
		let t = super._validateSize(e);
		if (e % 2 != 0) throw RangeError("Puzzle size must be even");
		return t;
	}
	_validatePuzzleValue(e) {
		return e === 0 || e === 1;
	}
	_validateExtraConfig(e) {
		let t = { bigHoles: !0 };
		if (e.bigHoles !== void 0) {
			if (typeof e.bigHoles == "boolean") t.bigHoles = e.bigHoles;
			else throw Error("config.bigHoles must be a boolean");
		}
		return t;
	}
	_parseText(e) {
		let t = e.split(/\r?\n/), n = t.length;
		if (n % 2 == 1) throw Error("There must be an even number of lines.");
		t.forEach((e, t) => {
			if (e.length > n) throw Error(`Line ${t + 1} must have at most ${n} characters.`);
		});
		let r = t.map((e) => e.padEnd(n).split(""));
		return {
			size: r.length,
			givens: s(r, (e, t, n) => {
				if (e === "0" || e === "o" || e === "O") return 0;
				if (e === "1" || e === "x" || e === "X") return 1;
				if (e === "_" || e === " ") return null;
				throw Error(`Line ${t + 1}, column ${n + 1} : A value is either 0 or 1 or 'x' or 'o' or 'O' or ' ' or '_'`);
			})
		};
	}
	_solveGame(e, t) {
		return Q(e, t);
	}
	_generatePuzzle(e) {
		return oe(this._size, e);
	}
};
export { q as FUTOSHIKI_PRESETS, X as Futoshiki, z as GameFacade, ae as TAKUZU_PRESETS, ce as Takuzu, e as randomItem, t as shuffleArray, n as shuffleWeighted, U as solveFutoshiki, Q as solveTakuzu };

//# sourceMappingURL=pigames.js.map