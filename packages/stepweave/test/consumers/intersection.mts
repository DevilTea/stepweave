import type { ErrorOf, Output } from 'stepweave'
import { createBuilder, success } from 'stepweave'
import { intersection, literal, number, object, string, union } from 'stepweave/validation'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
const v = createBuilder({ intersection, literal, number, object, string, union })
const a = v.object({ kind: v.literal('a'), name: v.string() })
const b = v.object({ kind: v.literal('b'), value: v.number() })
const c = v.object({ enabled: v.literal(true) })
const either = v.union([a, b])
type A = Output<typeof a>
type B = Output<typeof b>
type C = Output<typeof c>
const root = v.intersection([either, c], 'collect-all')
type _UnionBranch = Check<Eq<Output<typeof root>, (A | B) & C>>
const direct = intersection([either, c])
type _Direct = Check<Eq<Output<typeof direct>, Output<typeof root>>>
const alias = createBuilder()
	.register({ and: intersection })
	.and([either, c])
type _Alias = Check<Eq<Output<typeof alias>, Output<typeof root>>>
const dynamicBranch = Math.random() > 0.5 ? a : b
const _dynamic = v.intersection([dynamicBranch, c])
type _DynamicBranch = Check<Eq<Output<typeof _dynamic>, (A | B) & C>>
const tail: (typeof a | typeof b)[] = []
const _prefix = v.intersection([c, ...tail])
type _DynamicTail = Check<Eq<Output<typeof _prefix>, C>>
const _single = v.intersection([a])
type _Single = Check<Eq<Output<typeof _single>, A>>
const _impossible = v.intersection([a, b])
type _Incompatible = Check<Eq<Output<typeof _impossible>, never>>
const tuples = Math.random() > 0.5 ? [a, c] as const : [b, c] as const
const _tupleUnion = v.intersection(tuples)
type _TupleUnion = Check<Eq<Output<typeof _tupleUnion>, (A & C) | (B & C)>>
const _primitive = v.intersection([v.number(), v.string()])
type _Primitive = Check<Eq<Output<typeof _primitive>, never>>
type _Causes = Check<Eq<ErrorOf<typeof root>[number]['cause']['code'], 'conflictingOutputs' | 'notObject' | 'missingKey' | 'notLiteral' | 'notText' | 'notNumber'>>
type _Reason = Check<Eq<Extract<ErrorOf<typeof root>[number]['cause'], { code: 'conflictingOutputs' }>['payload']['reason'], 'differentValues' | 'differentReferences' | 'incompatiblePrototype' | 'incompatibleGraph'>>

if (false) {
	// @ts-expect-error nonempty tuple
	v.intersection([])
	// @ts-expect-error valid policy
	v.intersection([a], 'other')
	// @ts-expect-error children must be synchronous
	v.intersection([createBuilder()
		.async()
		.input()])
	// @ts-expect-error children must accept unknown input
	v.intersection([createBuilder()
		.input<string>()])
	// @ts-expect-error direct factory also requires nonempty tuple
	intersection([])
}

for (const result of [
	root.execute({ kind: 'a', name: 'ok', enabled: true }),
	direct.run(success({ kind: 'a', name: 'ok', enabled: true })),
	alias.execute({ kind: 'a', name: 'ok', enabled: true }),
]) {
	if (!result.ok || result.value.kind !== 'a' || result.value.name !== 'ok' || result.value.enabled !== true)
		throw new Error('intersection success mismatch')
}
const invalid = root.execute({ kind: 'a', name: false, enabled: false })
if (invalid.ok || invalid.error[0].provenance?.[0]?.kind !== 'intersection')
	throw new Error('intersection provenance mismatch')
