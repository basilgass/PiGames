/**
 * Generates the parts of the Futoshiki documentation that come straight from the code:
 * `docs/games/futoshiki/_generated/*.md`. The hand-written page (`api.md`) includes them with
 * `<!--@include: ./_generated/<file>.md-->`, so no page is ever rewritten by this script and there is nothing to merge.
 *
 * Fragments (everything comes from the types and the JSDoc of `src/index.ts`, nothing is written by hand):
 *  - `members-Futoshiki-<section>.md`: the public members of the `Futoshiki` class, one file for each section of the
 *    class (a section is announced in `futoshiki.ts` or in the base class `game.facade.ts` by a banner comment
 *    `// ---- / // Title / // ----`; sections with the same title are merged);
 *  - `fields-<Name>.md`: the fields of an exported interface (type, default, description);
 *  - `type-<Name>.md`: the definition of an exported type alias;
 *  - `functions.md`, `functions-Takuzu.md` and `functions-Tectonic.md`: the exported functions of each game
 *    (`solveFutoshiki`, `rateDifficulty`, `solveTakuzu`, `solveTectonic`);
 *  - `presets.md`, `presets-Takuzu.md` and `presets-Tectonic.md`: the options of each preset of `FUTOSHIKI_PRESETS`,
 *    `TAKUZU_PRESETS` and `TECTONIC_PRESETS`.
 *
 * A member without a JSDoc description is not listed: the coverage is printed instead, so that the gaps show up in the
 * console and not as empty rows in the site.
 *
 * Run it with `npm run docs:sync`. `npm run docs:sync -- --check` writes nothing and fails when a fragment is
 * out of date (the documentation build runs it).
 */
import ts from 'typescript'
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const entry = path.join(root, 'src/index.ts')
const outDir = path.join(root, 'docs/games/futoshiki/_generated')
const checkOnly = process.argv.includes('--check')

const configFile = ts.readConfigFile(path.join(root, 'tsconfig.json'), ts.sys.readFile)
const parsed = ts.parseJsonConfigFileContent(configFile.config, ts.sys, root)
const program = ts.createProgram([entry], parsed.options)
const checker = program.getTypeChecker()
const indexFile = program.getSourceFile(entry)

const NO_TRUNCATION = ts.TypeFormatFlags.NoTruncation | ts.TypeFormatFlags.UseAliasDefinedOutsideCurrentScope

// ── helpers on the code ──────────────────────────────────────────────────────

const doc = symbol => ts.displayPartsToString(symbol.getDocumentationComment(checker)).trim()

function tagsOf(symbol) {
    const tags = symbol.getJsDocTags(checker)
    const text = name => tags.filter(t => t.name === name).map(t => ts.displayPartsToString(t.text ?? []).trim())
    return {
        throws: text('throws'),
        returns: text('returns')[0] ?? '',
        defaultValue: text('default')[0] ?? '',
        deprecated: tags.some(t => t.name === 'deprecated'),
    }
}

const typeText = (type, node) => checker.typeToString(type, node, NO_TRUNCATION)
const withoutUndefined = text => text.replace(/ \| undefined$/, '')
const resolve = symbol => (symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol)

function isPrivateMember(symbol) {
    if (symbol.name.startsWith('#') || symbol.name.startsWith('__#')) return true
    const d = symbol.declarations?.[0]
    if (!d) return true
    return Boolean(ts.getCombinedModifierFlags(d) & (ts.ModifierFlags.Private | ts.ModifierFlags.Protected))
}

const fromStandardLibrary = symbol => symbol.declarations?.some(d => program.isSourceFileDefaultLibrary(d.getSourceFile()))

// ── helpers on the Markdown ──────────────────────────────────────────────────

/** Braces are escaped too: VitePress reads a trailing `{x: 1}` of a table cell as attributes (markdown-it-attrs). */
const escapeText = part => part.replace(/</g, '&lt;').replace(/{/g, '&#123;').replace(/}/g, '&#125;')

const ITEM = '\u0001'
const PARAGRAPH = '\u0002'

/**
 * Escape what would be read as HTML outside the code spans (`<T>` in a description), and keep a table cell on one line:
 * a list item (`- text`) and a paragraph break are kept, as `<br>`.
 */
