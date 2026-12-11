/* eslint-disable no-template-curly-in-string, no-console -- Compiler syntax and experiment output. */
import assert from 'node:assert/strict'
import ts from 'typescript'

const slots = Object.fromEntries(['string', 'number', 'bigint', 'boolean'].map(kind => [kind, Object.freeze({ kind })]))
const { string, number, bigint, boolean } = slots
const isSlot = value => value !== null && typeof value === 'object'
const isOpen = value => isSlot(value) && value.kind !== 'boolean'
function slotMatches(kind, value) {
	return kind === 'string' || (kind === 'number'
		? value !== '' && Number.isFinite(Number(value))
		: /^-?(?:0|[1-9]\d*|0x[\da-f]+|0b[01]+|0o[0-7]+)$/i.test(value))
}

// A member is an alternating sequence of literal text and open slots,
// with adjacent literal text merged. Empty literal text is omitted.
function normalize(pieces) {
	const out = []
	for (const piece of pieces) {
		if (piece === '')
			continue
		if (typeof piece === 'string' && typeof out.at(-1) === 'string')
			out[out.length - 1] += piece
		else
			out.push(piece)
	}
	return out.length > 0 && out.every(piece => piece === string) ? [string] : out
}
function matches(member, value) {
	const texts = ['']
	const kinds = []
	for (const piece of member) {
		if (typeof piece === 'string') {
			texts[texts.length - 1] += piece
		}
		else {
			kinds.push(piece.kind)
			texts.push('')
		}
	}
	if (kinds.length === 0)
		return value === texts[0]
	const first = texts[0]
	const last = texts.at(-1)
	if (!value.startsWith(first) || !value.endsWith(last) || value.length < first.length + last.length)
		return false
	const body = value.slice(first.length, value.length - last.length)
	let pos = 0
	for (let i = 0; i < kinds.length - 1; i++) {
		const delim = texts[i + 1]
		const next = delim === '' ? pos + 1 : body.indexOf(delim, pos)
		if (next < 0 || next > body.length || !slotMatches(kinds[i], body.slice(pos, next)))
			return false
		pos = next + delim.length
	}
	return slotMatches(kinds.at(-1), body.slice(pos))
}
function unionMembers(members) {
	if (members.some(member => member.length === 1 && member[0] === string))
		return [[string]]
	const unique = [...new Map(members.map(member => [JSON.stringify(member), member]))
		.values()]
	const patterns = unique.filter(member => member.some(isSlot))
	// TS's literal union reduction discards string literals already matched
	// by another pattern BEFORE the next outer template interpolation.
	return unique.filter(member => member.some(isSlot) || !patterns.some(pattern => matches(pattern, member.join(''))))
}
function resolvePart(part) {
	const values = Array.isArray(part) ? part : [part]
	// Resolve the primitive union before interpolation: number absorbs
	// numeric literals but not string literals that look numeric.
	const broad = new Set(values.filter(isSlot)
		.map(value => value.kind))
	return values
		.filter(value => isSlot(value) || !broad.has(typeof value))
		.flatMap(value => value === boolean ? ['true', 'false'] : isOpen(value) ? [value] : [String(value)])
}
function expandRecursive(parts) {
	let suffix = [[]]
	for (let i = parts.length - 1; i >= 0; i--) {
		const head = resolvePart(parts[i])
		suffix = unionMembers(head.flatMap(piece => suffix.map(member => normalize([piece, ...member]))))
	}
	return suffix
}
// Unlike the recursive type, a direct template expands every combination
// before the sole normalization boundary.
function expandFlat(parts) {
	let members = [[]]
	for (const part of parts) {
		const head = resolvePart(part)
		members = members.flatMap(member => head.map(piece => [...member, piece]))
	}
	return unionMembers(members.map(normalize))
}
function typeOf(value) {
	if (isSlot(value))
		return value.kind
	if (typeof value === 'bigint')
		return `${value}n`
	return value === undefined ? 'undefined' : JSON.stringify(value)
}
function typePart(part) {
	return Array.isArray(part)
		? part.map(typeOf)
				.join(' | ')
		: typeOf(part)
}
function typeRecursive(parts) {
	return parts.reduceRight((suffix, part) => `\`` + `\${${typePart(part)}}` + `\${${suffix}}` + `\``, '\'\'')
}
function typeFlat(parts) {
	return `\`${parts.map(part => `\${${typePart(part)}}`)
		.join('')}\``
}
function typeMarked(parts) {
	return `Flat<[${parts.map(typePart)
		.join(',')}]>`
}
const helper = [
	'type Primitive = string | number | bigint | boolean | null | undefined',
	'type Box<V extends string> = { readonly value: V }',
	'type Join<A extends Primitive, B extends Box<string>> = A extends unknown ? B extends Box<infer V> ? Box<`${V}${A}`> : never : never',
	'type Marked<P extends readonly Primitive[], Acc extends Box<string> = Box<"\u0000">> = P extends readonly [infer H extends Primitive, ...infer T extends Primitive[]] ? Marked<T, Join<H, Acc>> : Acc',
	'type Strip<B extends Box<string>> = B extends Box<infer V> ? V extends `\u0000${infer U}` ? U : never : never',
	'type Flat<P extends readonly Primitive[]> = Strip<Marked<P>>',
]
const alphabet = [string, number, bigint, boolean, '', 'x', '1', [string, 1], [number, '12'], ['a', '1'], [number, 12], [bigint, -1n]]
const inputs = ['\u0000', '\u00001\u0000', '', 'x', '1', '12', '123', '-1', '-12', '0', '01', '1x', 'x1', 'xx1', 'a1', '12x', '1xx', '111', '112', 'true', 'false', 'true1', '1false', '1true', '1true2', '  ', '\n', '💡1', '0x10', '1e3', '-0x10', '+1', '1.0']
const grammars = [[]]
for (const a of alphabet) {
	grammars.push([a])
	for (const b of alphabet) {
		grammars.push([a, b])
		for (const c of alphabet)
			grammars.push([a, b, c])
	}
}
grammars.push(['\u0000', number, '\u0000'], [number, string, string, string], [string, string, string, number], [string, [number, '12'], string, string], [number, ['a', ''], string, string])
const versions = [
	{ name: 'recursive', expand: expandRecursive, type: typeRecursive },
	{ name: 'flat', expand: expandFlat, type: typeFlat },
	{ name: 'marked', expand: expandFlat, type: typeMarked },
]
const definitions = grammars.flatMap(parts => versions.map(version => ({ parts, version })))
const cases = definitions.flatMap(({ parts, version }, i) => {
	const members = version.expand(parts)
	return inputs.map(value => ({ i, value, actual: members.some(member => matches(member, value)) }))
})
const source = [
	...helper,
	...definitions.map(({ parts, version }, i) => `type G${i} = ${version.type(parts)}`),
	...cases.map(({ i, value }, j) => `type T${j} = ${JSON.stringify(value)} extends G${i} ? true : false`),
].join('\n')
const fileName = 'template-expansion-probe.ts'
const options = { noLib: true, strict: true }
const host = ts.createCompilerHost(options)
const file = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true)
host.getSourceFile = path => path === fileName ? file : undefined
const program = ts.createProgram([fileName], options, host)
assert.deepEqual(program.getSyntacticDiagnostics(file), [])
assert.deepEqual(program.getSemanticDiagnostics(file), [])
const checker = program.getTypeChecker()
const mismatches = cases.flatMap((entry, j) => {
	const expected = checker.typeToString(checker.getTypeAtLocation(file.statements[helper.length + definitions.length + j])) === 'true'
	return entry.actual !== expected ? [{ ...entry, grammar: definitions[entry.i].version.type(definitions[entry.i].parts), expected }] : []
})
console.log(`TypeScript ${ts.version}: ${grammars.length} grammars × ${versions.length} variants, ${cases.length} membership checks, ${mismatches.length} mismatches`)
assert.deepEqual(mismatches.slice(0, 15), [])
