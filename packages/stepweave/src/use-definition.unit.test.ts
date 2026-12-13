import { expect, it } from 'vitest'
import { createBuilder } from './index'
import { oneOf, string, unknown } from './validation'

const v = createBuilder({ oneOf, string, unknown })
const shape = ['boundary', 'operation', 'mode', 'channel', 'retainFailure', 'failureInventory', 'failures', 'failurePolicy', 'params', 'children']

it('a nested Pipeline Definition keeps its key order with and without evidence', () => {
	const withEvidence = v.string()
		.oneOf('a', 'b')
	const plain = v.input()
	expect(withEvidence.definition.steps.at(-1)!.evidence)
		.toBeDefined()
	expect(Reflect.ownKeys(withEvidence.asStep().definition))
		.toEqual(['evidence', ...shape])
	expect(Reflect.ownKeys(plain.asStep().definition))
		.toEqual(shape)
	const d = withEvidence.asStep().definition
	expect(d.evidence)
		.toBe(withEvidence.definition.steps.at(-1)!.evidence)
	expect(d)
		.toMatchObject({ operation: 'use', mode: 'sync', channel: 'success', retainFailure: false, failureInventory: 'declared', failures: [], failurePolicy: 'forward', params: [] })
	expect(d.children)
		.toEqual([{ role: 'pipeline', definition: withEvidence.definition }])
	expect(d.children[0]!.definition)
		.toBe(withEvidence.definition)
})

it('each asStep call builds its own frozen Definition parts', () => {
	const p = v.string()
		.oneOf('a', 'b')
	const a = p.asStep().definition
	const b = p.asStep().definition
	for (const d of [a, b]) {
		expect(Object.isFrozen(d))
			.toBe(true)
		expect(Object.isFrozen(d.failures))
			.toBe(true)
		expect(Object.isFrozen(d.params))
			.toBe(true)
		expect(Object.isFrozen(d.children))
			.toBe(true)
		expect(Object.isFrozen(d.children[0]))
			.toBe(true)
	}
	expect(a).not.toBe(b)
	expect(a.failures).not.toBe(b.failures)
	expect(a.params).not.toBe(b.params)
	expect(a.children).not.toBe(b.children)
	expect(a.children[0]).not.toBe(b.children[0])
	expect(a.failures).not.toBe(a.params)
})
