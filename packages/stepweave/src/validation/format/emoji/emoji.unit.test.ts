import type { ErrorOf, Output } from '../../../index'
import assert from 'node:assert/strict'
import { it, vi } from 'vitest'
import { createBuilder, failure, success } from '../../../index'
import { emoji } from './emoji'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
it('distinguishes structural from RGI sequence acceptance', () => {
	const structural = emoji()
	const rgi = emoji('rgi')
	for (const value of ['😀', '👍🏽', '👨‍🦰', '👨‍👩‍👧‍👦', '🇹🇼', '1️⃣', '❤️', '😀😀']) {
		assert.deepEqual(structural.run(success(value)), success(value))
		assert.deepEqual(rgi.run(success(value)), success(value))
	}
	for (const value of ['😀‍🚀', '🇦🇦', '1️', '⌚️', '👍‍👍']) {
		assert.deepEqual(structural.run(success(value)), success(value))
		assert.deepEqual(rgi.run(success(value)), failure([{ path: [], cause: { code: 'notEmoji', payload: { value, mode: 'rgi' } } }]))
	}
	for (const value of ['', '😀x', '😀\n', '🏽', '🦰', '🏽️', '🇦', '1', '❤', '1️⃣‍❤️', '🇹🇼‍🇯🇵']) {
		assert.deepEqual(structural.run(success(value)), failure([{ path: [], cause: { code: 'notEmoji', payload: { value, mode: 'structural' } } }]))
		assert.deepEqual(rgi.run(success(value)), failure([{ path: [], cause: { code: 'notEmoji', payload: { value, mode: 'rgi' } } }]))
	}
	assert.deepEqual(rgi.run(success('😀')), success('😀'))
	assert.deepEqual(rgi.definition.params, ['rgi'])
	assert.deepEqual(structural.definition.failures, ['notEmoji'])
})
it('rejects unavailable modes at configuration without changing structural policy', () => {
	const Native = RegExp
	const proxy = new Proxy(Native, { construct(target, args) {
		if (String(args[1])
			.includes('v')) {
			throw new SyntaxError('v unsupported')
		}
		return Reflect.construct(target, args)
	} })
	try {
		vi.stubGlobal('RegExp', proxy)
		assert.throws(() => emoji('rgi'), TypeError)
		assert.deepEqual(emoji()
			.run(success('😀‍🚀')), success('😀‍🚀'))
	}
	finally { vi.unstubAllGlobals() }
	for (const value of ['registered', null, true]) assert.throws(() => emoji(value as 'rgi'), TypeError)
})
it('infers mode and retains exact input', () => {
	const v = createBuilder({ emoji })
	const a = v.input<'😀'>()
		.emoji()
	const b = v.input<'😀'>()
		.emoji('rgi')
	const optional: [mode?: 'structural' | 'rgi'] = []
	const _d = v.input<'😀'>()
		.emoji(...optional)
	type _A = Check<Eq<ErrorOf<typeof a>[number]['cause']['payload'], { value: '😀', mode: 'structural' }>>
	type _B = Check<Eq<ErrorOf<typeof b>[number]['cause']['payload'], { value: '😀', mode: 'rgi' }>>
	type _D = Check<Eq<ErrorOf<typeof _d>[number]['cause']['payload']['mode'], 'structural' | 'rgi'>>
	type _Output = Check<Eq<Output<typeof a>, '😀'>>
	assert.deepEqual(a.execute('😀'), b.execute('😀'))
	if (false) {
		// @ts-expect-error restricted mode
		emoji('registered')
		v.input<number>()
		// @ts-expect-error string required
			.emoji()
	}
})
