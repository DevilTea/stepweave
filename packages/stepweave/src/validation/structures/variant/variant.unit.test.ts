import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, failure, success } from '../../../index'
import { literal, number, object, string, union } from '../../../validation'
import { variant } from './variant'

const v = createBuilder({ variant, object, literal, number, string, union })
it('indexes all primitive tags by Object.is and executes exactly one child with the original object', () => {
	const sym = Symbol('tag')
	const effects: { label: string, value: unknown }[] = []
	const branch = (label: string) => createBuilder()
		.transform((value) => {
			effects.push({ label, value })
			return label
		})
	const pairs = [[1, 'number'], ['1', 'string'], [false, 'false'], [true, 'true'], [null, 'null'], [undefined, 'undefined'], [NaN, 'nan'], [-0, 'negative'], [0, 'positive'], [1n, 'bigint'], [sym, 'symbol']] as const
	const schema = v.variant('tag', [pairs[0][0], branch(pairs[0][1])], ...pairs.slice(1)
		.map(([tag, label]) => [tag, branch(label)] as const))
	for (const [tag, label] of pairs) {
		const input = { tag }
		assert.deepEqual(schema.execute(input), success(label))
		assert.equal(effects.at(-1)!.value, input)
	}
	assert.deepEqual(effects.map(effect => effect.label), pairs.map(pair => pair[1]))
	assert.equal(schema.execute({ tag: Symbol('tag') }).ok, false)
	assert.equal(schema.execute({ tag: {} }).ok, false)
	assert.equal(effects.length, pairs.length)
})
it('distinguishes missing and undefined, canonicalizes property keys, and reads dispatch getter once', () => {
	const identity = createBuilder()
		.transform(value => value)
	const schema = v.variant(2, [undefined, identity], [1, identity])
	assert.deepEqual(schema.execute(Object.create({ 2: undefined })), failure([{ path: ['2'], cause: { code: 'missingKey', payload: { key: '2' } } }]))
	const own = Object.defineProperty({}, '2', { value: undefined })
	assert.deepEqual(schema.execute(own), success(own))
	let reads = 0
	const getter = { get 2() {
		reads++
		return 1
	} }
	assert.deepEqual(schema.execute(getter), success(getter))
	assert.equal(reads, 1)
	const invalid = { 2: '1' }
	const result = schema.execute(invalid)
	assert.deepEqual(result, failure([{ path: ['2'], cause: { code: 'invalidDiscriminator', payload: { value: invalid, discriminator: '2', received: '1', expected: [undefined, 1] } } }]))
	assert(!result.ok && result.error[0].cause.code === 'invalidDiscriminator')
	assert(Object.isFrozen(result.error[0].cause.payload.expected))
	assert.deepEqual(schema.execute(null), failure([{ path: [], cause: { code: 'notObject', payload: { value: null } } }]))
	assert.equal(schema.execute([]).ok, false)
	const symbol = Symbol('key')
	assert.deepEqual(v.variant(symbol, [1, identity])
		.execute({ [symbol]: 1 }), success({ [symbol]: 1 }))
})
it('preserves child paths and prepends variant provenance to existing branch provenance', () => {
	const schema = v.object({ event: v.variant('kind', ['a', v.object({ name: v.union([v.string(), v.number()]) })], ['b', v.object({ count: v.number() })]) })
	assert.deepEqual(schema.execute({ event: { kind: 'a', name: false } }), failure([
		{ path: ['event', 'name'], cause: { code: 'notText', payload: { value: false } }, provenance: [{ kind: 'variant', discriminator: 'kind', discriminatorValue: 'a', branchIndex: 0 }, { kind: 'union', branchIndex: 0 }] },
		{ path: ['event', 'name'], cause: { code: 'notNumber', payload: { value: false } }, provenance: [{ kind: 'variant', discriminator: 'kind', discriminatorValue: 'a', branchIndex: 0 }, { kind: 'union', branchIndex: 1 }] },
	]))
	assert.deepEqual(schema.execute({ event: { kind: 'b', count: 'bad' } }), failure([{ path: ['event', 'count'], cause: { code: 'notNumber', payload: { value: 'bad' } }, provenance: [{ kind: 'variant', discriminator: 'kind', discriminatorValue: 'b', branchIndex: 1 }] }]))
	const missing = schema.execute({ event: {} })
	assert.deepEqual(missing, failure([{ path: ['event', 'kind'], cause: { code: 'missingKey', payload: { key: 'kind' } } }]))
})
it('snapshots each dense pair once and uses stable Definition child roles', () => {
	const a = createBuilder()
		.transform(() => 'a')
	const b = createBuilder()
		.transform(() => 'b')
	const pair: [string, typeof a] = ['before', a]
	let reads = 0
	Object.defineProperty(pair, 1, { configurable: true, get() {
		reads++
		return a
	} })
	const step = variant('kind', pair, ['b', b])
	assert.equal(reads, 1)
	assert(Object.isFrozen(step.definition.params))
	assert(Object.isFrozen(step.definition.params[1]))
	assert.notEqual(step.definition.params[1], pair)
	assert.deepEqual(step.definition.children.map(child => child.role), ['0', '1'])
	pair[0] = 'after'
	Object.defineProperty(pair, 1, { value: b })
	assert.deepEqual(step.run(success({ kind: 'before' })), success('a'))
	assert.deepEqual(step.run(success({ kind: 'b' })), success('b'))
	assert.equal(step.run(success({ kind: 'after' })).ok, false)
	assert.equal(reads, 1)
})
it('rejects malformed keys, pairs, duplicate tags and unowned or async children at configuration', () => {
	const configure = variant as (...args: unknown[]) => unknown
	const child = createBuilder()
		.transform(() => 1)
	const sparse: unknown[] = []
	sparse.length = 2
	for (const args of [[], ['kind'], [{}, ['a', child]], ['kind', ['a']], ['kind', ['a', child, 1]], ['kind', [{}, child]], ['kind', ['a', {}]], ['kind', sparse], ['kind', ['a', child], ['a', child]], ['kind', [NaN, child], [NaN, child]], ['kind', ['a', createBuilder()
		.async()
		.transform(() => 1)]]])
		assert.throws(() => configure(...args), TypeError)
})
