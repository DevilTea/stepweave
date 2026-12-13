import assert from 'node:assert/strict'
import fc from 'fast-check'
import { it } from 'vitest'
import { failure, success } from './index'
import { array, object, string } from './validation'
import { flattenIssues, issue, prependBranch, prependPath } from './validation-authoring'

it('preserves ordered causes, independently prefixes paths and branch provenance without mutation', () => {
	fc.assert(fc.property(
		fc.array(fc.integer(), { minLength: 1, maxLength: 20 }),
		fc.array(fc.oneof(fc.string(), fc.integer()), { maxLength: 10 }),
		fc.array(fc.nat(), { maxLength: 10 }),
		(causes, path, branches) => {
			const [first, ...rest] = causes.map(cause => issue(cause))
			assert(first)
			const original = flattenIssues([first, ...rest])
			const withPath = path.reduceRight((issues, key) => prependPath(key, issues), original)
			const projected = branches.reduceRight((issues, index) => prependBranch(index, issues), withPath)
			assert.deepEqual(projected, causes.map(cause => ({
				cause,
				path,
				...(branches.length ? { provenance: branches.map(branchIndex => ({ kind: 'union', branchIndex })) } : {}),
			})))
			assert.deepEqual(original, causes.map(cause => ({ path: [], cause })))
		},
	), { seed: 20261208, numRuns: 200 })
})

it('prefixes a single frozen issue without changing the cause or provenance', () => {
	const cause = { code: 'invalid' }
	const provenance = [{ kind: 'record-key' }] as const
	const first = Object.freeze({ path: Object.freeze(['original']), cause, provenance })
	const original = Object.freeze([first] as const)
	const result = prependPath('outer', original)
	assert.notEqual(result, original)
	assert.notEqual(result[0], first)
	assert.deepEqual(result, [{ path: ['outer', 'original'], cause, provenance }])
	assert.equal(result[0].cause, cause)
	assert.equal(result[0].provenance, provenance)
	assert.deepEqual(first.path, ['original'])

	// A caller-provided Issues array may have a custom iterator. A one-slot
	// array still projects both issues when the iterator yields two.
	const custom = [first] as [typeof first]
	Object.defineProperty(custom, Symbol.iterator, { * value() {
		yield first
		yield first
	} })
	assert.deepEqual(prependPath('outer', custom), [result[0], result[0]])
})

it('takes the issue count from the iterator and returns a fresh list each call', () => {
	const first = { path: [] as PropertyKey[], cause: 'a' }
	const second = { path: [] as PropertyKey[], cause: 'b' }
	// Two slots, but the iterator yields only the first issue.
	const shorter = [first, second] as [typeof first, typeof second]
	Object.defineProperty(shorter, Symbol.iterator, { * value() {
		yield first
	} })
	assert.deepEqual(prependPath('k', shorter), [{ path: ['k'], cause: 'a' }])
	const single = [first] as const
	const one = prependPath(0, single)
	const two = prependPath(0, single)
	assert.notEqual(one, two)
	assert.notEqual(one[0], two[0])
	assert.deepEqual(one, [{ path: [0], cause: 'a' }])
	assert.deepEqual(prependPath(1, [first, second, first]), [{ path: [1], cause: 'a' }, { path: [1], cause: 'b' }, { path: [1], cause: 'a' }])
})

it('preserves multiple ordered issues when one projected child group fails', () => {
	const invalid = { invalid: true }
	const schema = object({
		items: array(object({ left: string(), right: string() }, 'collect-all'), 'collect-all'),
		tail: string(),
	}, 'collect-all')
	const result = schema.run(success({ items: [{ left: invalid, right: 2 }], tail: 'ok' }))
	assert.deepEqual(result, failure([
		{ path: ['items', 0, 'left'], cause: { code: 'notText', payload: { value: invalid } } },
		{ path: ['items', 0, 'right'], cause: { code: 'notText', payload: { value: 2 } } },
	]))
	assert.ok(!result.ok && result.error[0].cause.code === 'notText')
	assert.equal(result.error[0].cause.payload.value, invalid)
})