function cell(text) {
    return (text ?? '')
        .replace(/\r\n/g, '\n')
        .replace(/\{@link\s+([^}\s]+)(?:\s+[^}]*)?\}/g, '`$1`')
        .replace(/\n[ \t]*\n/g, PARAGRAPH)
        .replace(/\s*\n\s*-\s+/g, ITEM)
        .replace(/\s*\n\s*/g, ' ')
        .replace(/\|/g, '\\|')
        .split('`')
        .map((part, i) => (i % 2 === 0 ? escapeText(part) : part))
        .join('`')
        .replaceAll(PARAGRAPH, '<br><br>')
        .replaceAll(ITEM, '<br>• ')
        .trim()
}

const code = text => '`' + String(text).replace(/`/g, "'").replace(/\|/g, '\\|') + '`'

/** The fragment is shown as it is: no Vue interpolation of `{{ }}` in the descriptions. */
// The sources may have CRLF line endings (git on Windows): the fragments always have LF.
const wrap = lines => ['::: v-pre', '', ...lines, '', ':::', ''].join('\n').replace(/\r\n/g, '\n')

const slug = text => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

// ── the exports ──────────────────────────────────────────────────────────────

const moduleSymbol = checker.getSymbolAtLocation(indexFile)
const exported = new Map(checker.getExportsOfModule(moduleSymbol).map(symbol => [symbol.name, resolve(symbol)]))

const files = new Map()
const coverage = []
const gaps = []

// ── the class `Futoshiki`, one fragment for each section ─────────────────────

/** The banners `// ----`, `// Title`, `// ----` of a source file, with their position. */
function bannersOf(sourceFile) {
    const banners = []
    const regex = /^[ \t]*\/\/ -{10,}\r?\n[ \t]*\/\/ (.+?)\r?\n[ \t]*\/\/ -{10,}/gm
    let match
    while ((match = regex.exec(sourceFile.text)) !== null) banners.push({index: match.index, title: match[1].trim()})
    return banners
}

function memberOf(symbol, isStatic) {
    const d = symbol.declarations[0]
    const type = checker.getTypeOfSymbolAtLocation(symbol, d)
    const calls = type.getCallSignatures()
    const isAccessor = Boolean(symbol.flags & (ts.SymbolFlags.GetAccessor | ts.SymbolFlags.SetAccessor))

    const signatures = calls.length > 0 && !isAccessor
        ? calls.map(signature => `${isStatic ? 'static ' : ''}${symbol.name}${checker.signatureToString(signature, d, NO_TRUNCATION)}`)
        : [`${isStatic ? 'static ' : ''}${symbol.name}: ${typeText(type, d)}${symbol.flags & ts.SymbolFlags.SetAccessor ? '' : ' (read-only)'}`
            .replace(' (read-only)', isAccessor || ts.getCombinedModifierFlags(d) & ts.ModifierFlags.Readonly ? ' (read-only)' : '')]

    let description = doc(symbol)
    if (description === '' && calls.length > 0) {
        description = calls.map(signature => ts.displayPartsToString(signature.getDocumentationComment(checker)).trim()).find(Boolean) ?? ''
    }

    return {
        name: symbol.name,
        position: d.getStart(),
        sourceFile: d.getSourceFile(),
        signatures,
        description,
        ...tagsOf(symbol),
    }
}

function classFragments(name) {
    const symbol = exported.get(name)
    const declaration = symbol.declarations[0]
    const instanceType = checker.getDeclaredTypeOfSymbol(symbol)
    const staticType = checker.getTypeOfSymbolAtLocation(symbol, declaration)
    const keep = s => !isPrivateMember(s) && !fromStandardLibrary(s)

    const members = [
        ...checker.getPropertiesOfType(staticType).filter(s => s.name !== 'prototype' && keep(s)).map(s => memberOf(s, true)),
        ...checker.getPropertiesOfType(instanceType).filter(keep).map(s => memberOf(s, false)),
    ].sort((a, b) => {
        // The members inherited from a base class (GameFacade) come first, then the ones of the class itself.
        const rank = member => member.sourceFile === declaration.getSourceFile() ? 1 : 0
        return rank(a) - rank(b) || a.position - b.position
    })

    // A member belongs to the section announced by the banner above it, in the file where it is written:
    // the sections of the base class and the ones of the class are merged by title.
    const bannersByFile = new Map()
    const sectionOf = member => {
        if (!bannersByFile.has(member.sourceFile)) bannersByFile.set(member.sourceFile, bannersOf(member.sourceFile))
        const before = bannersByFile.get(member.sourceFile).filter(b => b.index < member.position)
        return before.length > 0 ? before[before.length - 1].title : 'Other'
    }

    const sections = new Map()
    for (const member of members) {
        const title = sectionOf(member)
        if (!sections.has(title)) sections.set(title, [])
        sections.get(title).push(member)
    }

    const missing = members.filter(m => m.description === '')
    coverage.push({name, total: members.length, missing: missing.length})
    missing.forEach(m => gaps.push(`${name}.${m.name}`))

    const constructors = staticType.getConstructSignatures()
        .map(signature => `new ${name}${checker.signatureToString(signature, declaration, NO_TRUNCATION)}`.replace(/: [A-Za-z0-9_<>, |\[\]]+$/, ''))

    const titles = []
    for (const [title, list] of sections) {
        const rows = list.filter(m => m.description !== '')
        if (rows.length === 0) continue

        const lines = ['| Member | Description |', '| --- | --- |']
        for (const m of rows) {
            const throwsText = m.throws.length ? ` Throws: ${m.throws.map(cell).join('; ')}` : ''
            const flag = m.deprecated ? ' *(deprecated)*' : ''
            lines.push(`| ${m.signatures.map(code).join('<br>')} | ${cell(m.description)}${throwsText}${flag} |`)
        }
        files.set(`members-${name}-${slug(title)}.md`, wrap(lines))
        titles.push(title)
    }

    if (constructors.length > 0) files.set(`constructors-${name}.md`, wrap(constructors.map(s => `- ${code(s)}`)))
    return titles
}

const sectionTitles = classFragments('Futoshiki')
classFragments('Takuzu')
classFragments('Tectonic')

// ── interfaces and type aliases ──────────────────────────────────────────────

function fieldRows(type, node) {
    const rows = []
    for (const property of checker.getPropertiesOfType(type)) {
        const d = property.declarations?.[0]
        if (!d) continue
        const propertyType = checker.getTypeOfSymbolAtLocation(property, d)
        const calls = propertyType.getCallSignatures()
        rows.push({
            name: property.name,
            optional: Boolean(property.flags & ts.SymbolFlags.Optional),
            type: calls.length > 0
                ? calls.map(s => checker.signatureToString(s, d, NO_TRUNCATION)).join(' | ')
                : withoutUndefined(typeText(propertyType, d)),
            description: doc(property),
            ...tagsOf(property),
        })
    }
    return rows
}

function interfaceFragment(name) {
    const symbol = exported.get(name)
    const rows = fieldRows(checker.getDeclaredTypeOfSymbol(symbol), symbol.declarations[0])
    const documented = rows.filter(r => r.description !== '')
    coverage.push({name, total: rows.length, missing: rows.length - documented.length})
    rows.filter(r => r.description === '').forEach(r => gaps.push(`${name}.${r.name}`))
    if (documented.length === 0) return

    const hasDefault = documented.some(r => r.defaultValue !== '')
    const header = hasDefault ? ['| Field | Type | Default | Description |', '| --- | --- | --- | --- |'] : ['| Field | Type | Description |', '| --- | --- | --- |']
    const lines = [...header]
    for (const r of documented) {
        const field = code(r.name + (r.optional ? '?' : ''))
        const throwsText = r.throws.length ? ` Throws: ${r.throws.map(cell).join('; ')}` : ''
        const text = cell(r.description) + throwsText
        lines.push(hasDefault
            ? `| ${field} | ${code(r.type)} | ${r.defaultValue ? code(r.defaultValue) : ''} | ${text} |`
            : `| ${field} | ${code(r.type)} | ${text} |`)
    }
    files.set(`fields-${name}.md`, wrap(lines))
}

function typeAliasFragment(name) {
    const symbol = exported.get(name)
    const declaration = symbol.declarations[0]
    const text = declaration.getText().replace(/^export\s+/, '')
    const lines = []
    if (doc(symbol)) lines.push(doc(symbol).replace(/\{@link\s+([^}\s]+)(?:\s+[^}]*)?\}/g, '`$1`'), '')
    lines.push('```ts', text, '```')
    files.set(`type-${name}.md`, wrap(lines))
}

