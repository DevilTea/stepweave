import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, success } from '../../../index'
import { refineAsync } from './refineAsync'

it('awaits thenables and preserves exact identity; rejects invalid results', async () => {
	const value = { id: 1 }
	const predicate = (v: typeof value) => Promise.resolve(v.id > 0)
	const step = refineAsync(predicate)
	const result = await step.run(success(value))
	assert.ok(result.ok && result.value === value)
	assert.equal(step.definition.params[0], predicate)
	assert.deepEqual(step.definition.failures, ['predicateFailed'])
	assert.equal(step.definition.mode, 'async')
	assert.throws(() => refineAsync(null as unknown as typeof predicate), TypeError)
	await assert.rejects(refineAsync((async () => 1) as unknown as typeof predicate)
		.run(success(value)), TypeError)
	assert.deepEqual(await createBuilder({ refineAsync })
		.async()
		.input<number>()
		.refineAsync(n => n > 0)
		.execute(2), success(2))
})
