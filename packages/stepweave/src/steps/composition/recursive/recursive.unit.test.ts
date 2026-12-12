import type { Definition, ErrorOf, Input, Output, Pipeline, PipelineDefinition, Step } from '../../../index'
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, defineStepFactory, failure, success } from '../../../index'
import { array, number, object, string, unknown } from '../../../validation'
import { recursive } from './recursive'

interface Tree { name: string, children: Tree[] }
type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
const v = createBuilder({ recursive, array, object, string, number, unknown })
const _local = v.object({ name: v.string(), children: v.array(v.unknown()) })
type TreeError = ErrorOf<typeof _local>
const leaf: Tree = { name: 'leaf', children: [] }

it('builds once, preserves declared types, and projects nested child errors', () => {
	let builds = 0
	const tree = v.recursive<Tree, TreeError>((self) => {
		builds++
		return v.object({ name: v.string(), children: v.array(self) })
	})
	type _I = Check<Eq<Input<typeof tree>, unknown>>
	type _O = Check<Eq<Output<typeof tree>, Tree>>
	type _E = Check<Eq<ErrorOf<typeof tree>, TreeError>>
	const input = { name: 'root', children: [leaf, leaf] }
	const result = tree.execute(input)
	assert.deepEqual(result, success(input))
	assert.ok(result.ok && result.value.children[0] !== result.value.children[1])
	assert.deepEqual(tree.execute({ name: 'root', children: [{ name: 1, children: [] }] }), failure([{ path: ['children', 0, 'name'], cause: { code: 'notText', payload: { value: 1 } } }]))
	assert.equal(builds, 1)
	const depth = Array.from({ length: 64 })
		.reduce<Tree>((child, _, i) => ({ name: String(i), children: [child] }), leaf)
	assert.deepEqual(tree.execute(depth), success(depth))
})

it('contains only finite immutable metadata and shares one binding id', () => {
	const tree = v.recursive<Tree, TreeError>(self => v.object({ name: v.string(), children: v.array(v.use(self)) }))
	const binding = tree.definition.steps[0]!
	assert.equal(binding.recursive?.kind, 'binding')
	assert.ok(Object.isFrozen(binding.recursive) && Object.isFrozen(binding.children))
	assert.deepEqual(binding.params, [])
	const refs: Definition[] = []
	const visit = (d: Definition | PipelineDefinition) => {
		if ('steps' in d) {
			d.steps.forEach(visit)
		}
		else {
			if (d.recursive?.kind === 'reference')
				refs.push(d)
			d.children.forEach(c => visit(c.definition))
		}
	}
	visit(binding)
	assert.equal(refs.length, 1)
	assert.equal(refs[0]!.recursive?.id, binding.recursive?.id)
	assert.deepEqual(refs[0]!.children, [])
	assert.ok(Object.isFrozen(refs[0]!.recursive))
	const second = v.recursive<Tree, TreeError>(self => v.object({ name: v.string(), children: v.array(self) }))
	assert.notEqual(second.definition.steps[0]!.recursive?.id, binding.recursive?.id)
})

it('rejects active-path cycles and cleans contexts after exceptions', () => {
	const tree = v.recursive<Tree, TreeError>(self => v.object({ name: v.string(), children: v.array(self) }))
	const cyclic: Tree = { name: 'cycle', children: [] }
	cyclic.children.push(cyclic)
	assert.throws(() => tree.execute(cyclic), /Non-progressing recursive input/)
	assert.deepEqual(tree.execute(leaf), success(leaf))
	const primitive = v.input<number>()
		.recursive<number, never>(self => v.input<number>()
			.use(self))
	assert.throws(() => primitive.execute(NaN), /Non-progressing/)
})

