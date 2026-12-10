/* eslint-disable style/newline-per-chained-call -- Negative type contracts keep each diagnostic on its asserted line. */
import type { Own, Result } from '../../../index'
import type { Issues } from '../../../validation-authoring'
import { expect, it } from 'vitest'
import { createBuilder, failure, success } from '../../../index'
import { getOperationIdentity } from '../../../internal/core'
import { createPipeline } from '../../../internal/pipeline'
import { matches } from './matches'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
interface MatchFailure<V> { notMatches: { value: V, source: string, flags: string } }

it('snapshot participates in normal registration and does not retain pattern', () => {
	const re = /a/g
	re.lastIndex = 9
	const step = matches(re)
	expect(step.definition.params).toEqual(['a', 'g'])
	expect(Object.isFrozen(step.definition.params)).toBe(true)
	expect(getOperationIdentity(matches)).toBe(getOperationIdentity(step.definition))
	expect(JSON.stringify(step.definition.params)).toBe('["a","g"]')
	// Change caller-facing source/flags after configuring.
	Object.defineProperty(re, 'source', { value: 'b' })
	Object.defineProperty(re, 'flags', { value: 'y' })
	expect(step.run(success('ba'))).toEqual(success('ba'))
	expect(step.run(success('ba'))).toEqual(success('ba'))
	expect(step.run(success('b'))).toEqual(failure([{ path: [], cause: { code: 'notMatches', payload: { value: 'b', source: 'a', flags: 'g' } } }]))
	expect(step.definition.params).toEqual(['a', 'g'])
	expect(re.lastIndex).toBe(9)
	const sticky = matches(/a/y)
	expect(sticky.run(success('ba')).ok).toBe(false)
	expect(sticky.run(success('a')).ok).toBe(true)
	expect(sticky.run(success('a')).ok).toBe(true)
	const pipeline = createPipeline({ mode: 'sync', steps: [step] })
	expect(pipeline.execute('ba')).toEqual(success('ba'))
	const b = createBuilder({ matches })
	const p = b.input<'abc'>().matches(/abc/g)
	const direct = matches(/abc/g).run(success('abc' as const))
	type _D = Check<Eq<typeof direct, Result<'abc', Issues<Own<MatchFailure<'abc'>>>>>>
	type _F = Check<Eq<ReturnType<typeof p.execute>, typeof direct>>
	expect(p.execute('abc')).toEqual(direct)
	expect(p.definition.steps[0]?.params).toEqual(['abc', 'g'])
	expect(() => matches('a' as unknown as RegExp)).toThrow(TypeError)
	if (false) {
		// @ts-expect-error wrong argument
		matches('a')
		// @ts-expect-error wrong fluent argument
		b.input<string>().matches('a')
		// @ts-expect-error wrong receiver
		b.input<number>().matches(/a/)
		// @ts-expect-error wrong direct receiver
		step.run(success(1))
	}
})

it('snapshots each semantic parameter once and rejects invalid configuration', () => {
	let sources = 0
	let flags = 0
	const pattern = /a/g
	Object.defineProperty(pattern, 'source', { get() {
		sources++
		return 'a'
	} })
	Object.defineProperty(pattern, 'flags', { get() {
		flags++
		return 'g'
	} })
	const step = matches(pattern)
	expect(step.run(success('a')).ok).toBe(true)
	expect(step.run(success('a')).ok).toBe(true)
	expect(sources).toBe(1)
	expect(flags).toBe(1)
	const invalid = /a/
	Object.defineProperty(invalid, 'source', { value: '[' })
	expect(() => matches(invalid)).toThrow(SyntaxError)
	const invalidFlags = /a/
	Object.defineProperty(invalidFlags, 'flags', { value: 'gg' })
	expect(() => matches(invalidFlags)).toThrow(SyntaxError)
	const nonString = /a/
	Object.defineProperty(nonString, 'flags', { value: { toString: () => 'g' } })
	expect(() => matches(nonString)).toThrow(TypeError)
	expect(() => matches({ source: 'a', flags: 'g' } as RegExp)).toThrow(TypeError)
})
