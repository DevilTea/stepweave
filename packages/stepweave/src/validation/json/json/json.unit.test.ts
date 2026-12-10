/* eslint-disable style/newline-per-chained-call -- Negative type contracts stay on the asserted line. */
import type { ErrorOf, Output, Own } from '../../../index'
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, success } from '../../../index'
import { json } from './json'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T

it('accepts native JSON syntax and preserves the source text', () => {
	for (const value of ['null', 'true', '1e400', '-0', '"hello"', ' [] ', '\n {"a":1,"a":2}\t']) {
		assert.deepEqual(json()
			.run(success(value)), success(value))
	}
	for (const value of ['', 'NaN', 'undefined', '01', '{"a":1,}', '[1,]', '\uFEFF{}', '1 2']) {
		const result = json()
			.run(success(value))
		assert(!result.ok)
		assert.equal(result.error[0].cause.code, 'invalidJSON')
		assert.equal(result.error[0].cause.payload.value, value)
		assert(result.error[0].cause.payload.error instanceof SyntaxError)
		assert.deepEqual(result.error[0].path, [])
	}
	assert.deepEqual(json().definition.failures, ['invalidJSON'])
})

it('preserves literal subtype and exact failure payload input', () => {
	const v = createBuilder({ json })
	const p = v.input<'1'>()
		.json()
	type _Output = Check<Eq<Output<typeof p>, '1'>>
	type _Error = Check<Eq<ErrorOf<typeof p>[number]['cause'], Own<{ invalidJSON: { value: '1', error: unknown } }>>>
	assert.deepEqual(p.execute('1'), success('1'))
	if (false) {
		// @ts-expect-error requires string
		v.input<number>().json()
	}
})
