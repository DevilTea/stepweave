/* eslint-disable unused-imports/no-unused-vars -- Standalone compile-time assertions. */
import type { ErrorOf, Output } from 'stepweave'
import { createBuilder } from 'stepweave'
import { array, literal, map, number, object, set, string, unknown } from 'stepweave/validation'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
type Out<P extends { execute: (...a: any[]) => any }> = Extract<ReturnType<P['execute']>, { ok: true }>['value']
const v = createBuilder({ array, literal, map, number, object, set, string, unknown })
const p = v.map({ key: v.set(v.literal('x')), value: v.array(v.number()) })
type Nested = Check<Eq<Out<typeof p>, Map<Set<'x'>, number[]>>>
const direct = set(literal('x'))
type Direct = Check<Eq<Output<typeof direct>, Set<'x'>>>
type Dup = Check<Eq<Extract<ErrorOf<typeof direct>[number]['cause'], { code: 'duplicateTransformedItem' }>['payload']['transformedItem'], 'x'>>
const directMap = map({ key: literal(1), value: string() })
type DirectMap = Check<Eq<Output<typeof directMap>, Map<1, string>>>
type DupMap = Check<Eq<Extract<ErrorOf<typeof directMap>[number]['cause'], { code: 'duplicateTransformedKey' }>['payload']['transformedKey'], 1>>
const r = p.execute(new Map([[new Set(['x']), [1, 2]]]))
if (!r.ok || r.value.size !== 1)
	throw new Error('nested Map mismatch')
const entry = [...r.value][0]
if (entry?.[0].size !== 1 || !entry[0].has('x') || JSON.stringify(entry[1]) !== '[1,2]')
	throw new Error('nested Set/array mismatch')
const invalid = p.execute(new Map([[new Set(['y']), ['bad']]]))
if (invalid.ok || JSON.stringify(invalid.error) !== JSON.stringify([{ path: [0, 'key', 0], cause: { code: 'notLiteral', payload: { value: 'y', expected: 'x' } } }]))
	throw new Error('nested error mismatch')
if (false) {
	// @ts-expect-error async child not accepted
	set(v.async()
		.string())
	// @ts-expect-error child must accept unknown
	map({ key: v.input<number>()
		.number(), value: unknown() })
}

const dedupe = set(v.string()
	.transform(s => s.toLowerCase()), { onDuplicate: 'dedupe' })
type Dedupe = Check<Eq<ErrorOf<typeof dedupe>[number]['cause']['code'], 'notSet' | 'notText'>>
const fluentDedupe = v.set(v.literal('x'), { onDuplicate: 'dedupe' })
type FluentDedupe = Check<Eq<Extract<ReturnType<typeof fluentDedupe.execute>, { ok: false }>['error'][number]['cause']['code'], 'notSet' | 'notLiteral'>>
const nestedDedupe = v.set(v.set(v.string()), { onDuplicate: 'dedupe' })
type NestedDedupe = Check<Eq<Extract<ReturnType<typeof nestedDedupe.execute>, { ok: false }>['error'][number]['cause']['code'], 'notSet' | 'notText' | 'duplicateTransformedItem'>>
const optional: { onDuplicate?: 'dedupe' } = {}
const optionalDedupe = set(v.string(), optional)
type OptionalDedupe = Check<Eq<ErrorOf<typeof optionalDedupe>[number]['cause']['code'], 'notSet' | 'notText' | 'duplicateTransformedItem'>>
const deduped = dedupe.run({ ok: true, value: new Set(['A', 'a', 'B']) })
if (!deduped.ok || JSON.stringify([...deduped.value]) !== '["a","b"]')
	throw new Error('Set dedupe mismatch')
