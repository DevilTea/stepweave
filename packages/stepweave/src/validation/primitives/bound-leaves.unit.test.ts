import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, failure, success } from '../../index'
import { getDirectRuntime } from '../../internal/core'
import { atLeast, atMost, bigint, boolean, defined, endsWith, finite, greaterThan, integer, isNaN, length, lessThan, literal, maxLength, multipleOf, never, nonNull, nonNullish, number, object, safeInteger, startsWith, string, symbol, unknown } from '../../validation'

it('closed primitive leaves run directly and keep their Results inside an object', () => {
	for (const factory of [bigint, boolean, never, symbol, unknown])
		assert.equal(typeof getDirectRuntime(factory().definition), 'function', factory().definition.operation)
	const incoming = failure([{ path: [], cause: { code: 'earlier' } }])
	for (const factory of [bigint, never, symbol, unknown]) {
		assert.equal(factory()
			.run(incoming as never), incoming)
	}
	const v = createBuilder({ bigint, never, object, symbol, unknown })
	const sym = Symbol('s')
	const marker = {}
	const shape = { b: v.bigint(), s: v.symbol(), u: v.unknown() }
	assert.deepEqual(v.object(shape)
		.execute({ b: 1n, s: sym, u: marker }), success({ b: 1n, s: sym, u: marker }))
	assert.equal((v.object(shape)
		.execute({ b: 1n, s: sym, u: marker }) as { value: { u: unknown } }).value.u, marker)
	assert.deepEqual(v.object({ ...shape, n: v.never() }, 'collect-all')
		.execute({ b: 1, s: 's', u: undefined, n: 0 }), failure([
		{ path: ['b'], cause: { code: 'notBigint', payload: { value: 1 } } },
		{ path: ['s'], cause: { code: 'notSymbol', payload: { value: 's' } } },
		{ path: ['n'], cause: { code: 'neverAccepted', payload: { value: 0 } } },
	]))
	assert.deepEqual(v.object({ n: v.never(), b: v.bigint() })
		.execute({ n: 0, b: 1 }), failure([{ path: ['n'], cause: { code: 'neverAccepted', payload: { value: 0 } } }]))
})

it('closed numeric and length refinements run directly and keep their exact failures', () => {
	const steps = [maxLength(2), length(2), atLeast(1), atMost(1), greaterThan(1), lessThan(1), integer(), finite(), safeInteger(), multipleOf(0.1), isNaN()]
	for (const step of steps)
		assert.equal(typeof getDirectRuntime(step.definition), 'function', step.definition.operation)
	const incoming = failure([{ path: [], cause: { code: 'earlier' } }])
	for (const step of steps)
		assert.equal(Reflect.apply(step.run, step, [incoming]), incoming)
	const v = createBuilder({ string, number, object, maxLength, length, atLeast, atMost, greaterThan, lessThan, integer, finite, safeInteger, multipleOf, isNaN })
	const schema = v.object({
		s: v.string()
			.maxLength(2),
		l: v.string()
			.length(2),
		n: v.number()
			.atLeast(1)
			.atMost(3)
			.greaterThan(0)
			.lessThan(4)
			.integer()
			.finite()
			.safeInteger()
			.multipleOf(0.5),
		z: v.number()
			.isNaN(),
	}, 'collect-all')
	assert.deepEqual(schema.execute({ s: 'ab', l: 'cd', n: 2, z: Number.NaN }), success({ s: 'ab', l: 'cd', n: 2, z: Number.NaN }))
	assert.deepEqual(schema.execute({ s: 'abc', l: 'c', n: 3.5, z: 1 }), failure([
		{ path: ['s'], cause: { code: 'notMaxLength', payload: { value: 'abc', maximum: 2, length: 3 } } },
		{ path: ['l'], cause: { code: 'notLength', payload: { value: 'c', expected: 2, length: 1 } } },
		{ path: ['n'], cause: { code: 'notAtMost', payload: { value: 3.5, maximum: 3 } } },
		{ path: ['z'], cause: { code: 'notNaN', payload: { value: 1 } } },
	]))
	assert.deepEqual(v.number()
		.integer()
		.execute(1.5), failure([{ path: [], cause: { code: 'notInteger', payload: { value: 1.5 } } }]))
	assert.deepEqual(v.number()
		.finite()
		.execute(Infinity), failure([{ path: [], cause: { code: 'notFinite', payload: { value: Infinity } } }]))
	assert.deepEqual(v.number()
		.safeInteger()
		.execute(2 ** 53), failure([{ path: [], cause: { code: 'notSafeInteger', payload: { value: 2 ** 53 } } }]))
	assert.deepEqual(v.number()
		.multipleOf(0.1)
		.execute(0.35), failure([{ path: [], cause: { code: 'notMultipleOf', payload: { value: 0.35, divisor: 0.1 } } }]))
	assert.deepEqual(v.number()
		.greaterThan(1)
		.execute(1), failure([{ path: [], cause: { code: 'notGreaterThan', payload: { value: 1, minimum: 1 } } }]))
	assert.deepEqual(v.number()
		.lessThan(1)
		.execute(1), failure([{ path: [], cause: { code: 'notLessThan', payload: { value: 1, maximum: 1 } } }]))
	assert.deepEqual(v.number()
		.atLeast(1)
		.execute(0), failure([{ path: [], cause: { code: 'notAtLeast', payload: { value: 0, minimum: 1 } } }]))
})