it('rejects escaped free references, including graphs that would skip the reference', () => {
	let leaked!: Step<unknown, Tree, TreeError>
	let partial!: Pipeline<unknown, Tree, TreeError, 'sync'>
	let wrapped!: Step<unknown, Tree, TreeError>
	const tree = v.recursive<Tree, TreeError>((self) => {
		leaked = self
		partial = v.object({ name: v.string(), children: v.array(self) })
		wrapped = partial.asStep()
		assert.throws(() => self.run(success(leaf)), /Unbound/)
		return partial
	})
	assert.deepEqual(tree.execute(leaf), success(leaf))
	assert.throws(() => leaked.run(success(leaf)), /Unbound/)
	assert.throws(() => partial.execute(leaf), /Unbound/)
	assert.throws(() => wrapped.run(failure('prior')), /Unbound/)
	assert.throws(() => v.use(leaked), /outside lexical/)
	assert.throws(() => v.array(partial), /outside synchronous lexical/)
	assert.throws(() => v.recursive<Tree, TreeError>(() => leaked), /outside lexical/)
	// A caller cannot construct a context by reproducing the public symbol id.
	const forge = leaked.run as unknown as (r: unknown, ctx: unknown) => unknown
	assert.throws(() => forge(success(leaf), { id: leaked.definition.recursive!.id, evaluate: () => success(leaf) }), /Unbound/)
})

it('rejects malformed/async bodies and cross-binding free references; permits independent closed binders', async () => {
	assert.throws(() => recursive<unknown, unknown>(null as never), /callback/)
	assert.throws(() => recursive<unknown, unknown>(() => ({ mode: 'sync' }) as never), /unowned/)
	assert.throws(() => recursive<unknown, unknown>(() => v.async()
		.string() as never), /synchronous/)
	assert.throws(() => v.recursive<Tree, TreeError>(outer => v.recursive<Tree, TreeError>(() => outer)), /outside lexical/)
	const nested = v.recursive<Tree, TreeError>(() => v.recursive<Tree, TreeError>(inner => v.object({ name: v.string(), children: v.array(inner) })))
	assert.deepEqual(nested.execute(leaf), success(leaf))
	assert.deepEqual(await v.async()
		.use(nested)
		.execute(leaf), success(leaf))
	assert.throws(() => v.recursive<Tree, TreeError>(self => v.async()
		.use(self) as never), /outside synchronous/)
})

it('does not inherit context across opaque reentry and invalidates escaped child handles', () => {
	let escaped: ((input: unknown) => unknown) | undefined
	const wrapped = defineStepFactory('test/recursive-child', { mode: 'sync' })
		.description('Capture an execution child handle')
		.contract<{ input: unknown, output: Tree, children: { item: Step<unknown, Tree, TreeError> }, failureOutput: { kind: 'forward' }, params: [item: Step<unknown, Tree, TreeError>] }>()
		.failureOutput('forward')
		.implement(({ step }) => item => step({ children: { item }, execute: ({ value, children, success: accept }) => {
			escaped = children.item
			return accept(value as Tree)
		} }))
		.build()
	const tree = v.recursive<Tree, TreeError>(self => wrapped(self))
	assert.deepEqual(tree.execute(leaf), success(leaf))
	assert.throws(() => escaped!(leaf), /Unbound/)
	let reentered = false
	const p: Pipeline<unknown, Tree, TreeError, 'sync'> = v.recursive<Tree, TreeError>(self => v.object({ name: v.string()
		.transform((name) => {
			if (!reentered) {
				reentered = true
				assert.deepEqual(p.execute(leaf), success(leaf))
			}
			return name
		}), children: v.array(self) }))
	assert.deepEqual(p.execute(leaf), success(leaf))
})

it('keeps contextual input and rejects incompatible bodies at compile time', () => {
	const counted = v.input<number>()
		.recursive<string, never>(_self => v.input<number>()
			.transform(n => String(n)))
	type _I = Check<Eq<Input<typeof counted>, number>>
	type _O = Check<Eq<Output<typeof counted>, string>>
	const direct = recursive<string, never, number>(() => v.input<number>()
		.transform(String))
	type _Direct = Check<Eq<Input<typeof direct>, number>>
	assert.deepEqual(counted.execute(2), success('2'))
	assert.deepEqual(direct.run(success(2)), success('2'))
	assert.deepEqual(direct.run(failure('prior')), failure('prior'))
	if (false) {
		// @ts-expect-error recursive contract cannot be omitted
		v.recursive(() => v.string())
		// @ts-expect-error direct recursive contract cannot be omitted
		recursive(() => v.string())
		// @ts-expect-error body output mismatch
		v.recursive<Tree, TreeError>(() => v.string())
		// @ts-expect-error declared error must include real body failures
		v.recursive<Tree, never>(self => v.object({ name: v.string(), children: v.array(self) }))
		// @ts-expect-error async body cannot satisfy sync contract
		v.recursive<Tree, TreeError>(self => v.async()
			.use(self))
		v.input<number>()
			// @ts-expect-error body requires incompatible input
			.recursive<string, never>(() => v.input<string>())
	}
})

