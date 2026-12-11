/* eslint-disable style/newline-per-chained-call -- Compact type contracts. */
import type { ErrorOf, Output } from 'stepweave'
import { createBuilder, success } from 'stepweave'
import { trim } from 'stepweave/steps'
import { looseObject, number, object, strictObject, string } from 'stepweave/validation'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T

const v = createBuilder({ object, strictObject, looseObject, string, number, trim })
const symbol = Symbol('declared')
const shape = { name: v.string().trim(), 2: v.number(), [symbol]: v.string() }
const strip = v.object(shape)
const strict = v.strictObject(shape, 'collect-all')
const loose = v.looseObject(shape)
interface Fields { name: string, 2: number, [symbol]: string }
type _Strip = Check<Eq<Output<typeof strip>, Fields>>
type _Strict = Check<Eq<Output<typeof strict>, Fields>>
type _Loose = Check<Eq<Output<typeof loose>, Fields & Record<PropertyKey, unknown>>>
type _LooseKnown = Check<Eq<Output<typeof loose>['name'], string>>
type _LooseUnknown = Check<Eq<Output<typeof loose>['age'], unknown>>
type _StrictCodes = Check<Eq<ErrorOf<typeof strict>[number]['cause']['code'], 'notObject' | 'missingKey' | 'unexpectedKeys' | 'notText' | 'notNumber'>>
type _LooseCodes = Check<Eq<ErrorOf<typeof loose>[number]['cause']['code'], 'notObject' | 'missingKey' | 'notText' | 'notNumber'>>
type _UnexpectedPayload = Check<Eq<Extract<ErrorOf<typeof strict>[number]['cause'], { code: 'unexpectedKeys' }>['payload'], { keys: readonly (string | symbol)[], expectedKeys: readonly (string | symbol)[] }>>
class Model {
	name = 'Ada'
	method() {
		return 1
	}
}
const _typed = v.input<Model>().looseObject({ name: v.string() })
type _NoInheritedPromise = Check<Eq<Output<typeof _typed>['method'], unknown>>
const nested = v.object({ child: strict, extras: loose })
type _Nested = Check<Eq<Output<typeof nested>, { child: Fields, extras: Fields & Record<PropertyKey, unknown> }>>
const input = { name: ' Ada ', 2: 1, [symbol]: 'ok', age: 25 }
const r = loose.execute(input)
if (!r.ok || r.value.name !== 'Ada' || r.value.age !== 25 || r.value[symbol] !== 'ok')
	throw new Error('loose object result mismatch')
if (strip.execute(input).ok === false || strict.execute(input).ok)
	throw new Error('object policies mismatch')
const direct = strictObject({ name: string() }).run(success({ name: 'Ada' }))
type _Direct = Check<Eq<Extract<typeof direct, { ok: true }>['value'], { name: string }>>
if (!direct.ok)
	throw new Error('strict object direct mismatch')
const miss = nested.execute({ child: input, extras: input })
if (miss.ok || miss.error[0].path[0] !== 'child' || miss.error[0].cause.code !== 'unexpectedKeys')
	throw new Error('strict object nested failure mismatch')
if (false) {
	// @ts-expect-error callback is not a validation child
	v.strictObject({ name: () => v.string() })
	// @ts-expect-error child must accept unknown
	v.looseObject({ name: v.input<string>().string() })
	// @ts-expect-error async child is not supported
	v.strictObject({ name: v.async().string() })
}