it('dependent primitives and text affixes run directly and keep their exact failures', () => {
	const steps = [defined(), nonNull(), nonNullish(), literal('a'), startsWith('a'), endsWith('z', 2)]
	for (const step of steps)
		assert.equal(typeof getDirectRuntime(step.definition), 'function', step.definition.operation)
	const incoming = failure([{ path: [], cause: { code: 'earlier' } }])
	for (const step of steps)
		assert.equal(Reflect.apply(step.run, step, [incoming]), incoming)
	const v = createBuilder({ string, unknown, object, defined, nonNull, nonNullish, literal, startsWith, endsWith })
	const marker = {}
	const schema = v.object({
		d: v.unknown()
			.defined(),
		n: v.unknown()
			.nonNull(),
		h: v.unknown()
			.nonNullish(),
		l: v.unknown()
			.literal(0),
		t: v.string()
			.startsWith('ab', 1)
			.endsWith('yz'),
	}, 'collect-all')
	assert.deepEqual(schema.execute({ d: marker, n: undefined, h: 0, l: 0, t: 'xabyz' }), success({ d: marker, n: undefined, h: 0, l: 0, t: 'xabyz' }))
	assert.equal((schema.execute({ d: marker, n: 1, h: 1, l: 0, t: 'xabyz' }) as { value: { d: unknown } }).value.d, marker)
	assert.deepEqual(schema.execute({ d: undefined, n: null, h: undefined, l: -0, t: 'abyz' }), failure([
		{ path: ['d'], cause: { code: 'notDefined', payload: { value: undefined } } },
		{ path: ['n'], cause: { code: 'notNonNull', payload: { value: null } } },
		{ path: ['h'], cause: { code: 'notNonNullish', payload: { value: undefined } } },
		{ path: ['l'], cause: { code: 'notLiteral', payload: { value: -0, expected: 0 } } },
		{ path: ['t'], cause: { code: 'notStartsWith', payload: { value: 'abyz', prefix: 'ab', position: 1 } } },
	]))
	assert.deepEqual(v.string()
		.endsWith('z', 2)
		.execute('zab'), failure([{ path: [], cause: { code: 'notEndsWith', payload: { value: 'zab', suffix: 'z', endPosition: 2 } } }]))
	assert.deepEqual(v.unknown()
		.nonNullish()
		.execute(null), failure([{ path: [], cause: { code: 'notNonNullish', payload: { value: null } } }]))
})
