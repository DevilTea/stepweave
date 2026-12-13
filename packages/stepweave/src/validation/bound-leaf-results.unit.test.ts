import type { Definition, Result } from '../index'
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { failure, success } from '../index'
import { getDirectRuntime } from '../internal/core'
import { trim } from '../steps'
import { atLeast, atMost, base64, base64Url, bigint, blob, boolean, cuid2, date, defined, email, emoji, empty, endsWith, file, finite, greaterThan, has, hasValue, hex, hostname, includes, instance, integer, ip, isNaN, isoDate, isoDateTime, isoTime, json, jwtFormat, length, lessThan, literal, mac, maxLength, maxSize, minLength, minSize, multipleOf, nanoid, never, nonNull, nonNullish, notEmpty, number, oneOf, parseBigint, parseBoolean, parseJSON, parseNumber, safeInteger, size, startsWith, string, stringifyJSON, symbol, toBigint, toNumber, toSafeNumber, toString, ulid, unknown, uuid } from '../validation'

// Round 62: bound leaves no longer verify their Result on every call. Their
// kernels promise one fresh, well-formed Result per call, so this test checks
// that promise directly with its own oracle (it does not call verifyResult or
// any other runtime check) over every built-in factory that binds its helpers.

interface Leaf { readonly definition: Definition, readonly run: (...args: never[]) => unknown }

const leaves: readonly Leaf[] = [
	// primitives
	bigint(),
	boolean(),
	never(),
	symbol(),
	unknown(),
	string(),
	number(),
	defined(),
	nonNull(),
	nonNullish(),
	literal('a'),
	oneOf('a', 1),
	// numeric and length
	maxLength(2),
	minLength(1),
	length(2),
	atLeast(1),
	atMost(1),
	greaterThan(1),
	lessThan(1),
	integer(),
	finite(),
	safeInteger(),
	multipleOf(0.1),
	isNaN(),
	// text
	startsWith('a'),
	endsWith('z', 2),
	// formats
	base64(),
	base64Url(),
	cuid2(),
	email(),
	emoji(),
	emoji('rgi'),
	hex(),
	hostname(),
	ip(),
	ip(6),
	isoDate(),
	isoDateTime(),
	isoTime(),
	jwtFormat(),
	mac(),
	nanoid(),
	ulid(),
	uuid(),
	// size, membership and instances
	maxSize(1),
	minSize(1),
	size(1),
	empty('length'),
	notEmpty('size'),
	has('a'),
	hasValue(1),
	includes('a'),
	includes('a', 1),
	blob(),
	file(),
	instance(Map),
	date(),
	// conversion and JSON
	parseBigint(),
	parseBoolean(),
	parseNumber(),
	toBigint(),
	toNumber(),
	toSafeNumber(),
	toString(),
	toString(16),
	json(),
	parseJSON(),
	stringifyJSON(),
	// steps
	trim(),
] as unknown as readonly Leaf[]

// Each factory that calls bindInternalLeafHelpers, by operation name.
const boundOperations = ['atLeast', 'atMost', 'base64', 'base64Url', 'bigint', 'blob', 'boolean', 'cuid2', 'date', 'defined', 'email', 'emoji', 'empty', 'endsWith', 'file', 'finite', 'greaterThan', 'has', 'hasValue', 'hex', 'hostname', 'includes', 'instance', 'integer', 'ip', 'isNaN', 'isoDate', 'isoDateTime', 'isoTime', 'json', 'jwtFormat', 'length', 'lessThan', 'literal', 'mac', 'maxLength', 'maxSize', 'minLength', 'minSize', 'multipleOf', 'nanoid', 'never', 'nonNull', 'nonNullish', 'notEmpty', 'number', 'oneOf', 'parseBigint', 'parseBoolean', 'parseJSON', 'parseNumber', 'safeInteger', 'size', 'startsWith', 'string', 'stringifyJSON', 'symbol', 'toBigint', 'toNumber', 'toSafeNumber', 'toString', 'trim', 'ulid', 'unknown', 'uuid']

