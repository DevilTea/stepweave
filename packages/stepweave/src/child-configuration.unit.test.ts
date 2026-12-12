import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, defineStepFactory, success } from './index'

it('snapshots only enumerable own child roles, in key order, with a single getter read', () => {
	const role = Symbol('symbolic')
	const child = createBuilder()
		.input<number>()
		.transform(value => value + 1)
		.asStep()
	const other = createBuilder()
		.input<number>()
		.transform(value => value + 10)
		.asStep()
	const reads: PropertyKey[] = []
	const shape = Object.create({ get inherited() {
		throw new Error('inherited child')
	} }) as { 2: typeof child, 1: typeof child, __proto__: typeof child, [role]: typeof child }
	for (const key of ['2', '__proto__', role, '1']) {
		Object.defineProperty(shape, key, {
			enumerable: true,
			configurable: true,
			get() {
				reads.push(key)
				return child
			},
		})
	}
	Object.defineProperty(shape, 'hidden', { get() {
		throw new Error('hidden child')
	} })
	let containerReads = 0
	const parent = defineStepFactory('ordered-child-roles', { mode: 'sync' })
		.description('Snapshot children')
		.contract<{ input: number, output: number, children: typeof shape }>()
		.implement(({ step }) => () => step({
			get children() {
				containerReads++
				return shape
			},
			execute: ({ value, children, success }) => {
				assert.deepEqual(Reflect.ownKeys(children), ['1', '2', '__proto__', role])
				assert(Object.isFrozen(children))
				assert.equal(Object.getPrototypeOf(children), Object.prototype)
				let output = value
				for (const key of ['1', '2', '__proto__', role] as const) {
					const result = children[key](output)
					assert(result.ok)
					output = result.value
				}
				return success(output)
			},
		}))
		.build()
	const configured = parent()
	assert.equal(containerReads, 1)
	assert.deepEqual(reads, ['1', '2', '__proto__', role])
	assert.deepEqual(configured.definition.children.map(c => c.role), reads)
	assert(configured.definition.children.every(c => c.definition === child.definition))
	assert(Object.isFrozen(configured.definition.children))
	assert(configured.definition.children.every(Object.isFrozen))
	Object.defineProperty(shape, '1', { value: other, enumerable: true })
	assert.deepEqual(configured.run(success(0)), success(4))
	assert.equal(containerReads, 1)
	assert.deepEqual(reads, ['1', '2', '__proto__', role])
	const next = parent()
	assert.deepEqual(next.run(success(0)), success(13))
	assert.notEqual(next.definition.children, configured.definition.children)
	assert.equal(next.definition.children[0]!.definition, other.definition)
})

it('keeps empty public Definition children and execution handles fresh and frozen', () => {
	const handles: object[] = []
	const make = defineStepFactory('empty-child-roles', { mode: 'sync' })
		.description('No children')
		.contract<{ input: number, output: number }>()
		.implement(({ step }) => () => step(({ value, children, success }) => {
			handles.push(children)
			assert(Object.isFrozen(children))
			assert.deepEqual(Reflect.ownKeys(children), [])
			return success(value)
		}))
		.build()
	const a = make()
	const b = make()
	assert.notEqual(a.definition.children, b.definition.children)
	assert.deepEqual(a.definition.children, [])
	assert(Object.isFrozen(a.definition.children))
	assert.deepEqual(a.run(success(1)), success(1))
	assert.deepEqual(a.run(success(2)), success(2))
	assert.deepEqual(b.run(success(3)), success(3))
	assert.equal(new Set(handles).size, 3)
})

it('reads absent, null and empty children once and builds the same leaf Step', () => {
	for (const source of [undefined, null, {}]) {
		let reads = 0
		const make = defineStepFactory('read-children-once', { mode: 'sync' })
			.description('Children read once')
			.contract<{ input: number, output: number }>()
			.implement(({ step }) => () => step({
				execute: ({ value, children, success }: { value: number, children: object, success: (value: number) => unknown }) => {
					assert.deepEqual(Reflect.ownKeys(children), [])
					return success(value + 1)
				},
				get children() {
					reads++
					return source
				},
			} as never))
			.build()
		const configured = make()
		assert.equal(reads, 1)
		assert.deepEqual(configured.definition.children, [])
		assert(Object.isFrozen(configured.definition.children))
		assert.deepEqual(configured.run(success(1)), success(2))
		assert.equal(reads, 1)
	}
})

it('turns Pipeline children into Steps without changing role keys or order', () => {
	const role = Symbol('symbolic')
	const add = (amount: number) => createBuilder()
		.input<number>()
		.transform(value => value + amount)
	const pipelines = { 2: add(2), ['__proto__']: add(3), [role]: add(4), 1: add(1) }
	type Child = ReturnType<ReturnType<typeof add>['asStep']>
	const shape = {} as typeof pipelines
	for (const key of ['2', '__proto__', role, '1'] as const)
		Object.defineProperty(shape, key, { value: pipelines[key as '2'], enumerable: true, configurable: true, writable: true })
	const parent = defineStepFactory('pipeline-child-roles', { mode: 'sync' })
		.description('Wrap Pipeline children')
		.contract<{ input: number, output: number, children: { 2: Child, __proto__: Child, [role]: Child, 1: Child } }>()
		.implement(({ step }) => () => step({
			// Pipelines are accepted at run time and wrapped with asStep.
			children: shape as unknown as { 2: Child, __proto__: Child, [role]: Child, 1: Child },
			execute: ({ value, children, success }) => {
				assert.deepEqual(Reflect.ownKeys(children), ['1', '2', '__proto__', role])
				assert(Object.isFrozen(children))
				assert.equal(Object.getPrototypeOf(children), Object.prototype)
				let output = value
				for (const key of ['1', '2', '__proto__', role] as const) {
					const result = children[key](output)
					assert(result.ok)
					output = result.value * 10
				}
				return success(output)
			},
		}))
		.build()
	const configured = parent()
	assert.deepEqual(configured.definition.children.map(c => c.role), ['1', '2', '__proto__', role])
	for (const [index, key] of (['1', '2', '__proto__', role] as const).entries()) {
		const wrapped = configured.definition.children[index]!.definition
		assert(!('steps' in wrapped))
		assert.equal(wrapped.operation, 'use')
		assert.equal(wrapped.children[0]!.definition, shape[key as '1'].definition)
	}
	assert.deepEqual(configured.run(success(0)), success(12340))
	assert.equal(Object.getPrototypeOf(shape), Object.prototype)
	assert.equal(Object.isFrozen(shape), false)
})
