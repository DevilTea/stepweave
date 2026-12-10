/* eslint-disable style/newline-per-chained-call -- Negative type contracts keep each diagnostic on its asserted line. */
import type { Result } from './index'
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, failure, success } from './index'
import { handleResult, handleResultAsync, recover, recoverToResult, transform, transformAsync, transformToResult, transformToResultAsync } from './internal/inline'
import { createPipeline } from './internal/pipeline'

it('inline-test contracts', async () => {
	type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
	type Check<T extends true> = T
	const failed = failure({ code: 'bad' as const })
	const other = failure({ code: 'other' as const })
	const choose = transformToResult((n: number) => n > 0 ? success(String(n)) : failed)
	const value = choose.run(success(1))
	type _T1 = Check<Eq<typeof value, Result<string, { code: 'bad' }>>>
	assert.deepEqual(value, success('1'))
	assert.equal(choose.run(success(0)), failed)
	assert.equal(choose.run(other), other)
	assert.equal(choose.definition.failureInventory, 'opaque')
	assert.equal(choose.definition.failurePolicy, undefined)
	const cb = (n: number) => n + 1
	const plain = transform(cb)
	assert.equal(plain.definition.params[0], cb)
	assert.equal(plain.definition.failureInventory, 'declared')
	assert.equal(choose.definition.failures, undefined)
	assert.deepEqual(plain.run(success(1)), success(2))
	const keep = transform((n: number) => success(n))
	assert.deepEqual(keep.run(success(1)), success(success(1)))
	const promise = Promise.resolve(5)
	assert.equal((transform(() => promise)
		.run(success(1)) as { value: Promise<number> }).value, promise)
	const p = createPipeline({ mode: 'sync', steps: [choose, recover((e: { code: 'bad' }) => e.code.length)] })
	type _T2 = Check<Eq<ReturnType<typeof p.execute>, Result<string | number, never>>>
	assert.deepEqual(p.execute(0), success(3))
	const b = createBuilder()
		.input<number>()
	const q = b.transformToResult(n => n > 0 ? success(String(n)) : failed)
		.recover(e => e.code.length)
	type _T3 = Check<Eq<ReturnType<typeof q.execute>, Result<string | number, never>>>
	assert.deepEqual(q.execute(0), p.execute(0))
	assert.deepEqual(q.execute(1), p.execute(1))
	const q2 = b.transformToResult(() => failed)
		.recoverToResult(e => e.code === 'bad' ? other : success(42))
	type _T4 = Check<Eq<ReturnType<typeof q2.execute>, Result<number, { code: 'other' }>>>
	assert.equal(q2.execute(1), other)
	const pass = b.transformToResult(() => failed)
		.handleResult(r => r)
	type _T5 = Check<Eq<ReturnType<typeof pass.execute>, Result<never, { code: 'bad' }>>>
	assert.equal(pass.execute(1), failed)
	const raw = handleResult((r: Result<number, { code: 'bad' }>) => r)
	assert.equal(raw.run(failed), failed)
	let called = 0
	const recovery = recover((e: { code: 'bad' }) => {
		called++
		return e.code
	})
	const prior = success(1)
	assert.equal(recovery.run(prior), prior)
	assert.equal(called, 0)
	const recResult = recoverToResult((_e: { code: 'bad' }) => other)
	assert.equal(recResult.run(failed), other)
	assert.throws(() => transformToResult((() => Promise.resolve(success(1))) as any)
		.run(success(1)), TypeError)
	assert.throws(() => transformToResult((() => ({ ok: true })) as any)
		.run(success(1)), TypeError)
	const thrown = new Error('boom')
	assert.throws(() => transform(() => {
		throw thrown
	})
		.run(success(1)), e => e === thrown)
	const asyncB = createBuilder().async()
		.input<number>()
	const aq = asyncB.transformAsync(async n => String(n))
		.transformToResultAsync(async s => s.length ? success(promise) : failed)
	type _T6 = Check<Eq<ReturnType<typeof aq.execute>, Promise<Result<Promise<number>, { code: 'bad' }>>>>
	const ar = await aq.execute(1)
	assert.equal(ar.ok && ar.value, promise)
	assert.deepEqual(await transformAsync(() => promise)
		.run(success(1)), success(5))
	assert.equal(await transformToResultAsync(async () => failed)
		.run(success(1)), failed)
	assert.equal(await handleResultAsync(async (r: Result<number, { code: 'bad' }>) => r)
		.run(failed), failed)
	assert.equal(await asyncB.transformToResult(() => failed)
		.recoverAsync(async e => e.code)
		.execute(1)
		.then(r => r.ok && r.value), 'bad')
	assert.equal(await asyncB.transformToResult(() => failed)
		.recoverToResultAsync(async () => other)
		.execute(1), other)
	assert.equal(await asyncB.transformToResult(() => failed)
		.handleResultAsync(async r => r)
		.execute(1), failed)
	await assert.rejects(transformAsync(() => {
		throw thrown
	})
		.run(success(1)), e => e === thrown)
	await assert.rejects(transformToResultAsync(async () => {
		throw thrown
	})
		.run(success(1)), e => e === thrown)
	assert.equal('transformAsync' in b, false)
	assert.throws(() => createBuilder({ transform: { mode: 'sync', method() {} } } as any), TypeError)
	if (false) {
		// @ts-expect-error async method unavailable
		b.transformAsync(async n => n)
		// @ts-expect-error result callback must return Result
		b.transformToResult(n => n)
		// @ts-expect-error synchronous result callback cannot return Promise
		b.transformToResult(async n => success(n))
		// @ts-expect-error wrong input
		b.use(transform((s: string) => s))
		// @ts-expect-error wrong error input
		b.transformToResult(() => failed).use(recover((e: { code: 'other' }) => e.code))
		// @ts-expect-error async Step in sync pipeline
		b.use(transformAsync(async (n: number) => n))
	}
	const publicExample = createBuilder()
		.input<string>()
		.transform(value => value.trim())
		.transformToResult(value => value.length > 0 ? success(value) : failure({ code: 'empty' } as const))
		.recover((error) => {
			const code: 'empty' = error.code
			return code === 'empty' ? 'default' : ''
		})
	type _T7 = Check<Eq<ReturnType<typeof publicExample.execute>, Result<string, never>>>
	assert.deepEqual(publicExample.execute('  '), success('default'))
})
