import assert from 'node:assert/strict'
import { it } from 'vitest'
import { defineStepFactory, success } from './index'
import { minLength, string } from './validation'

it('retains the exact public own-key order and immutable definition descriptors', () => {
	const a = string()
	const b = string()
	const keys = ['operation', 'description', 'mode', 'channel', 'retainFailure', 'failureInventory', 'failures', 'failureDocs', 'failurePolicy', 'params', 'children']
	assert.deepEqual(Reflect.ownKeys(a.definition), keys)
	assert.notEqual(a.definition, b.definition)
	assert.notEqual(a.definition.params, b.definition.params)
	assert.notEqual(a.definition.children, b.definition.children)
	assert.equal(Object.getPrototypeOf(a.definition), Object.prototype)
	for (const key of keys) {
		const descriptor = Object.getOwnPropertyDescriptor(a.definition, key)!
		assert.equal(descriptor.enumerable, true)
		assert.equal(descriptor.configurable, false)
		assert.equal(descriptor.writable, false)
	}
	assert.deepEqual(Reflect.ownKeys(minLength(2).definition), [...keys.slice(0, 9), 'dependent', ...keys.slice(9)])
})

it('preserves the evidence getter and freeze behavior, including a changing getter', () => {
	const first = { kind: 'example' } as const
	const second = { kind: 'example' } as const
	let reads = 0
	const make = defineStepFactory('evidence-getter', { mode: 'sync' })
		.description('Evidence getter')
		.contract<{ input: unknown, output: string, evidence: { readonly kind: 'example' } }>()
		.implement(({ step }) => () => step({
			get evidence() {
				reads++
				return reads === 1 ? first : second
			},
			execute: ({ success }) => success('text'),
		}))
		.build()
	const configured = make()
	assert.equal(reads, 2)
	assert.equal(configured.definition.evidence, second)
	assert.equal(Object.isFrozen(first), false)
	assert.equal(Object.isFrozen(second), true)
	assert.equal(Reflect.ownKeys(configured.definition)[0], 'evidence')
	assert.deepEqual(configured.run(success(undefined)), success('text'))
})
