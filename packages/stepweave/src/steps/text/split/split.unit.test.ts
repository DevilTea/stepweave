/* eslint-disable style/newline-per-chained-call -- Keep negative type contracts on the asserted line. */
import type { Output } from '../../../index'
import { expect, it } from 'vitest'
import { createBuilder, success } from '../../../index'
import { number, string } from '../../../validation'
import { split } from './split'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T

it('matches native string and numeric limit semantics', () => {
	for (const [input, separator, expected] of [
		['a,b,c', ',', ['a', 'b', 'c']],
		['abc', ',', ['abc']],
		['', ',', ['']],
		['abc', '', ['a', 'b', 'c']],
		['', '', []],
		['😄', '', ['\uD83D', '\uDE04']],
	] as const)
		expect(split(separator).run(success(input))).toEqual(success(expected))
	for (const limit of [0, 1, 2, -1, NaN, Infinity, 1.9, 2 ** 32 + 1])
		expect(split(',', limit).run(success('a,b,c'))).toEqual(success('a,b,c'.split(',', limit)))
	expect(split(',').definition.params).toEqual([','])
	expect(split(',', 0).definition.params).toEqual([',', 0])
})

it('captures native RegExp source and flags without retaining caller state or custom split behavior', () => {
	const pattern = /(x)?b/gi
	pattern.lastIndex = 3
	Object.defineProperty(pattern, Symbol.split, { value: () => {
		throw new Error('caller split must not run')
	} })
	const p = createBuilder({ string, split }).string().split(pattern)
	expect(p.definition.steps[1]?.params).toEqual([{ source: '(x)?b', flags: 'gi' }])
	expect(Object.isFrozen(p.definition.steps[1]?.params[0])).toBe(true)
	Object.defineProperty(pattern, 'source', { value: 'a' })
	Object.defineProperty(pattern, 'flags', { value: '' })
	for (let i = 0; i < 2; i++)
		expect(p.execute('aB')).toEqual(success(['a', undefined, '']))
	expect(pattern.lastIndex).toBe(3)
	expect(split(/(?=.)/u).run(success('😄😄'))).toEqual(success(['😄', '😄']))
	expect(split(/(,)/, 2).run(success('a,b'))).toEqual(success(['a', ',']))
	expect(() => split({ [Symbol.split]: () => ['bad'] } as never)).toThrow(TypeError)
	expect(() => split(',', '2' as never)).toThrow(TypeError)
	expect(() => split(undefined as never)).toThrow(TypeError)
	const invalid = /x/
	Object.defineProperty(invalid, 'source', { value: '(' })
	expect(() => split(invalid)).toThrow(SyntaxError)
})

it('infers separator-specific output through factory, fluent, and use', () => {
	const v = createBuilder({ split, string, number })
	const _direct = split(',')
	const regex = split(/(x)?b/)
	const p = v.string().split(',')
	const q = v.string().split(/(x)?b/)
	const _mixed = v.string().split((Math.random() > 0.5 ? ',' : /b/) as string | RegExp)
	const used = v.string().use(regex)
	type _S = Check<Eq<Output<typeof _direct>, string[]>>
	type _R = Check<Eq<Output<typeof regex>, (string | undefined)[]>>
	type _P = Check<Eq<Output<typeof p>, string[]>>
	type _Q = Check<Eq<Output<typeof q>, (string | undefined)[]>>
	type _M = Check<Eq<Output<typeof _mixed>, (string | undefined)[]>>
	type _U = Check<Eq<Output<typeof used>, (string | undefined)[]>>
	expect(p.execute('a,b')).toEqual(success(['a', 'b']))
	expect(q.execute('ab')).toEqual(success(['a', undefined, '']))
	expect(used.execute('ab')).toEqual(q.execute('ab'))
	if (false) {
		// @ts-expect-error separator required
		split()
		// @ts-expect-error invalid separator
		v.string().split(1)
		// @ts-expect-error non-string value
		v.number().split(',')
		// @ts-expect-error invalid limit
		v.string().split(',', '1')
	}
})
