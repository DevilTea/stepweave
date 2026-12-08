/* eslint-disable style/newline-per-chained-call -- Negative type contracts keep each diagnostic on its asserted line. */
import type { Bound, CaseStep, Configured, Context, ErrorOf, Failure, Generic, Mode, Output, Own, Registry, Result, Step } from './index'
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, createPipeline, createStepFactory, failure, requires, success } from './index'
import { visitIndexed } from './internal/visit'

it('test contracts', async () => {
	type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
	type Check<T extends true> = T
	interface NotText { notText: { value: unknown } }
	const textPhase = createStepFactory('text', { mode: 'sync' })
		.description('Text')
		.interfaces<{ input: unknown, output: string, failures: NotText }>()
		.failures({ notText: { description: 'Expected text' } })
	const text = textPhase.implement(({ step }) => () => step(({ value, success, fail }) => typeof value === 'string' ? success(value) : fail('notText', { value })))
		.done()
	const t = text()
	type _A = Check<Eq<ErrorOf<typeof t>, Own<NotText>>>
	assert.deepEqual(t.run(success('x')), success('x'))
	assert.deepEqual(t.run(success(1)), failure({ code: 'notText', payload: { value: 1 } }))
	assert.equal(t.definition.failurePolicy, 'own')
	const bad = textPhase.implement(({ step }) => () => step(() => failure({ code: 'unknown' } as any)))
		.done()
	assert.throws(() => bad()
		.run(success(1)), /undeclared own failure/)
	const ownRaw = textPhase.implement(({ step }) => () => step(() => failure({ code: 'notText', payload: { value: 1 } })))
		.done()
	assert.deepEqual(ownRaw()
		.run(success(1)), failure({ code: 'notText', payload: { value: 1 } }))
	const num = createStepFactory('number', { mode: 'sync' })
		.description('Number')
		.interfaces<{ input: unknown, output: number, failures: { notNumber: void } }>()
		.failures({ notNumber: { description: 'Expected number' } })
		.implement(({ step }) => () => step(({ value, success, fail }) => typeof value === 'number' ? success(value) : fail('notNumber')))
		.done()
	const n = num()
	// eslint-disable-next-line ts/consistent-type-definitions -- Record-compatible closed property map.
	type PairKids<A, B, E, F> = { left: Step<unknown, A, E>, right: Step<unknown, B, F> }
	interface And extends Generic<{ A: unknown, B: unknown, E: unknown, F: unknown }> {
		input: unknown
		output: [this['generics']['A'], this['generics']['B']]
		children: PairKids<this['generics']['A'], this['generics']['B'], this['generics']['E'], this['generics']['F']>
		failureOutput: { kind: 'forward' }
		factory: <A, B, E, F>(left: Step<unknown, A, E>, right: Step<unknown, B, F>) => Configured<Bound<And, { A: A, B: B, E: E, F: F }>, 'sync'>
	}
	const andPhase = createStepFactory('and', { mode: 'sync' })
		.description('Both')
		.interfaces<And>()
	const and = andPhase.failureOutput('forward')
		.implement(({ step }) => <A, B, E, F>(left: Step<unknown, A, E>, right: Step<unknown, B, F>) => step<{ A: A, B: B, E: E, F: F }>({
			children: { left, right },
			execute: ({ value, success, children }) => {
				const l = children.left(value)
				if (!l.ok)
					return l
				const r = children.right(value)
				if (!r.ok)
					return r
				return success([l.value, r.value])
			},
		}))
		.done()
	const both = and(t, n)
	type _B = Check<Eq<ErrorOf<typeof both>, Own<NotText> | Own<{ notNumber: void }>>>
	type _C = Check<Eq<Output<typeof both>, [string, number]>>
	assert.deepEqual(both.run(success('x')), failure({ code: 'notNumber' }))
	assert.deepEqual(both.run(success(true)), failure({ code: 'notText', payload: { value: true } }))
	assert.deepEqual(and(t, t)
		.run(success('x')), success(['x', 'x']))
	assert.deepEqual(both.definition.failures, [])
	assert.equal(both.definition.failurePolicy, 'forward')
	assert.equal(both.definition.children[0]!.definition, t.definition)
	const prior = failure({ previous: true })
	assert.equal(both.run(prior), prior)
	const forwardPhase = createStepFactory('forward', { mode: 'sync' })
		.description('Forward')
		.interfaces<{ input: unknown, output: string, children: { item: typeof t }, failureOutput: { kind: 'forward' } }>()
		.failureOutput('forward')
	const forward = forwardPhase.implement(({ step }) => () => step({ children: { item: t }, execute: ({ value, children }) => children.item(value) }))
		.done()
	assert.deepEqual(forward()
		.run(success(1)), failure({ code: 'notText', payload: { value: 1 } }))
	const forged = forwardPhase.implement(({ step }) => () => step({ children: { item: t }, execute: () => failure({ code: 'notText', payload: { value: 1 } }) }))
		.done()
	assert.throws(() => forged()
		.run(success(1)), /unrecognized/)
	let stored: Failure<Own<NotText>> | undefined
	const stale = forwardPhase.implement(({ step }) => () => step({ children: { item: t }, execute: ({ value, children }) => {
		if (stored)
			return stored
		const r = children.item(value)
		if (!r.ok)
			stored = r
		return r
	} }))
		.done()()
	assert.deepEqual(stale.run(success(1)), failure({ code: 'notText', payload: { value: 1 } }))
	assert.throws(() => stale.run(success(2)), /unrecognized/)
	const cloned = forwardPhase.implement(({ step }) => () => step({ children: { item: t }, execute: ({ value, children }) => {
		const r = children.item(value)
		return r.ok ? r : { ...r }
	} }))
		.done()
	assert.throws(() => cloned()
		.run(success(1)), /unrecognized/)
	type NonEmpty<T> = readonly [T, ...T[]]
	interface Issue<C> { readonly path: readonly PropertyKey[], readonly cause: C }
	type Issues<C> = NonEmpty<Issue<C>>
	const issue = <C>(cause: C): Issues<C> => [{ path: [], cause }]
	const at = <C>(key: PropertyKey, [first, ...rest]: Issues<C>): Issues<C> => [{ ...first, path: [key, ...first.path] }, ...rest.map(i => ({ ...i, path: [key, ...i.path] }))]
	const flatten = <C>([first, ...rest]: NonEmpty<Issues<C>>): Issues<C> => [first[0], ...first.slice(1), ...rest.flat()]
	interface Projection<E> { kind: 'project', error: E }
	const vTextPhase = createStepFactory('vText', { mode: 'sync' })
		.description('Text validation')
		.interfaces<{ input: unknown, output: string, failures: NotText, failureOutput: Projection<Issues<Own<NotText>>> }>()
		.failures({ notText: { description: 'Expected text' } })
	const vText = vTextPhase.failureOutput('project')
		.implement(({ step }) => () => step({
			projectOwn: issue,
			execute: ({ value, success, fail }) => typeof value === 'string' ? success(value) : fail('notText', { value }),
		}))
		.done()
	interface NotArray { notArray: { value: unknown } }
	// eslint-disable-next-line ts/consistent-type-definitions -- Record-compatible closed property map.
	type VChild<O, E> = { item: Step<unknown, O, Issues<E>> }
	interface VArray extends Generic<{ O: unknown, E: unknown }> {
		input: unknown
		output: this['generics']['O'][]
		failures: NotArray
		children: VChild<this['generics']['O'], this['generics']['E']>
		failureOutput: Projection<Issues<Own<NotArray> | this['generics']['E']>>
		factory: <O, E>(item: Step<unknown, O, Issues<E>>, policy?: 'fail-fast' | 'collect-all') => Configured<Bound<VArray, { O: O, E: E }>, 'sync'>
	}
	const vArrayPhase = createStepFactory('vArray', { mode: 'sync' })
		.description('Array validation')
		.interfaces<VArray>()
		.failures({ notArray: { description: 'Expected array' } })
		.failureOutput('project')
	const vArray = vArrayPhase.implement(({ step }) => <O, E>(item: Step<unknown, O, Issues<E>>, policy: 'fail-fast' | 'collect-all' = 'fail-fast') => step<{ O: O, E: E }>({
		children: { item },
		projectOwn: issue,
		execute: ({ value, success, fail, failWith, children }) => {
			if (!Array.isArray(value))
				return fail('notArray', { value })
			const out: O[] = []
			const r = visitIndexed(value.length, (index) => {
				const child = children.item(value[index])
				if (!child.ok)
					return failure(at(index, child.error))
				out.push(child.value)
				return { ok: true, value: undefined } as const
			}, policy)
			return r.ok ? success(out) : failWith(flatten(r.error))
		},
	}))
		.done()

	const vt = vText()
	const va = vArray(vt, 'collect-all')
	const nested = vArray(va, 'collect-all')
	type _D = Check<Eq<ErrorOf<typeof vt>, Issues<Own<NotText>>>>
	type _E = Check<Eq<ErrorOf<typeof va>, Issues<Own<NotArray> | Own<NotText>>>>
	type _F = Check<Eq<ErrorOf<typeof nested>, Issues<Own<NotArray> | Own<NotText>>>>
	type _G = Check<Eq<Output<typeof nested>, string[][]>>
	assert.deepEqual(vt.run(success(1)), failure([{ path: [], cause: { code: 'notText', payload: { value: 1 } } }]))
	assert.deepEqual(va.run(success([1, 'x', 2])), failure([{ path: [0], cause: { code: 'notText', payload: { value: 1 } } }, { path: [2], cause: { code: 'notText', payload: { value: 2 } } }]))
	assert.deepEqual(nested.run(success([[1, 2], null, ['x', 3]])), failure([
		{ path: [0, 0], cause: { code: 'notText', payload: { value: 1 } } },
		{ path: [0, 1], cause: { code: 'notText', payload: { value: 2 } } },
		{ path: [1], cause: { code: 'notArray', payload: { value: null } } },
		{ path: [2, 1], cause: { code: 'notText', payload: { value: 3 } } },
	]))
	assert.deepEqual(vArray(vt)
		.run(success([1, 2])), failure([{ path: [0], cause: { code: 'notText', payload: { value: 1 } } }]))
	assert.deepEqual(va.run(success(['a'])), success(['a']))
	assert.equal(va.run(prior), prior)
	assert.deepEqual(va.definition.failures, ['notArray'])
	assert.equal(va.definition.failurePolicy, 'project')
	const rawProj = vTextPhase.failureOutput('project')
		.implement(({ step }) => () => step({ projectOwn: issue, execute: () => failure(issue({ code: 'notText', payload: { value: 1 } })) }))
		.done()
	assert.throws(() => rawProj()
		.run(success(1)), /unrecognized/)
	const castProj = vTextPhase.failureOutput('project')
		.implement(({ step }) => () => step({ projectOwn: issue, execute: ({ failWith }) => failWith([] as any) }))
		.done()
	assert.deepEqual(castProj()
		.run(success(1)), failure([])) // explicit constructor isn't payload validation
	const wrongCode = vTextPhase.failureOutput('project')
		.implement(({ step }) => () => step({ projectOwn: issue, execute: ({ fail }) => (fail as any)('unknown') }))
		.done()
	assert.throws(() => wrongCode()
		.run(success(1)), /undeclared own failure/)
	if (false) {
		// @ts-expect-error ordinary failure does not expose projection constructor
		textPhase.implement(({ step }) => () => step(({ failWith }) => failWith(1)))
		// @ts-expect-error unknown own code
		textPhase.implement(({ step }) => () => step(({ fail }) => fail('other', {})))
		// @ts-expect-error missing code payload
		textPhase.implement(({ step }) => () => step(({ fail }) => fail('notText')))
		// @ts-expect-error projection phase must precede implementation
		vTextPhase.implement(() => vText)
		// @ts-expect-error mismatched runtime policy
		vTextPhase.failureOutput('forward')
		// @ts-expect-error missing required own projector
		vTextPhase.failureOutput('project').implement(({ step }) => () => step({ execute: ({ fail }) => fail('notText', { value: 1 }) }))
		// @ts-expect-error wrong output of own projector
		vTextPhase.failureOutput('project').implement(({ step }) => () => step({ projectOwn: () => [], execute: ({ fail }) => fail('notText', { value: 1 }) }))
		// @ts-expect-error projected list must be nonempty
		vTextPhase.failureOutput('project').implement(({ step }) => () => step({ projectOwn: issue, execute: ({ failWith }) => failWith([]) }))
		// @ts-expect-error not a child issue group
		vArray(t)
		// @ts-expect-error forward mode has no projection constructor
		forwardPhase.implement(({ step }) => () => step({ children: { item: t }, execute: ({ failWith }) => failWith({ code: 'notText', payload: { value: 1 } }) }))
	}
	const asyncText = createStepFactory('asyncText', { mode: 'async' })
		.description('Async text')
		.interfaces<{ input: unknown, output: string, failures: NotText }>()
		.failures({ notText: { description: 'Not text' } })
		.implement(({ step }) => () => step(async ({ value, success, fail }) => {
			await Promise.resolve()
			if (value === 'throw')
				throw new Error('child exception')
			return typeof value === 'string' ? success(value) : fail('notText', { value })
		}))
		.done()
	const asyncChild = asyncText()
	const asyncForwardPhase = createStepFactory('asyncForward', { mode: 'async' })
		.description('Async forward')
		.interfaces<{ input: unknown, output: string, children: { item: typeof asyncChild }, failureOutput: { kind: 'forward' } }>()
		.failureOutput('forward')
	const asyncForward = asyncForwardPhase.implement(({ step }) => () => step({ children: { item: asyncChild }, execute: ({ value, children }) => children.item(value) }))
		.done()
	let other: Failure<Own<NotText>> | undefined
	let release: () => void = () => {}
	const barrier = new Promise<void>((resolve) => {
		release = resolve
	})
	const crossRun = asyncForwardPhase.implement(({ step }) => () => step({ children: { item: asyncChild }, execute: async ({ value, children }) => {
		if (value === 1) {
			const r = await children.item(value)
			if (!r.ok)
				other = r
			release()
			return r
		}
		await barrier
		return other!
	} }))
		.done()()
	async function asyncTests() {
		const p = asyncForward()
			.run(success(1))
		type _H = Check<Eq<typeof p, Promise<Result<string, Own<NotText>>>>>
		assert.ok(p instanceof Promise)
		assert.deepEqual(await p, failure({ code: 'notText', payload: { value: 1 } }))
		assert.equal(await asyncForward()
			.run(prior), prior)
		await assert.rejects(() => asyncForward()
			.run(success('throw')), /child exception/)
		const results = await Promise.allSettled([crossRun.run(success(1)), crossRun.run(success(2))])
		assert.equal(results[0]!.status, 'fulfilled')
		assert.equal(results[1]!.status, 'rejected') // concurrent execution cannot return another run's failure
		const p2 = Promise.all([asyncForward()
			.run(success(3)), asyncForward()
			.run(success(4))])
		assert.deepEqual(await p2, [failure({ code: 'notText', payload: { value: 3 } }), failure({ code: 'notText', payload: { value: 4 } })])
	}
	await asyncTests()
	// Forward may generate explicitly declared own failures and transparently return child failure.
	const ownForward = createStepFactory('ownForward', { mode: 'sync' })
		.description('Own or child')
		.interfaces<{ input: unknown, output: string, failures: { missing: void }, children: { item: typeof t }, failureOutput: { kind: 'forward' } }>()
		.failures({ missing: { description: 'Missing' } })
		.failureOutput('forward')
		.implement(({ step }) => () => step({ children: { item: t }, execute: ({ value, fail, children }) => value === null ? fail('missing') : children.item(value) }))
		.done()
	type _I = Check<Eq<ErrorOf<ReturnType<typeof ownForward>>, Own<{ missing: void }> | Own<NotText>>>
	assert.deepEqual(ownForward()
		.run(success(null)), failure({ code: 'missing' }))
	assert.deepEqual(ownForward()
		.run(success(false)), failure({ code: 'notText', payload: { value: false } }))
	// or does not need special policy: all child failures are contained in own payload.
	const or = createStepFactory('or', { mode: 'sync' })
		.description('Either')
		.interfaces<{ input: unknown, output: string | number, children: { left: typeof t, right: typeof n }, failures: { noMatch: { left: ErrorOf<typeof t>, right: ErrorOf<typeof n> } } }>()
		.failures({ noMatch: { description: 'No match' } })
		.implement(({ step }) => () => step({ children: { left: t, right: n }, execute: ({ value, children, fail }) => {
			const l = children.left(value)
			if (l.ok)
				return l
			const r = children.right(value)
			if (r.ok)
				return r
			return fail('noMatch', { left: l.error, right: r.error })
		} }))
		.done()
	assert.deepEqual(or()
		.run(success(1)), success(1))
	assert.deepEqual(or()
		.run(success(false)), failure({ code: 'noMatch', payload: { left: { code: 'notText', payload: { value: false } }, right: { code: 'notNumber' } } }))
	assert.equal(or().definition.failurePolicy, 'own')
	const trim = createStepFactory('trim', { mode: 'sync' })
		.description('Trim')
		.interfaces<{ input: string, output: string }>()
		.implement(({ step }) => () => step(({ value, success }) => success(value.trim())))
		.done()
	const length = createStepFactory('length', { mode: 'sync' })
		.description('Length')
		.interfaces<{ input: string, output: number }>()
		.implement(({ step }) => () => step(({ value, success }) => success(value.length)))
		.done()
	const fallback = createStepFactory('fallback', { mode: 'sync', channel: 'failure' })
		.description('Recover notText')
		.interfaces<{ params: [fallback: string], error: Own<NotText>, output: string }>()
		.implement(({ step }) => fallback => step(({ success }) => success(fallback)))
		.done()
	const keep = createStepFactory('keep', { mode: 'sync', channel: 'failure', retainFailure: true })
		.description('Keep errors')
		.interfaces<{ error: Own<NotText>, output: string }>()
		.implement(({ step }) => () => step(({ result, retainFailure }) => retainFailure(result)))
		.done()
	const raw = createStepFactory('raw', { mode: 'sync', channel: 'result' })
		.description('Raw')
		.interfaces<{ input: number, error: Own<NotText>, output: boolean }>()
		.implement(({ step }) => () => step(({ result, success }) => success(result.ok && result.value > 1)))
		.done()
	const p = createPipeline({ mode: 'sync', steps: [t, trim(), fallback('none'), length()] })
	type _J = Check<Eq<ReturnType<typeof p.execute>, Result<number>>>
	assert.deepEqual(p.execute(' hi '), success(2))
	assert.deepEqual(p.execute(false), success(4))
	assert.deepEqual(p.definition.steps.map(s => s.operation), ['text', 'trim', 'fallback', 'length'])
	assert.equal(p.definition.steps[0], t.definition)
	const retained = createPipeline({ mode: 'sync', steps: [t, keep()] })
	type _K = Check<Eq<ReturnType<typeof retained.execute>, Result<string, Own<NotText>>>>
	assert.deepEqual(retained.execute(1), failure({ code: 'notText', payload: { value: 1 } }))
	const rr = createPipeline({ mode: 'sync', steps: [t, length(), raw()] })
	type _L = Check<Eq<ReturnType<typeof rr.execute>, Result<boolean>>>
	assert.deepEqual(rr.execute(false), success(false))
	assert.deepEqual(rr.execute('3'), success(false))
	assert.deepEqual(rr.execute('12'), success(true))
	const nestedPipe = createPipeline({ mode: 'sync', steps: [t, trim()] })
	const nestedStep = nestedPipe.asStep()
	assert.equal(nestedStep.definition.children[0]!.definition, nestedPipe.definition)
	assert.equal(nestedStep.run(prior), prior)
	assert.deepEqual(vArray(vt)
		.run(success(['x'])), success(['x']))
	// Use a pipeline as the child in the generic array factory, not just leaf Steps.
	const vTrim = createStepFactory('vTrim', { mode: 'sync' })
		.description('Trim')
		.interfaces<{ input: string, output: string, failureOutput: Projection<Issues<never>> }>()
		.failureOutput('project')
		.implement(({ step }) => () => step({ execute: ({ value, success }) => success(value.trim()) }))
		.done()
	const vp = createPipeline({ mode: 'sync', steps: [vt, vTrim()] })
	const vpArray = vArray(vp.asStep(), 'collect-all')
	type _M = Check<Eq<ErrorOf<typeof vpArray>, Issues<Own<NotArray> | Own<NotText>>>>
	assert.deepEqual(vpArray.run(success([' a ', ' b '])), success(['a', 'b']))
	assert.deepEqual(vpArray.run(success([1, 2])), failure([{ path: [0], cause: { code: 'notText', payload: { value: 1 } } }, { path: [1], cause: { code: 'notText', payload: { value: 2 } } }]))
	// Fixed factory registration and native generic adapter both use exactly standalone configured steps.
	function arrayMethod<I, V, E, M extends Mode, R extends Registry, O, F>(this: Context<I, V, E, M, R>, item: Step<unknown, O, Issues<F>>, policy?: 'fail-fast' | 'collect-all') {
		return this.use(vArray(item, policy))
	}
	const registry = { text, trim, length, array: { mode: 'sync' as const, method: arrayMethod } }
	const author = createBuilder({ mode: 'sync', methods: registry })
	const fluent = author.input<unknown>()
		.text()
		.trim()
		.use(fallback('none'))
		.length()
	type _N = Check<Eq<ReturnType<typeof fluent.execute>, Result<number>>>
	assert.deepEqual(fluent.execute(' hi '), p.execute(' hi '))
	assert.deepEqual(fluent.execute(false), p.execute(false))
	assert.deepEqual(fluent.definition.steps.map(s => s.operation), p.definition.steps.map(s => s.operation))
	const fArray = author.input<unknown>()
		.array(vp.asStep(), 'collect-all')
	type _O = Check<Eq<ReturnType<typeof fArray.execute>, Result<string[], Issues<Own<NotArray> | Own<NotText>>>>>
	assert.deepEqual(fArray.execute([' a ']), success(['a']))
	assert.equal(Object.getPrototypeOf(author.input<string>()), Object.getPrototypeOf(author.input<number>()))
	const unrelated = createStepFactory('unrelated', { mode: 'sync', channel: 'failure' })
		.description('Unrelated')
		.interfaces<{ error: { code: 'other' }, output: number }>()
		.implement(({ step }) => () => step(({ success }) => success(1)))
		.done()
	if (false) {
		// @ts-expect-error incompatible value input in function chain
		createPipeline({ mode: 'sync', steps: [length(), trim()] })
		// @ts-expect-error recovery must accept all upstream failures
		createPipeline({ mode: 'sync', steps: [t, unrelated()] })
		// @ts-expect-error cannot use async in sync pipeline
		createPipeline({ mode: 'sync', steps: [asyncChild] })
		// @ts-expect-error registered method unavailable on current state
		author.input<number>().trim()
		// @ts-expect-error native use enforces input even without method availability
		author.input<number>().use(trim())
		// @ts-expect-error native use enforces recovery input
		author.input<unknown>().text().use(unrelated())
		// @ts-expect-error async in sync builder
		author.input<unknown>().use(asyncChild)
	}
	const ap = createPipeline({ mode: 'async', steps: [asyncChild, trim(), fallback('none'), length()] })
	type _P = Check<Eq<ReturnType<typeof ap.execute>, Promise<Result<number>>>>
	async function integrationAsync() {
		assert.deepEqual(await ap.execute(false), success(4))
		assert.deepEqual(await ap.execute(' a '), success(1))
		await assert.rejects(() => ap.execute('throw'), /child exception/)
		assert.throws(() => (createPipeline as (config: any) => unknown)({ mode: 'sync', steps: [asyncChild] }), /async in sync/)
	}
	await integrationAsync()
	// A Step-valued union can be unknown until runtime; every alternative must be compatible.
	function conditionalStep(flag: boolean) {
		return flag ? trim() : length()
	}
	// Both accept string; their combined output is string|number, so a downstream string-only Step is unsafe.
	const unionOk = createPipeline({ mode: 'sync', steps: [conditionalStep(true)] })
	// A single incompatible alternative may not silently vanish.
	const toBool = createStepFactory('toBool', { mode: 'sync' })
		.description('Boolean')
		.interfaces<{ input: boolean, output: boolean }>()
		.implement(({ step }) => () => step(({ value, success }) => success(!value)))
		.done()
	function mixedInput(flag: boolean) {
		return flag ? trim() : toBool()
	}
	if (false) {
		// @ts-expect-error downstream string step cannot accept union string|number
		createPipeline({ mode: 'sync', steps: [conditionalStep(true), length()] })
		// @ts-expect-error one alternative does not accept previous string state
		createPipeline({ mode: 'sync', steps: [t, mixedInput(true)] })
	}
	type _Q = Check<Eq<ReturnType<typeof unionOk.execute>, Result<string | number>>>
	assert.deepEqual(unionOk.execute(' x '), success('x'))
	// eslint-disable-next-line ts/consistent-type-definitions -- Record-compatible closed property map.
	type MappingCases<T, U> = { array: { input: T[], output: U[] }, set: { input: Set<T>, output: Set<U>, failures: { duplicate: { item: T, mapped: U } } } }
	interface Mapping extends Generic<{ T: unknown, U: unknown }> {
		cases: MappingCases<this['generics']['T'], this['generics']['U']>
		factory: <T, U>(map: (value: T) => U) => CaseStep<MappingCases<T, U>, 'sync'>
	}
	const mappingPhase = createStepFactory('mapItems', { mode: 'sync' })
		.description('Map collection')
		.interfaces<Mapping>()
		.cases({ array: { match: Array.isArray }, set: { match: v => v instanceof Set, failures: { duplicate: { description: 'Duplicate mapped value' } } } })
	const mapping = mappingPhase.implement(({ step }) => <T, U>(map: (value: T) => U) => step<{ T: T, U: U }>({
		array: ({ value, success }) => success(value.map(map)),
		set: ({ value, success, fail }) => {
			const out = new Set<U>()
			for (const item of value) {
				const mapped = map(item)
				if (out.has(mapped))
					return fail('duplicate', { item, mapped })
				out.add(mapped)
			}
			return success(out)
		},
	}))
		.done()
	const mapper = mapping((value: number) => String(value % 2))
	const mappedArray = mapper.run(success([1, 2]))
	const mappedSet = mapper.run(success(new Set([1, 3])))
	type _R = Check<Eq<typeof mappedArray, Result<string[]>>>
	type _S = Check<Eq<typeof mappedSet, Result<Set<string>, Own<{ duplicate: { item: number, mapped: string } }>>>>
	assert.deepEqual(mappedArray, success(['1', '0']))
	assert.deepEqual(mappedSet, failure({ code: 'duplicate', payload: { item: 3, mapped: '1' } }))
	assert.deepEqual(mapper.definition.failures, ['duplicate'])
	assert.deepEqual(mapper.definition.cases, { array: [], set: ['duplicate'] })
	const arrayCase = mapper.case('array')
	assert.deepEqual(arrayCase.definition.failures, [])
	assert.equal(arrayCase.definition.selectedCase, 'array')
	assert.throws(() => arrayCase.run(success(new Set([1])) as any), /invalid case selection/)
	const casePipeline = createPipeline({ mode: 'sync', steps: [arrayCase] })
	type _T = Check<Eq<ReturnType<typeof casePipeline.execute>, Result<string[]>>>
	assert.deepEqual(casePipeline.execute([1, 2]), success(['1', '0']))
	const unionPipeline = createPipeline({ mode: 'sync', steps: [mapper.asUnion()] })
	type _U = Check<Eq<ReturnType<typeof unionPipeline.execute>, Result<string[] | Set<string>, Own<{ duplicate: { item: number, mapped: string } }>>>>
	assert.deepEqual(unionPipeline.execute(new Set([1, 3])), mappedSet)
	// Preserve native overloads of fluent method; select at runtime with checked input cases.
	function mapMethod<I, T, U, E, M extends Mode, R extends Registry>(this: Context<I, T[], E, M, R>, map: (value: T) => U): import('./index.ts').Builder<I, U[], E, M, R>
	function mapMethod<I, T, U, E, M extends Mode, R extends Registry>(this: Context<I, Set<T>, E, M, R>, map: (value: T) => U): import('./index.ts').Builder<I, Set<U>, E | Own<{ duplicate: { item: T, mapped: U } }>, M, R>
	function mapMethod<I, T, U, E, M extends Mode, R extends Registry>(this: Context<I, T[] | Set<T>, E, M, R>, map: (value: T) => U) {
		return this.use(mapping(map)
			.asUnion())
	}
	const mappedBuilder = createBuilder({ mode: 'sync', methods: { mapItems: { mode: 'sync', method: mapMethod, ...requires<readonly [{ value: unknown[] }, { value: Set<unknown> }]>() } } })
	const mappedFluent = mappedBuilder.input<number[]>()
		.mapItems(value => String(value))
	type _V = Check<Eq<ReturnType<typeof mappedFluent.execute>, Result<string[]>>>
	assert.deepEqual(mappedFluent.execute([1, 2]), success(['1', '2']))
	// runtime uses asUnion; no redundant execution body. Selector correctness still required.
	const setFluent = mappedBuilder.input<Set<number>>()
		.mapItems(value => String(value % 2))
	type _W = Check<Eq<ReturnType<typeof setFluent.execute>, Result<Set<string>, Own<{ duplicate: { item: number, mapped: string } }>>>>
	assert.deepEqual(setFluent.execute(new Set([1, 3])), mappedSet)
	if (false) {
		// @ts-expect-error wrong selected case input
		arrayCase.run(success(new Set([1])))
		// @ts-expect-error method unavailable on noncollection
		mappedBuilder.input<number>().mapItems(String)
		// @ts-expect-error wrong array-case result
		mappingPhase.implement(({ step }) => <T, U>(_map: (value: T) => U) => step<{ T: T, U: U }>({ array: ({ success }) => success(new Set<U>()), set: ({ success }) => success(new Set<U>()) }))
		// @ts-expect-error code belongs to set case only
		mappingPhase.implement(({ step }) => <T, U>(map: (value: T) => U) => step<{ T: T, U: U }>({ array: ({ value, fail }) => fail('duplicate', { item: value[0]!, mapped: map(value[0]!) }), set: ({ success }) => success(new Set<U>()) }))
	}
	const forgedCases = mappingPhase.implement(({ step }) => <T, U>(_map: (value: T) => U) => step<{ T: T, U: U }>({ array: () => failure({ code: 'duplicate', payload: {} } as any) as any, set: ({ success }) => success(new Set<U>()) }))
		.done()
	assert.throws(() => forgedCases(String)
		.run(success([1])), /undeclared own failure/)
	if (false) {
		// @ts-expect-error overloaded run must use explicit checked specialization or conservative union adapter
		createPipeline({ mode: 'sync', steps: [mapper] })
		// @ts-expect-error do not infer from last overload in fluent use
		createBuilder({ mode: 'sync' }).input<Set<number>>().use(mapper)
	}
	const wrongSync = textPhase.implement(({ step }) => () => step(() => Object.assign(success('x'), { then() {} })))
		.done()
	assert.throws(() => wrongSync()
		.run(success(1)), /thenable in sync/)
	assert.throws(() => vArray(fallback('x') as any), /child must use success channel/)
})
