/* eslint-disable ts/no-empty-object-type -- Empty-record assignability detects non-finite primitive key domains. */
import type { ArgumentsDependent, Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import type { Narrow } from '../shared'
import type { TemplateAtom, TemplateLiteralValue, TemplatePart, TemplateSlot } from '../template-parts'
import { factoryMode, getOperationIdentity, registerOperationFactory } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'
import { templatePart } from '../template-parts'

type Resolve<P> = P extends readonly TemplateAtom[] ? Resolve<P[number]> : P extends { kind: 'string' } ? string : P extends { kind: 'number' } ? number : P extends { kind: 'bigint' } ? bigint : P extends { kind: 'boolean' } ? boolean : Extract<P, TemplateLiteralValue>
type IsUnion<T, Whole = T> = T extends unknown ? [Whole] extends [T] ? false : true : never
// Widened atoms are concrete runtime literals, not unspecified lexical slots.
type DynamicAtom<T> = 0 extends 1 & T ? true
	: true extends IsUnion<T> ? true
		: T extends TemplateSlot ? true extends IsUnion<T['kind']> ? true : false
			: T extends string | number ? {} extends Record<T, never> ? true : false
				: T extends bigint ? {} extends Record<`${T}`, never> ? true : false
					: false
type DynamicAtoms<A extends readonly TemplateAtom[]> = number extends A['length'] ? true : true extends IsUnion<A> ? true : true extends { [K in keyof A]: DynamicAtom<A[K]> }[number] ? true : false
type DynamicPart<P> = true extends IsUnion<P> ? true : P extends readonly TemplateAtom[] ? DynamicAtoms<P> : DynamicAtom<P>
type DynamicParts<P extends readonly TemplatePart[]> = number extends P['length'] ? true : true extends IsUnion<P> ? true : true extends { [K in keyof P]: DynamicPart<P[K]> }[number] ? true : false

// Keep each combination in a box so intermediate unions cannot remove a
// literal covered by a pattern. A leading type-only NUL keeps all-string
// templates from collapsing until we remove it once at the final boundary.
interface Box<V extends string> { readonly value: V }
type Join<A extends TemplateLiteralValue, B extends Box<string>> = A extends unknown ? B extends Box<infer V> ? Box<`${V}${A}`> : never : never
type Marked<P extends readonly TemplatePart[], Acc extends Box<string> = Box<'\u0000'>> = P extends readonly [infer H extends TemplatePart, ...infer T extends TemplatePart[]] ? Marked<T, Join<Resolve<H>, Acc>> : Acc
type Strip<B extends Box<string>> = B extends Box<infer V> ? V extends `\u0000${infer U}` ? U : never : never
type Build<P extends readonly TemplatePart[]> = DynamicParts<P> extends true ? string : Strip<Marked<P>>

interface TemplateFailure<V> { notTemplateLiteral: { value: V, template: string } }
interface TemplateLiteralContract extends ValidationContract, Dependent, ArgumentsDependent {
	params: [parts: readonly TemplatePart[]]
	input: unknown
	output: Narrow<this['currentInput'], Build<Extract<this['args'][0], readonly TemplatePart[]>>>
	failures: TemplateFailure<this['currentInput']>
}

type OpenSlot = Exclude<TemplateSlot, { kind: 'boolean' }>
type Piece = string | OpenSlot
interface Member { texts: string[], kinds: OpenSlot['kind'][] }
const memberLimit = 10_000

function isSlot(atom: TemplateAtom): atom is TemplateSlot {
	return typeof atom === 'object' && atom !== null
}

function snapshotAtom(value: unknown): TemplateAtom {
	if (value === null || value === undefined || typeof value === 'string' || typeof value === 'boolean' || typeof value === 'bigint' || (typeof value === 'number' && Number.isFinite(value)))
		return value
	if (typeof value === 'object' && !Array.isArray(value) && Object.hasOwn(value, 'kind')) {
		const kind: unknown = (value as { kind: unknown }).kind
		if (kind === 'string' || kind === 'number' || kind === 'bigint' || kind === 'boolean')
			return templatePart[kind]
	}
	throw new TypeError('Expected finite interpolatable literal or template slot')
}

function snapshotParts(parts: unknown): readonly TemplatePart[] {
	if (!Array.isArray(parts))
		throw new TypeError('Expected a template parts array')
	const result: TemplatePart[] = []
	const length = parts.length
	for (let i = 0; i < length; i++) {
		if (!Object.hasOwn(parts, i))
			throw new TypeError('Expected dense template parts')
		const part: unknown = parts[i]
		if (Array.isArray(part)) {
			const size = part.length
			if (!size)
				throw new TypeError('Expected nonempty template alternatives')
			const alternatives: TemplateAtom[] = []
			for (let j = 0; j < size; j++) {
				if (!Object.hasOwn(part, j))
					throw new TypeError('Expected dense template alternatives')
				alternatives.push(snapshotAtom(part[j]))
			}
			result.push(Object.freeze(alternatives) as readonly [TemplateAtom, ...TemplateAtom[]])
		}
		else {
			result.push(snapshotAtom(part))
		}
	}
	return Object.freeze(result)
}

function choices(part: TemplatePart): Piece[] {
	const atoms = (Array.isArray(part) ? part : [part]) as readonly TemplateAtom[]
	const broad = new Set(atoms.filter(isSlot)
		.map(atom => atom.kind))
	const pieces = new Set<Piece>()
	for (const atom of atoms) {
		// TS reduces the primitive union before interpolation, including a
		// broad number absorbing 12 but not the string literal "12".
		if (isSlot(atom)) {
			if (atom.kind === 'boolean') {
				pieces.add('true')
				pieces.add('false')
			}
			else {
				pieces.add(atom)
			}
		}
		else if (!broad.has(typeof atom as TemplateSlot['kind'])) {
			pieces.add(String(atom))
		}
	}
	return [...pieces]
}

function expand(parts: readonly TemplatePart[]): Member[] {
	const alternatives = parts.map(choices)
	let count = 1
	for (const choices of alternatives) {
		if (choices.length > memberLimit / count)
			throw new TypeError('Template expansion exceeds 10000 members')
		count *= choices.length
	}
	const members: Member[] = []
	const indices = alternatives.map(() => 0)
	for (let n = 0; n < count; n++) {
		const texts = ['']
		const kinds: OpenSlot['kind'][] = []
		for (let i = 0; i < alternatives.length; i++) {
			const piece = alternatives[i]![indices[i]!]!
			if (typeof piece === 'string') {
				texts[texts.length - 1] += piece
			}
			else {
				kinds.push(piece.kind)
				texts.push('')
			}
		}
		// TS reduces a flat all-string template to string only when every
		// intervening literal is empty. It absorbs every other union member.
		if (kinds.length && kinds.every(kind => kind === 'string') && texts.every(text => text === ''))
			return [{ texts: ['', ''], kinds: ['string'] }]
		members.push({ texts, kinds })
		for (let i = indices.length - 1; i >= 0; i--) {
			indices[i] = indices[i]! + 1
			if (indices[i]! < alternatives[i]!.length)
				break
			indices[i] = 0
		}
	}
	return members
}

function matchesSlot(kind: OpenSlot['kind'], value: string): boolean {
	return kind === 'string' || (kind === 'number'
		? value !== '' && Number.isFinite(Number(value))
		: /^-?(?:0|[1-9]\d*|0x[\da-f]+|0b[01]+|0o[0-7]+)$/i.test(value))
}

function matches(member: Member, value: string): boolean {
	const { texts, kinds } = member
	const first = texts[0]!
	const last = texts.at(-1)!
	if (!kinds.length)
		return value === first
	if (!value.startsWith(first) || !value.endsWith(last) || value.length < first.length + last.length)
		return false
	const body = value.slice(first.length, value.length - last.length)
	let pos = 0
	for (let i = 0; i < kinds.length - 1; i++) {
		const delimiter = texts[i + 1]!
		// TS picks the leftmost delimiter, or exactly one UTF-16 code unit
		// for adjacent open slots. It does not retry a failed partition.
		const next = delimiter === '' ? pos + 1 : body.indexOf(delimiter, pos)
		if (next < 0 || next > body.length || !matchesSlot(kinds[i]!, body.slice(pos, next)))
			return false
		pos = next + delimiter.length
	}
	return matchesSlot(kinds.at(-1)!, body.slice(pos))
}

function renderAtom(atom: TemplateAtom): string {
	if (isSlot(atom))
		return atom.kind
	if (typeof atom === 'string')
		return JSON.stringify(atom)
	return typeof atom === 'bigint' ? `${atom}n` : String(atom)
}
function render(parts: readonly TemplatePart[]): string {
	const interpolation = (text: string) => `\${${text}}`
	return `\`${parts.map((part) => {
		if (Array.isArray(part)) {
			return interpolation(part.map(renderAtom)
				.join(' | '))
		}
		const atom = part as TemplateAtom
		if (isSlot(atom))
			return interpolation(atom.kind)
		return JSON.stringify(String(atom))
			.slice(1, -1)
			.replaceAll('`', '\\`')
			.replaceAll('\${', '\\\${')
	})
		.join('')}\``
}

const normalizedTemplate = /* @__PURE__ */ defineValidationStepFactory('templateLiteral', { mode: 'sync' })
	.description('Match a TypeScript template literal grammar.')
	.contract<TemplateLiteralContract>()
	.failureDocs({ notTemplateLiteral: { description: 'Value does not match the template literal grammar' } })
	.dependent()
	.implement(({ step }) => <const A extends TemplateLiteralContract['params']>(...args: A) => {
		const members = expand(args[0])
		const template = render(args[0])
		return step<A>(({ value, success, fail }) => typeof value === 'string' && members.some(member => matches(member, value))
			? success(value as Parameters<typeof success>[0])
			: fail('notTemplateLiteral', { value, template }))
	})
	.build()

function createTemplateFactory() {
	const identity = getOperationIdentity(normalizedTemplate)
	if (!identity)
		throw new TypeError('Unregistered normalized factory')
	const configure = (...args: TemplateLiteralContract['params']) => {
		if (args.length !== 1)
			throw new TypeError('Expected one template parts array')
		return normalizedTemplate(snapshotParts(args[0]))
	}
	return registerOperationFactory(Object.defineProperty(configure, factoryMode, { value: normalizedTemplate[factoryMode] }) as typeof normalizedTemplate, identity)
}
export const templateLiteral = /* @__PURE__ */ createTemplateFactory()
