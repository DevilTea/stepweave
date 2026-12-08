import assert from 'node:assert/strict'
import fc from 'fast-check'
import { it } from 'vitest'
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