for (const [name, symbol] of exported) {
    const d = symbol.declarations?.[0]
    if (!d) continue
    if (ts.isInterfaceDeclaration(d)) interfaceFragment(name)
    else if (ts.isTypeAliasDeclaration(d)) typeAliasFragment(name)
}

// ── the games: functions and presets ─────────────────────────────────────────

/** What each game documents besides its class: the folder of its sources, its presets and the names of its fragments. */
const GAMES = [
    {name: 'Futoshiki', folder: '/futoshiki/', presets: 'FUTOSHIKI_PRESETS', functionsFile: 'functions.md', presetsFile: 'presets.md'},
    {name: 'Takuzu', folder: '/takuzu/', presets: 'TAKUZU_PRESETS', functionsFile: 'functions-Takuzu.md', presetsFile: 'presets-Takuzu.md'},
    {name: 'Tectonic', folder: '/tectonic/', presets: 'TECTONIC_PRESETS', functionsFile: 'functions-Tectonic.md', presetsFile: 'presets-Tectonic.md'},
]

for (const game of GAMES) {
    const rows = []
    for (const [name, symbol] of exported) {
        const d = symbol.declarations?.[0]
        if (!d || !ts.isFunctionDeclaration(d) || !d.getSourceFile().fileName.includes(game.folder)) continue
        const signature = checker.getSignaturesOfType(checker.getTypeOfSymbolAtLocation(symbol, d), ts.SignatureKind.Call)[0]
        const text = ts.displayPartsToString(symbol.getDocumentationComment(checker)).trim()
        const {throws} = tagsOf(symbol)
        coverage.push({name, total: 1, missing: text === '' ? 1 : 0})
        if (text === '') {
            gaps.push(name)
            continue
        }
        const throwsText = throws.length ? ` Throws: ${throws.map(cell).join('; ')}` : ''
        rows.push(`| ${code(name + checker.signatureToString(signature, d, NO_TRUNCATION))} | ${cell(text)}${throwsText} |`)
    }
    files.set(game.functionsFile, wrap(['| Function | Description |', '| --- | --- |', ...rows]))

    const presets = exported.get(game.presets).declarations[0].initializer
    const presetRows = presets.properties
        .filter(ts.isPropertyAssignment)
        .map(p => `| ${code(p.name.getText())} | ${code(p.initializer.getText())} |`)
    files.set(game.presetsFile, wrap(['| Preset | Options |', '| --- | --- |', ...presetRows]))
}

