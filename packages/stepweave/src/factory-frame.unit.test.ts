import type { Step } from './index'
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { defineStepFactory, success } from './index'

it('accepts any Step configured in the current invocation, but rejects stale or copied Steps', () => {
	let stale: Step<unknown, number, never>
	let escaped: () => Step<unknown, number, never>
	const make = defineStepFactory('choices', { mode: 'sync' })
		.description('Select a configured Step')
		.contract<{ input: unknown, output: number, params: [choice: number] }>()
		.implement(({ step }) => (choice) => {
			escaped = () => step(({ success }) => success(99))
			if (choice === -1)
				return stale
			const first = step(({ success }) => success(0))
			const second = step(({ success }) => success(1))
			const third = step(({ success }) => success(2))
			stale = first
			if (choice === 3)
				return { ...first }
			return [first, second, third][choice]!
		})
		.build()
	for (const choice of [0, 1, 2]) {
		const result = make(choice)
		assert.deepEqual(result.run(success(undefined)), success(choice))
		assert.deepEqual(result.definition.params, [choice])
		assert.ok(Object.isFrozen(result))
	}
	assert.throws(() => make(-1), /foreign configured Step/)
	assert.throws(() => make(3), /foreign configured Step/)
	assert.throws(() => escaped!(), /outside configuration/)
})

it('keeps reentrant configuration frames isolated, including reentry during Step configuration', () => {
	let call: (kind: string) => Step<unknown, number, never>
	let outer: Step<unknown, number, never>
	let inner: Step<unknown, number, never>
	let escaped: () => Step<unknown, number, never>
	const make = defineStepFactory('reentry', { mode: 'sync' })
		.description('Reenter configuration')
		.contract<{ input: unknown, output: number, params: [kind: string] }>()
		.implement(({ step }) => (kind) => {
			escaped = () => step(({ success }) => success(0))
			if (kind === 'inner-foreign')
				return outer
			if (kind === 'throws')
				throw new Error('configuration failure')
			if (kind === 'inner')
				return step(({ success }) => success(1))
			outer = step(({ success }) => success(2))
			const execute = () => success(3)
			Object.defineProperty(execute, 'projectOwn', { get() {
				inner = call('inner')
				assert.throws(() => call('inner-foreign'), /foreign configured Step/)
				assert.throws(() => call('throws'), /configuration failure/)
				return undefined
			} })
			const last = step(execute)
			assert.deepEqual(inner!.definition.params, ['inner'])
			assert.deepEqual(last.definition.params, [kind])
			assert.deepEqual(outer.definition.params, [kind])
			if (kind === 'outer-foreign')
				return inner!
			return kind === 'outer-first' ? outer : last
		})
		.build()
	call = make
	assert.deepEqual(make('outer-first')
		.run(success(undefined)), success(2))
	assert.deepEqual(make('outer-last')
		.run(success(undefined)), success(3))
	assert.throws(() => make('outer-foreign'), /foreign configured Step/)
	assert.throws(() => make('throws'), /configuration failure/)
	assert.throws(() => escaped!(), /outside configuration/)
	assert.deepEqual(make('inner')
		.run(success(undefined)), success(1))
})
