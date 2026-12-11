/* eslint-disable style/newline-per-chained-call -- Negative type contracts keep each diagnostic on its asserted line. */
import type { Own, Result } from '../../../index'
import type { Issues } from '../../../validation-authoring'
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, failure, success } from '../../../index'
import { createPipeline } from '../../../internal/pipeline'
import { includes } from './includes'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T

interface Cause<V, E, P> { notIncludes: { value: V, expected: E, position: P } }

it('delegates to native or custom receiver, preserving arity and native position semantics', () => {
	assert.equal(includes('a', -1).run(success('ab')).ok, true)
	assert.equal(includes('a', -1).run(success(['a', 'b'])).ok, false)
	assert.equal(includes(NaN).run(success([NaN])).ok, true)
	assert.equal(includes(-0).run(success([0])).ok, true)
	assert.equal(includes(undefined).run(success(Array.from({ length: 1 }))).ok, true)
	assert.equal(includes(2).run(success(new Uint8Array([2]))).ok, true)
	const obj = { id: 1 }
	assert.equal(includes(obj).run(success([obj])).ok, true)
	assert.equal(includes({ id: 1 }).run(success([obj])).ok, false)
	const custom = {
		includes(...args: [string, number?]) {
			assert.equal(this, custom)
			return args.length === 1
		},
	}
	assert.deepEqual(includes('x').run(success(custom)), success(custom))
	assert.deepEqual(includes('x', undefined).run(success(custom)), failure([{ path: [], cause: { code: 'notIncludes', payload: { value: custom, expected: 'x', position: undefined } } }]))
	const configured = includes('a', -1)
	assert.deepEqual(configured.definition.params, ['a', -1])
	assert.deepEqual(configured.definition.failures, ['notIncludes'])
	assert.throws(() => includes('x').run(success({ includes: () => {
		throw new Error('custom')
	} })), /custom/)
	for (const pos of [-Infinity, -1.5, -1, 0, 1, 3, Infinity, NaN]) {
		assert.equal(includes('a', pos).run(success('ab')).ok, 'ab'.includes('a', pos))
		assert.equal(includes('a', pos).run(success(['a', 'b'])).ok, ['a', 'b'].includes('a', pos))
	}
})

it('checks operand compatibility and precise optional argument inference', () => {
	const b = createBuilder({ includes })
	const direct = includes(2, -1).run(success([1, 2] as const))
	const p = b.input<readonly [1, 2]>().includes(2, -1)
	type _Direct = Check<Eq<typeof direct, Result<readonly [1, 2], Issues<Own<Cause<readonly [1, 2], 2, -1>>>>>>
	type _Fluent = Check<Eq<ReturnType<typeof p.execute>, typeof direct>>
	assert.deepEqual(p.execute([1, 2]), direct)
	const s = b.input<string>().includes('x')
	const u = b.input<string>().includes('x', undefined)
	type _Omitted = Check<Eq<ReturnType<typeof s.execute>, Result<string, Issues<Own<Cause<string, 'x', undefined>>>>>>
	type _Explicit = Check<Eq<ReturnType<typeof u.execute>, ReturnType<typeof s.execute>>>
	assert.deepEqual(s.execute('abc'), failure([{ path: [], cause: { code: 'notIncludes', payload: { value: 'abc', expected: 'x', position: undefined } } }]))
	assert.deepEqual(u.execute('abc'), s.execute('abc'))
	const optional: [expected: number, position?: number] = [2]
	const opt = b.input<number[]>().includes(...optional)
	type _Optional = Check<Eq<ReturnType<typeof opt.execute>, Result<number[], Issues<Own<Cause<number[], number, number | undefined>>>>>>
	assert.equal(opt.execute([2]).ok, true)
	function checkTuple(args: [number] | [number, number]) {
		const result = b.input<number[]>().includes(...args)
		type _Union = Check<Eq<ReturnType<typeof result.execute>, Result<number[], Issues<Own<Cause<number[], number, number | undefined>>>>>>
		assert.equal(result.execute([1, 2]).ok, true)
	}
	checkTuple([2])
	checkTuple([2, -1])
	assert.equal(b.input<string | readonly string[]>().includes('x').execute(['x']).ok, true)
	const unknown: unknown = 2
	const union = 2 as number | string
	if (false) {
		// @ts-expect-error incompatible search
		b.input<string>().includes(2)
		// @ts-expect-error incompatible search
		b.input<number[]>().includes('x')
		// @ts-expect-error union receiver requires common search
		b.input<string | number[]>().includes(2)
		// @ts-expect-error unknown search is not compatible with number
		b.input<number[]>().includes(unknown)
		// @ts-expect-error union search must be accepted in full
		includes(union).run(success('x'))
		// @ts-expect-error incompatible direct receiver
		includes(2).run(success('x'))
		// @ts-expect-error incompatible pipeline
		createPipeline({ mode: 'sync', steps: [includes(2)] }).execute('x')
		// @ts-expect-error tuple element type excludes 3
		includes(3).run(success([1, 2] as const))
		// @ts-expect-error position must be a number
		includes('x', '1')
	}
})
