/* eslint-disable style/newline-per-chained-call -- Negative type contracts stay on the asserted line. */
import type { Output } from '../../../index'
import type { JSONValue } from './parseJSON'
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, success } from '../../../index'
import { string } from '../../primitives/string/string'
import { object } from '../../structures/object/object'
import { parseJSON } from './parseJSON'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T

it('matches native JSON parsing, including number range and own __proto__', () => {
	for (const value of ['null', 'false', '1e400', '-0', '9007199254740993', '"x"', '[1,{}]', '{"a":1,"a":2,"__proto__":{"x":1}}']) {
		const result = parseJSON()
			.run(success(value))
		assert.deepEqual(result, success(JSON.parse(value)))
	}
	const r = parseJSON()
		.run(success('{'))
	assert(!r.ok)
	assert.equal(r.error[0].cause.code, 'invalidJSON')
	assert.equal(r.error[0].cause.payload.value, '{')
	assert(r.error[0].cause.payload.error instanceof SyntaxError)
})

it('infers JSONValue and composes validation with the correct nested failure path', () => {
	const v = createBuilder({ string, parseJSON, object })
	const p = v.string().parseJSON()
	type _Output = Check<Eq<Output<typeof p>, JSONValue>>
	const nested = v.object({ payload: p })
	const r = nested.execute({ payload: '{' })
	assert(!r.ok)
	assert.deepEqual(r.error[0].path, ['payload'])
	assert.equal(r.error[0].cause.code, 'invalidJSON')
	const decoded = p.object({ name: v.string() })
	type _Decoded = Check<Eq<Output<typeof decoded>, { name: string }>>
	assert.deepEqual(decoded.execute('{"name":"Ada"}'), success({ name: 'Ada' }))
	if (false) {
		// @ts-expect-error requires string
		v.input<number>().parseJSON()
		// @ts-expect-error no unchecked generic
		v.string().parseJSON<{ name: string }>()
	}
})
