import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, failure, success } from '../../index'
import { getDirectRuntime } from '../../internal/core'
import { base64, base64Url, cuid2, email, emoji, hex, hostname, ip, isoDate, isoDateTime, isoTime, jwtFormat, mac, nanoid, object, string, ulid, uuid } from '../../validation'

it('closed format checks run directly and keep their exact failures', () => {
	const steps = [base64(), base64Url(), cuid2(), email(), emoji(), emoji('rgi'), hex(), hostname(), ip(), ip(6), isoDate(), isoDateTime(), isoTime(), jwtFormat(), mac(), nanoid(), ulid(), uuid()]
	for (const step of steps)
		assert.equal(typeof getDirectRuntime(step.definition), 'function', step.definition.operation)
	const incoming = failure([{ path: [], cause: { code: 'earlier' } }])
	for (const step of steps)
		assert.equal(Reflect.apply(step.run, step, [incoming]), incoming)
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
