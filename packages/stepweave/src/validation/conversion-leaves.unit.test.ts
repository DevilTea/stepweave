import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, failure, success } from '../index'
import { getDirectRuntime } from '../internal/core'
import { json, object, oneOf, parseBigint, parseBoolean, parseJSON, parseNumber, string, stringifyJSON, toBigint, toNumber, toSafeNumber, toString, unknown } from '../validation'

function single(result: unknown) {
	const { ok, error } = result as { ok: boolean, error: readonly { path: readonly unknown[], cause: { code: string, payload: Record<string, unknown> } }[] }
	assert.equal(ok, false)
	assert.equal(error.length, 1)
	assert.deepEqual(error[0]!.path, [])
	return error[0]!.cause
}

it('closed conversion, JSON and oneOf steps run directly and keep their exact outputs and failures', () => {
	const steps = [parseBigint(), parseBoolean(), parseNumber(), toBigint(), toNumber(), toSafeNumber(), toString(), toString(16), json(), parseJSON(), stringifyJSON(), oneOf('a', 1)]
	for (const step of steps)
		assert.equal(typeof getDirectRuntime(step.definition), 'function', step.definition.operation)
	const incoming = failure([{ path: [], cause: { code: 'earlier' } }])
	for (const step of steps)
		assert.equal(Reflect.apply(step.run, step, [incoming]), incoming)
	const v = createBuilder({ string, unknown, object, parseBigint, parseBoolean, parseNumber, toBigint, toNumber, toSafeNumber, toString, json, parseJSON, stringifyJSON, oneOf })
	const schema = v.object({
		big: v.string()
			.parseBigint()
			.toSafeNumber(),
		flag: v.string()
			.parseBoolean(),
		num: v.string()
			.parseNumber()
			.toString(2),
		text: v.string()
			.json()
			.parseJSON()
			.stringifyJSON(),
		kind: v.unknown()
			.oneOf('a', 'b'),
		coerced: v.unknown()
			.toNumber(),
		wide: v.unknown()
			.toBigint(),
	}, 'collect-all')
	assert.deepEqual(schema.execute({ big: '42', flag: 'false', num: '5', text: '{ "a": [1] }', kind: 'b', coerced: '3', wide: true }), success({ big: 42, flag: false, num: '101', text: '{"a":[1]}', kind: 'b', coerced: 3, wide: 1n }))
	assert.deepEqual(schema.execute({ big: ' ', flag: 'yes', num: 'Infinity', text: '{', kind: 'c', coerced: 1, wide: 1 }).ok, false)
	const collected = schema.execute({ big: '9007199254740992', flag: 'TRUE', num: '', text: '1', kind: 'a', coerced: 1, wide: 1 }) as { error: readonly { path: readonly unknown[], cause: { code: string } }[] }
	assert.deepEqual(collected.error.map(issue => [issue.path, issue.cause.code]), [
		[['big'], 'outOfSafeIntegerRange'],
		[['flag'], 'invalidBooleanText'],
		[['num'], 'invalidNumberText'],
	])
	assert.deepEqual(v.string()
		.parseBigint()
		.toSafeNumber()
		.execute('-9007199254740992'), failure([{ path: [], cause: { code: 'outOfSafeIntegerRange', payload: { value: -9007199254740992n, minimum: -9007199254740991n, maximum: 9007199254740991n } } }]))
	assert.deepEqual(v.string()
		.parseBigint()
		.execute('1.5'), failure([{ path: [], cause: { code: 'invalidBigintText', payload: { value: '1.5' } } }]))
	assert.deepEqual(v.unknown()
		.oneOf('a', 1)
		.execute('1'), failure([{ path: [], cause: { code: 'notOneOf', payload: { value: '1', expectedValues: ['a', 1] } } }]))
	const badJson = single(v.string()
		.json()
		.execute('{'))
	assert.equal(badJson.code, 'invalidJSON')
	assert.equal(badJson.payload.value, '{')
	assert.ok(badJson.payload.error instanceof SyntaxError)
	const parsed = single(v.string()
		.parseJSON()
		.execute('[1,'))
	assert.equal(parsed.code, 'invalidJSON')
	assert.ok(parsed.payload.error instanceof SyntaxError)
	const circular: Record<string, unknown> = {}
	circular.self = circular
	const cycle = single(v.unknown()
		.stringifyJSON()
		.execute(circular))
	assert.equal(cycle.code, 'serializationFailed')
	assert.equal(cycle.payload.value, circular)
	assert.ok(cycle.payload.error instanceof TypeError)
	assert.deepEqual(v.unknown()
		.stringifyJSON()
		.execute(undefined), failure([{ path: [], cause: { code: 'unserializable', payload: { value: undefined } } }]))
	const symbol = Symbol('s')
	const number = single(v.unknown()
		.toNumber()
		.execute(symbol))
	assert.equal(number.code, 'conversionFailed')
	assert.equal(number.payload.value, symbol)
	assert.ok(number.payload.error instanceof TypeError)
	const bigint = single(v.unknown()
		.toBigint()
		.execute(1.5))
	assert.equal(bigint.code, 'conversionFailed')
	assert.ok(bigint.payload.error instanceof RangeError)
	const text = single(v.unknown()
		.toString()
		.execute(Object.create(null)))
	assert.equal(text.code, 'conversionFailed')
	assert.ok(text.payload.error instanceof TypeError)
	assert.deepEqual(v.unknown()
		.toString()
		.execute(12n), success('12'))
})
