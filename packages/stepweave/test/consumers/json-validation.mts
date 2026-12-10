/* eslint-disable style/newline-per-chained-call -- Keep negative type contracts on the asserted line. */
import type { ErrorOf, Output, Own } from 'stepweave'
import type { JSONValue } from 'stepweave/validation'
import { createBuilder } from 'stepweave'
import { json, object, parseJSON, string, stringifyJSON } from 'stepweave/validation'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
const v = createBuilder({ json, string, parseJSON, object, stringifyJSON })
const _validation = v.input<'1'>().json()
const parser = v.string().parseJSON()
const _stringify = v.input<1n>().stringifyJSON()
type _JSON = Check<Eq<Output<typeof _validation>, '1'>>
type _Parsed = Check<Eq<Output<typeof parser>, JSONValue>>
type _String = Check<Eq<Output<typeof _stringify>, string>>
type _Error = Check<Eq<ErrorOf<typeof _stringify>[number]['cause'], Own<{ unserializable: { value: 1n }, serializationFailed: { value: 1n, error: unknown } }>>>
const _decoded = parser.object({ name: v.string() })
type _Decoded = Check<Eq<Output<typeof _decoded>, { name: string }>>
const nested = v.object({ payload: parser })
const r = nested.execute({ payload: '{' })
if (r.ok || r.error[0].path[0] !== 'payload' || r.error[0].cause.code !== 'invalidJSON')
	throw new Error('JSON validation path mismatch')
const s = v.stringifyJSON().execute({ a: undefined, b: [Infinity] })
if (!s.ok || s.value !== '{"b":[null]}')
	throw new Error('native JSON serialization mismatch')
const native = JSON as typeof JSON & { rawJSON?: (text: string) => unknown }
if (native.rawJSON) {
	const raw = v.stringifyJSON().execute({ id: native.rawJSON('9007199254740993') })
	if (!raw.ok || raw.value !== '{"id":9007199254740993}')
		throw new Error('raw JSON precision mismatch')
}
if (false) {
	// @ts-expect-error parser requires string
	v.input<number>().parseJSON()
	// @ts-expect-error no unchecked result type
	v.string().parseJSON<{ name: string }>()
}
