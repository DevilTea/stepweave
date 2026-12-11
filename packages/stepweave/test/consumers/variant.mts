import type { ErrorOf, Output } from 'stepweave'
import { createBuilder, success } from 'stepweave'
import { literal, number, object, string, variant } from 'stepweave/validation'

const v = createBuilder({ variant, string, number, object, literal })
const a = v.object({ kind: v.literal('a'), name: v.string() })
const b = v.object({ kind: v.literal('b'), count: v.number() })
const root = v.variant('kind', ['a', a], ['b', b])
const contextual = v.input<{ kind: 'a' }>()
	.variant('kind', ['a', a], ['b', b])
const omitted = v.input<object>()
	.variant('kind', ['a', a], ['b', b])
const mixed = v.input<{ kind: 'a' } | { other: number }>()
	.variant('kind', ['a', a], ['b', b])
const impossible = v.input<{ kind: 'c' }>()
	.variant('kind', ['a', a], ['b', b])
type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
type _Root = Check<Eq<Output<typeof root>, { kind: 'a', name: string } | { kind: 'b', count: number }>>
type _Context = Check<Eq<Output<typeof contextual>, { kind: 'a', name: string }>>
type _Omitted = Check<Eq<Output<typeof omitted>, Output<typeof root>>>
type _Mixed = Check<Eq<Output<typeof mixed>, Output<typeof root>>>
type _Impossible = Check<Eq<Output<typeof impossible>, never>>
type _Expected = Check<Eq<Extract<ErrorOf<typeof root>[number]['cause'], { code: 'invalidDiscriminator' }>['payload']['expected'], readonly ('a' | 'b')[]>>
const effects: string[] = []
function branch(label: string) {
	return createBuilder()
		.transform(() => {
			effects.push(label)
			return label
		})
}
const tags = v.variant('tag', [1, branch('number')], ['1', branch('string')], [false, branch('boolean')], [undefined, branch('undefined')], [-0, branch('negative')], [0, branch('positive')], [NaN, branch('nan')])
for (const [tag, label] of [[1, 'number'], ['1', 'string'], [false, 'boolean'], [undefined, 'undefined'], [-0, 'negative'], [0, 'positive'], [NaN, 'nan']] as const) {
	const result = tags.execute({ tag })
	if (!result.ok || result.value !== label)
		throw new Error('tag dispatch mismatch')
}
if (effects.join(',') !== 'number,string,boolean,undefined,negative,positive,nan')
	throw new Error('branch selection mismatch')
if (tags.execute({}).ok || tags.execute(Object.create({ tag: 1 })).ok || root.execute({ kind: 'a', name: 1 }).ok)
	throw new Error('invalid branch accepted')
if (false) {
	// @ts-expect-error nonempty
	v.variant('kind')
	// @ts-expect-error primitive discriminator tag
	v.variant('kind', [{}, a])
}
const valueResult = v.variant('kind', ['a', createBuilder()
	.transform(() => 42 as const)])
type _ArbitraryBranch = Check<Eq<Output<typeof valueResult>, 42>>
const arbitrary = valueResult.execute({ kind: 'a' })
if (!arbitrary.ok || arbitrary.value !== 42)
	throw new Error('arbitrary output mismatch')
const miss = tags.execute({})
if (miss.ok || miss.error[0].path[0] !== 'tag' || miss.error[0].cause.code !== 'missingKey')
	throw new Error('missing discriminator mismatch')
const symbol = Symbol('tag')
const sym = v.variant(symbol, [symbol, branch('symbol')])
const symResult = sym.execute({ [symbol]: symbol })
if (!symResult.ok || symResult.value !== 'symbol')
	throw new Error('symbol dispatch mismatch')
let getterReads = 0
const getter = { get tag() {
	getterReads++
	return 1
} }
const getterResult = tags.execute(getter)
if (!getterResult.ok || getterResult.value !== 'number' || getterReads !== 1)
	throw new Error('getter dispatch mismatch')

const direct = variant('kind', ['a', a], ['b', b])
type _Direct = Check<Eq<Output<typeof direct>, Output<typeof root>>>
const scoped = createBuilder({ literal })
	.register({ select: variant })
const aliased = scoped.select('kind', ['a', a], ['b', b])
type _Alias = Check<Eq<Output<typeof aliased>, Output<typeof root>>>
type _ChildCause = Check<Eq<ErrorOf<typeof root>[number]['cause']['code'], 'notObject' | 'missingKey' | 'invalidDiscriminator' | 'notLiteral' | 'notText' | 'notNumber'>>
if (false) {
	// @ts-expect-error async child
	v.variant('kind', ['a', createBuilder()
		.async()
		.input()])
	// @ts-expect-error narrower child input
	v.variant('kind', ['a', createBuilder()
		.input<string>()])
	// @ts-expect-error malformed pair
	v.variant('kind', ['a', a, b])
}

const contextResult = contextual.execute({ kind: 'a', name: 'ok' } as { kind: 'a' })
if (!contextResult.ok || contextResult.value.name !== 'ok' || omitted.execute({}).ok || mixed.execute({ other: 1 }).ok || impossible.execute({ kind: 'c' }).ok)
	throw new Error('context mismatch')
const directResult = direct.run(success({ kind: 'a', name: 'ok' }))
const aliasResult = aliased.execute({ kind: 'b', count: 1 })
if (!directResult.ok || directResult.value.kind !== 'a' || !aliasResult.ok || aliasResult.value.kind !== 'b')
	throw new Error('direct or alias mismatch')