it('keeps rejecting escaped references after earlier checks and bound executions', () => {
	let leaked!: Step<unknown, Tree, TreeError>
	let partial!: Pipeline<unknown, Tree, TreeError, 'sync'>
	let children!: Pipeline<unknown, Tree[], TreeError, 'sync'>
	let wrapped!: Step<unknown, Tree, TreeError>
	const closed = v.object({ name: v.string(), children: v.array(v.unknown()) })
	const tree = v.recursive<Tree, TreeError>((self) => {
		leaked = self
		children = v.array(self)
		partial = v.object({ name: v.string(), children })
		wrapped = partial.asStep()
		return partial
	})
	const deep: Tree = { name: 'root', children: [{ name: 'mid', children: [leaf] }] }
	// Each executor may remember its binding after the first check; repeated
	// bound and unbound executions must keep the same outcome in either order.
	for (let round = 0; round < 3; round++) {
		assert.throws(() => leaked.run(success(leaf)), /Unbound/)
		assert.throws(() => partial.execute(leaf), /Unbound/)
		assert.throws(() => children.execute([leaf]), /Unbound/)
		assert.throws(() => wrapped.run(success(leaf)), /Unbound/)
		assert.throws(() => wrapped.run(failure('prior')), /Unbound/)
		assert.deepEqual(tree.execute(deep), success(deep))
		assert.deepEqual(closed.execute(leaf), success(leaf))
	}
})

it('checks nested synchronous Pipeline children of projected multi-child steps', () => {
	const handles: ((input: unknown) => unknown)[] = []
	const pair = defineStepFactory('test/recursive-pair', { mode: 'sync' })
		.description('Run two projected children in order')
		.contract<{ input: unknown, output: Tree, children: { left: Step<unknown, Tree, TreeError>, right: Step<unknown, Tree, TreeError> }, failureOutput: { kind: 'project', error: TreeError }, params: [left: Step<unknown, Tree, TreeError>, right: Step<unknown, Tree, TreeError>] }>()
		.failureOutput('project')
		.implement(({ step }) => (left, right) => step({ children: { left, right }, execute: ({ value, children, success: accept, failWith }) => {
			handles.push(children.left, children.right)
			const l = children.left(value)
			if (!l.ok)
				return failWith(l.error)
			const r = children.right(l.value)
			return r.ok ? accept(r.value) : failWith(r.error)
		} }))
		.build()
	let leakedPair!: Step<unknown, Tree, TreeError>
	const tree = v.recursive<Tree, TreeError>((self) => {
		const node = v.object({ name: v.string(), children: v.array(self) })
		const grandchildren = v.object({ name: v.string(), children: v.array(node) })
		leakedPair = pair(node.asStep(), grandchildren.asStep())
		return leakedPair
	})
	const deep: Tree = { name: 'root', children: [{ name: 'mid', children: [leaf] }] }
	for (let round = 0; round < 2; round++) {
		assert.deepEqual(tree.execute(deep), success(deep))
		const bad = tree.execute({ name: 'root', children: [{ name: 'mid', children: [{ name: 1, children: [] }] }] })
		assert(!bad.ok)
		assert.deepEqual(bad, tree.execute({ name: 'root', children: [{ name: 'mid', children: [{ name: 1, children: [] }] }] }))
		assert.throws(() => leakedPair.run(success(deep)), /Unbound/)
	}
	assert(handles.length > 0)
	for (const handle of handles)
		assert.throws(() => handle(leaf), /Unbound/)
})
