import type { Definition, Result } from '../index'
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, failure, success } from '../index'
import { getDirectRuntime } from '../internal/core'
import { atLeast, atMost, base64, base64Url, bigint, blob, boolean, cuid2, date, defined, email, emoji, empty, endsWith, file, finite, greaterThan, has, hasValue, hex, hostname, includes, instance, integer, ip, isNaN, isoDate, isoDateTime, isoTime, json, jwtFormat, length, lessThan, literal, mac, maxLength, maxSize, minSize, multipleOf, nanoid, never, nonNull, nonNullish, notEmpty, number, object, oneOf, parseBigint, parseBoolean, parseJSON, parseNumber, safeInteger, size, startsWith, string, stringifyJSON, symbol, toBigint, toNumber, toSafeNumber, toString, ulid, unknown, uuid } from '../validation'

// Every bound leaf runs through a direct runtime and returns an incoming
// failure unchanged; each test below then checks its own exact results.
function assertBoundLeaves(steps: readonly { definition: Definition, run: (...args: never[]) => unknown }[]) {
	const incoming: Result<never, unknown> = failure([{ path: [], cause: { code: 'earlier' } }])
	for (const step of steps) {
		assert.equal(typeof getDirectRuntime(step.definition), 'function', step.definition.operation)
		assert.equal(Reflect.apply(step.run, step, [incoming]), incoming)
	}
}

