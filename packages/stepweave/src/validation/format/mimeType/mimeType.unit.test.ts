import type { ErrorOf, Output } from '../../../index'
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, failure, success } from '../../../index'
import { mimeType } from './mimeType'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
it('matches exact and wildcard essence consistently', () => {
	const patterns: [string, ...string[]] = ['IMAGE/*', 'APPLICATION/PDF']
	const step = mimeType(...patterns)
	patterns[0] = 'text/*'
	for (const type of ['IMAGE/PNG', 'image/png;charset=utf-8', 'image/svg+xml', 'application/pdf', 'APPLICATION/PDF; x=abc', 'image/png; broken']) {
		const value = { type, name: 'file' }
		const result = step.run(success(value))
		assert(result.ok)
		assert.equal(result.value, value)
	}
	for (const type of ['image/', 'image//x', 'image/p ng', 'image/*', 'image/png ', 'image/png\n', 'text/plain', '', 'imagefoo/png']) {
		const value = { type }
		const result = step.run(success(value))
		assert.deepEqual(result, failure([{ path: [], cause: { code: 'notMimeType', payload: { value, actual: type, expected: ['image/*', 'application/pdf'] } } }]))
		if (!result.ok)
			assert(Object.isFrozen(result.error[0]?.cause.payload.expected))
	}
	assert.deepEqual(step.definition.params, ['image/*', 'application/pdf'])
	assert(Object.isFrozen(step.definition.params))
	assert.deepEqual(step.definition.failures, ['notMimeType'])
	for (const pattern of ['*/*', 'x', 'a/', 'a/b;c', 'a b/*', 'a/*+json', 'a/b/c', 'a/b\n', '']) assert.throws(() => mimeType(pattern), TypeError)
	assert.throws(() => Reflect.apply(mimeType, undefined, []), TypeError)
	assert.throws(() => mimeType(1 as unknown as string), TypeError)
})
it('reads the receiver type exactly once and preserves identity', () => {
	let reads = 0
	const value = { get type() {
		reads++
		return 'IMAGE/PNG'
	} }
	const result = mimeType('image/png')
		.run(success(value))
	assert(result.ok)
	assert.equal(result.value, value)
	assert.equal(reads, 1)
	reads = 0
	const bad = mimeType('text/plain')
		.run(success(value))
	assert(!bad.ok)
	assert.equal(reads, 1)
	assert.deepEqual(bad.error[0]?.cause.payload.actual, 'IMAGE/PNG')
	assert.equal(bad.error[0]?.cause.payload.value, value)
})
it('preserves precise receiver and failure types', () => {
	interface FileLike { readonly type: 'image/png', name: string, id: 7 }
	const v = createBuilder({ mimeType })
	const p = v.input<FileLike>()
		.mimeType('image/*', 'application/pdf')
	type _M = Check<Eq<Output<typeof p>, FileLike>>
	type _ME = Check<Eq<ErrorOf<typeof p>[number]['cause']['payload'], { value: FileLike, actual: string, expected: readonly string[] }>>
	assert(p.execute({ type: 'image/png', name: 'a', id: 7 }).ok)
	if (false) {
		// @ts-expect-error at least one pattern
		mimeType()
		v.input<number>()
		// @ts-expect-error type-bearing receiver required
			.mimeType('image/png')
	}
})