// ── write ────────────────────────────────────────────────────────────────────

const sorted = [...files].sort(([a], [b]) => a.localeCompare(b))
const outdated = []
for (const [file, content] of sorted) {
    const target = path.join(outDir, file)
    // The line endings do not count: git may check the files out with CRLF (core.autocrlf on Windows).
    if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8').replace(/\r\n/g, '\n') !== content) outdated.push(file)
}
const existing = fs.existsSync(outDir) ? fs.readdirSync(outDir) : []
const stale = existing.filter(file => !files.has(file))

if (checkOnly) {
    if (outdated.length > 0 || stale.length > 0) {
        console.error(`docs:sync --check: out of date. Run "npm run docs:sync".`)
        outdated.forEach(f => console.error(`  changed: ${f}`))
        stale.forEach(f => console.error(`  removed: ${f}`))
        process.exit(1)
    }
    console.log(`docs:sync --check: ${files.size} fragments are up to date.`)
} else {
    fs.rmSync(outDir, {recursive: true, force: true})
    fs.mkdirSync(outDir, {recursive: true})
    for (const [file, content] of sorted) fs.writeFileSync(path.join(outDir, file), content)
    console.log(`docs:sync: ${files.size} fragments written to docs/games/futoshiki/_generated`)
}

const total = coverage.reduce((n, c) => n + c.total, 0)
const missing = coverage.reduce((n, c) => n + c.missing, 0)
console.log(`Sections of Futoshiki: ${sectionTitles.join(', ')}`)
console.log(`JSDoc coverage: ${total - missing}/${total} public members described (${Math.round(100 * (total - missing) / total)} %)`)
if (gaps.length > 0) console.log(`Without a description: ${gaps.join(', ')}`)