function inputs(): unknown[] {
	const cyclic: Record<string, unknown> = {}
	cyclic.self = cyclic
	return [
		undefined,
		null,
		true,
		false,
		0,
		-0,
		1,
		2,
		1.5,
		0.3,
		-1,
		NaN,
		Infinity,
		2 ** 53,
		10n,
		-1n,
		'',
		'a',
		'z',
		'az',
		'abc',
		' a ',
		'1',
		'1.5',
		'10',
		'true',
		'false',
		'x1',
		'{"a":1}',
		'[1',
		'null',
		'2024-01-01',
		'2024-01-01T00:00:00Z',
		'12:30:00',
		'a@b.co',
		'00:1A:2B:3C:4D:5E',
		'127.0.0.1',
		'::1',
		'example.com',
		'01ARZ3NDEKTSV4RRFFQ69G5FAV',
		'123e4567-e89b-12d3-a456-426614174000',
		'YWJj',
		'eyJhbGciOiJIUzI1NiJ9.e30.x',
		'ff',
		'😀',
		Symbol('s'),
		{},
		{ a: 1 },
		[],
		['a'],
		[1, 2, 3],
		new Map([['a', 1]]),
		new Set(['a']),
		new Date(0),
		new Date(Number.NaN),
		new Blob(['x']),
		new File(['x'], 'f.txt'),
		() => 1,
		Object.create(null),
		cyclic,
	]
}

function assertResultShape(leaf: Leaf, result: unknown, label: string) {
	assert(typeof result === 'object' && result !== null, label)
	assert.equal(Object.getPrototypeOf(result), Object.prototype, label)
	const keys = Reflect.ownKeys(result)
	const ok = (result as { ok?: unknown }).ok
	assert.equal(typeof ok, 'boolean', label)
	assert.deepEqual(keys, ok ? ['ok', 'value'] : ['ok', 'error'], label)
	if (ok)
		return
	const codes = leaf.definition.failures ?? []
	const error = (result as { error: unknown }).error
	if (leaf.definition.failurePolicy === 'own') {
		assert(codes.includes((error as { code: string }).code), label)
		return
	}
	assert(Array.isArray(error) && error.length > 0, label)
	for (const item of error as { path: unknown, cause: { code: string } }[]) {
		assert(Array.isArray(item.path), label)
		assert(codes.includes(item.cause.code), label)
	}
}

it('covers every built-in factory that binds its leaf helpers', () => {
	const operations = new Set(leaves.map(leaf => leaf.definition.operation))
	assert.deepEqual([...operations].sort(), [...boundOperations].sort())
	for (const leaf of leaves)
		assert.equal(typeof getDirectRuntime(leaf.definition), 'function', leaf.definition.operation)
})

it('returns one fresh, well-formed Result per call from every bound leaf', () => {
	const incoming: Result<never, unknown> = failure([{ path: [], cause: { code: 'earlier' } }])
	for (const leaf of leaves) {
		const run = (r: Result<unknown, unknown>) => Reflect.apply(leaf.run, leaf, [r]) as unknown
		const direct = getDirectRuntime(leaf.definition)!
		assert.equal(run(incoming), incoming)
		let results = 0
		for (const value of inputs()) {
			const label = `${leaf.definition.operation}(${leaf.definition.params.map(String)
				.join(', ')}) on ${typeof value === 'symbol' ? 'symbol' : String(Object.prototype.toString.call(value))}`
			const fresh = success(value)
			let first: unknown
			try {
				first = run(fresh)
			}
			catch (error) {
				// A typed leaf may throw on input outside its declared contract;
				// it must then throw a TypeError, never return a bad Result.
				assert(error instanceof TypeError, label)
				assert.throws(() => direct(value), TypeError, label)
				continue
			}
			results++
			assertResultShape(leaf, first, label)
			assert.notEqual(first, fresh, label)
			const second = run(success(value))
			const viaDirect = direct(value)
			assert.notEqual(second, first, label)
			assert.notEqual(viaDirect, first, label)
			assert.deepEqual(second, first, label)
			assert.deepEqual(viaDirect, first, label)
		}
		assert(results > 0, leaf.definition.operation)
	}
})