it('closed primitive leaves run directly and keep their Results inside an object', () => {
	assertBoundLeaves([bigint(), boolean(), never(), symbol(), unknown()])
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
	assertBoundLeaves(steps)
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
	assertBoundLeaves(steps)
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

it('closed format checks run directly and keep their exact failures', () => {
	const steps = [base64(), base64Url(), cuid2(), email(), emoji(), emoji('rgi'), hex(), hostname(), ip(), ip(6), isoDate(), isoDateTime(), isoTime(), jwtFormat(), mac(), nanoid(), ulid(), uuid()]
	assertBoundLeaves(steps)
	const v = createBuilder({ string, object, base64, base64Url, cuid2, email, emoji, hex, hostname, ip, isoDate, isoDateTime, isoTime, jwtFormat, mac, nanoid, ulid, uuid })
	const cases = [
		['base64', v.string()
			.base64(), 'AAAA', '-_-_', { value: '-_-_' }],
		['base64Url', v.string()
			.base64Url(), 'AAAA', '+/+/', { value: '+/+/' }],
		['cuid2', v.string()
			.cuid2(), 'tz4a98xxat96iws9zmbrgj3a', 'A1', { value: 'A1' }],
		['email', v.string()
			.email(), 'a@example.com', 'a@', { value: 'a@' }],
		['emoji', v.string()
			.emoji(), '😀', 'a', { value: 'a', mode: 'structural' }],
		['hex', v.string()
			.hex(), 'deadBEEF', 'xyz', { value: 'xyz' }],
		['hostname', v.string()
			.hostname(), 'example.com', 'a..b', { value: 'a..b' }],
		['ip', v.string()
			.ip(4), '127.0.0.1', '::1', { value: '::1', version: 4 }],
		['isoDate', v.string()
			.isoDate(), '2024-02-29', '2023-02-29', { value: '2023-02-29' }],
		['isoDateTime', v.string()
			.isoDateTime(), '2024-02-29T12:00:00Z', 'nope', { value: 'nope' }],
		['isoTime', v.string()
			.isoTime(), '12:00:00', '25:00:00', { value: '25:00:00' }],
		['jwtFormat', v.string()
			.jwtFormat(), 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2ln', 'a.b', { value: 'a.b' }],
		['mac', v.string()
			.mac(), '00:1A:2b:3C:4d:5E', '00:1A-2b:3C:4d:5E', { value: '00:1A-2b:3C:4d:5E' }],
		['nanoid', v.string()
			.nanoid(), 'V1StGXR8_Z5jdHi6B-myT', 'a b', { value: 'a b' }],
		['ulid', v.string()
			.ulid(), '01ARZ3NDEKTSV4RRFFQ69G5FAV', '81ARZ3NDEKTSV4RRFFQ69G5FAV', { value: '81ARZ3NDEKTSV4RRFFQ69G5FAV' }],
		['uuid', v.string()
			.uuid(), '123e4567-e89b-12d3-a456-426614174000', 'abc', { value: 'abc' }],
	] as const
	for (const [name, schema, valid, invalid, payload] of cases) {
		assert.deepEqual(schema.execute(valid), success(valid), name)
		const code = `not${name[0]!.toUpperCase()}${name.slice(1)}`
		assert.deepEqual(schema.execute(invalid), failure([{ path: [], cause: { code, payload } }]), name)
	}
	const record = v.object({
		id: v.string()
			.uuid(),
		at: v.string()
			.isoDateTime(),
		host: v.string()
			.ip(6),
	}, 'collect-all')
	const value = { id: '123e4567-e89b-12d3-a456-426614174000', at: '2024-02-29T12:00:00Z', host: '::1' }
	assert.deepEqual(record.execute(value), success(value))
	assert.deepEqual(record.execute({ id: 'x', at: 'y', host: '127.0.0.1' }), failure([
		{ path: ['id'], cause: { code: 'notUuid', payload: { value: 'x' } } },
		{ path: ['at'], cause: { code: 'notIsoDateTime', payload: { value: 'y' } } },
		{ path: ['host'], cause: { code: 'notIp', payload: { value: '127.0.0.1', version: 6 } } },
	]))
})

it('closed size, measurement, membership, instance and date checks run directly and keep their exact failures', () => {
	const steps = [maxSize(1), minSize(1), size(1), empty('length'), notEmpty('size'), has('a'), hasValue(1), includes('a'), includes('a', 1), blob(), file(), instance(Map), date()]
	assertBoundLeaves(steps)
	const v = createBuilder({ unknown, object, maxSize, minSize, size, empty, notEmpty, has, hasValue, includes, blob, file, instance, date })
	const schema = v.object({
		set: v.unknown()
			.instance(Set)
			.minSize(1)
			.maxSize(3)
			.size(2)
			.has('a')
			.hasValue(Number.NaN)
			.notEmpty('size'),
		list: v.unknown()
			.instance(Array)
			.includes('b', 1)
			.empty('length'),
		when: v.unknown()
			.date(),
	}, 'collect-all')
	const set = new Set(['a', Number.NaN])
	const when = new Date(0)
	const ok = schema.execute({ set, list: Object.assign([], { includes: () => true }), when })
	assert.equal(ok.ok, true)
	assert.equal((ok as { value: { set: unknown, when: unknown } }).value.set, set)
	assert.equal((ok as { value: { when: unknown } }).value.when, when)
	const bad = new Set(['x'])
	const list = ['b', 'c']
	const invalid = new Date(Number.NaN)
	assert.deepEqual(schema.execute({ set: bad, list, when: invalid }), failure([
		{ path: ['set'], cause: { code: 'notSize', payload: { value: bad, expected: 2, size: 1 } } },
		{ path: ['list'], cause: { code: 'notIncludes', payload: { value: list, expected: 'b', position: 1 } } },
		{ path: ['when'], cause: { code: 'invalidDate', payload: { value: invalid } } },
	]))
	assert.deepEqual(v.unknown()
		.instance(Map)
		.execute(bad), failure([{ path: [], cause: { code: 'notInstance', payload: { value: bad, expected: Map } } }]))
	assert.deepEqual(v.unknown()
		.date()
		.execute('2024-01-01'), failure([{ path: [], cause: { code: 'notDate', payload: { value: '2024-01-01' } } }]))
	assert.deepEqual(v.unknown()
		.blob()
		.execute({ size: 1 }), failure([{ path: [], cause: { code: 'notBlob', payload: { value: { size: 1 } } } }]))
	assert.deepEqual(v.unknown()
		.file()
		.execute(new Blob(['x'])), failure([{ path: [], cause: { code: 'notFile', payload: { value: new Blob(['x']) } } }]))
	const blobValue = new Blob(['ab'])
	assert.deepEqual(v.unknown()
		.blob()
		.minSize(3)
		.execute(blobValue), failure([{ path: [], cause: { code: 'notMinSize', payload: { value: blobValue, minimum: 3, size: 2 } } }]))
	const map = new Map([[1, 'a']])
	assert.deepEqual(v.unknown()
		.instance(Map)
		.maxSize(0)
		.execute(map), failure([{ path: [], cause: { code: 'notMaxSize', payload: { value: map, maximum: 0, size: 1 } } }]))
	assert.deepEqual(v.unknown()
		.instance(Map)
		.has(2)
		.execute(map), failure([{ path: [], cause: { code: 'notHas', payload: { value: map, expected: 2 } } }]))
	assert.deepEqual(v.unknown()
		.instance(Map)
		.hasValue('b')
		.execute(map), failure([{ path: [], cause: { code: 'notHasValue', payload: { value: map, expected: 'b' } } }]))
	assert.deepEqual(v.unknown()
		.instance(Map)
		.empty('size')
		.execute(map), failure([{ path: [], cause: { code: 'notEmpty', payload: { value: map, property: 'size', observed: 1 } } }]))
	assert.deepEqual(v.unknown()
		.instance(Array)
		.notEmpty('length')
		.execute([]), failure([{ path: [], cause: { code: 'notNonEmpty', payload: { value: [], property: 'length', observed: 0 } } }]))
	assert.deepEqual(v.unknown()
		.instance(Array)
		.includes('z')
		.execute(list), failure([{ path: [], cause: { code: 'notIncludes', payload: { value: list, expected: 'z', position: undefined } } }]))
	assert.deepEqual(v.unknown()
		.date()
		.execute(when), success(when))
})

function single(result: unknown) {
	const { ok, error } = result as { ok: boolean, error: readonly { path: readonly unknown[], cause: { code: string, payload: Record<string, unknown> } }[] }
	assert.equal(ok, false)
	assert.equal(error.length, 1)
	assert.deepEqual(error[0]!.path, [])
	return error[0]!.cause
}

it('closed conversion, JSON and oneOf steps run directly and keep their exact outputs and failures', () => {
	const steps = [parseBigint(), parseBoolean(), parseNumber(), toBigint(), toNumber(), toSafeNumber(), toString(), toString(16), json(), parseJSON(), stringifyJSON(), oneOf('a', 1)]
	assertBoundLeaves(steps)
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
