/* eslint-disable style/newline-per-chained-call -- Keep negative type contracts on their asserted line. */
import type { Builder, Context, Mode, Registry, Result } from './index'
import { expect, it } from 'vitest'
import { createBuilder, defineStepFactory, success } from './index'
import { transform, transformAsync } from './internal/inline'
import { trim } from './steps'
import { array, literal, minLength, object, string } from './validation'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T

it('reusable registry roots, first Step and explicit input share the pipeline contract', () => {
	const base = createBuilder({ string, trim })
	const v = base.register({ minLength, array, literal, object })
	const sibling = base.register({ literal })
	const p = v.string().trim().minLength(3)
	const explicit = v.input().string().trim().minLength(3)
	type _Same = Check<Eq<typeof p, typeof explicit>>
	expect(p.definition).toEqual(explicit.definition)
	expect(p.execute(' abc ')).toEqual(success('abc'))
	expect(p.execute(42)).toEqual(explicit.execute(42))
	expect(v.string().execute(' a ')).toEqual(success(' a '))
	expect(base.string().trim().execute(' x ')).toEqual(success('x'))
	expect(v.input<string>().trim().execute(' x ')).toEqual(success('x'))
	expect(v.array(v.literal('a')).execute(['a'])).toEqual(success(['a']))
	const user = v.object({ name: v.string().trim(), role: v.literal('admin') })
	type _User = Check<Eq<Extract<ReturnType<typeof user.execute>, { ok: true }>['value'], { name: string, role: 'admin' }>>
	expect(user.execute({ name: ' Ada ', role: 'admin' })).toEqual(success({ name: 'Ada', role: 'admin' }))
	expect('minLength' in base).toBe(false)
	expect('array' in sibling).toBe(false)
	expect('register' in p).toBe(false)
	expect('async' in p).toBe(false)
	expect('input' in p).toBe(false)
	expect('execute' in v).toBe(false)
	expect('definition' in v).toBe(false)
	expect('asStep' in v).toBe(false)
	expect(Object.isFrozen(v)).toBe(true)
	expect(createBuilder().input().execute(42)).toEqual(success(42))
	expect(createBuilder().transform(x => x).execute(42)).toEqual(success(42))
	expect(v.use(string()).execute('a')).toEqual(success('a'))
	if (false) {
		// @ts-expect-error narrower input needs explicit input
		v.trim()
		// @ts-expect-error narrower dependent input needs explicit input
		v.minLength(3)
		// @ts-expect-error base registry not extended
		base.minLength(1)
		// @ts-expect-error root is not an executable Pipeline
		v.execute(42)
		// @ts-expect-error root is not a validation child
		array(v)
		// @ts-expect-error mode locked
		p.async()
		// @ts-expect-error registry locked
		p.register({ object })
		// @ts-expect-error duplicate name
		base.register({ string: literal })
		// @ts-expect-error reserved name
		createBuilder({ async: string })
		// @ts-expect-error reserved name
		base.register({ register: string })
	}
})

it('sync and async modes share immutable registration; configure only on invocation', async () => {
	let configured = 0
	const lookup = defineStepFactory('lookup', { mode: 'async' })
		.description('Lookup')
		.contract<{ input: string, output: number }>()
		.implement(({ step }) => () => {
			configured++
			return step(async ({ value, success }) => success(value.length))
		})
		.build()
	const v = createBuilder({ string }).register({ lookup })
	const a = v.async()
	expect(configured).toBe(0)
	expect(v.async()).toBe(a)
	expect('lookup' in v).toBe(false)
	expect('register' in a).toBe(false)
	expect('async' in a).toBe(false)
	const p = a.string().lookup()
	expect(configured).toBe(1)
	type _Async = Check<Eq<Extract<Awaited<ReturnType<typeof p.execute>>, { ok: true }>['value'], number>>
	expect(await p.execute('abc')).toEqual(success(3))
	expect(v.string().mode).toBe('sync')
	expect(a.string().mode).toBe('async')
	expect(await a.transformAsync(async x => x).execute(1)).toEqual(success(1))
	if (false) {
		// @ts-expect-error async factory unavailable in sync
		v.string().lookup()
		// @ts-expect-error async step unavailable in sync
		v.use(transformAsync(async x => x))
		// @ts-expect-error no extension after mode selection
		a.register({ trim })
		// @ts-expect-error no repeated mode selection
		a.async()
	}
})

it('registration snapshots native entries and rejects duplicates/reserved names', async () => {
	function native<I, V, E, M extends Mode, R extends Registry>(this: Context<I, V, E, M, R>): Builder<I, 'native', E, M, R> {
		return this.use(transform(() => 'native' as const))
	}
	const entry = { mode: 'sync' as const, method: native }
	const v = createBuilder({ native: entry })
	const extended = v.register({ string })
	entry.method = function () {
		throw new Error('must not observe mutation')
	}
	const p = v.input().native()
	type _Native = Check<Eq<ReturnType<typeof p.execute>, Result<'native', never>>>
	expect(p.execute(1)).toEqual(success('native'))
	expect(await extended.async().input().native().execute(1)).toEqual(success('native'))
	expect(() => v.register({ native: entry } as any)).toThrow(/duplicate registration/)
	expect(() => v.register({ async: string } as any)).toThrow(/reserved name/)
	expect(() => createBuilder({ register: string } as any)).toThrow(/reserved name/)
	expect(() => createBuilder({ bad: () => string() } as any)).toThrow(/unbranded factory/)
	const map = { string }
	const b = createBuilder(map)
	map.string = (() => {
		throw new Error('must not observe mutation')
	}) as unknown as typeof string
	expect(b.string().execute('a')).toEqual(success('a'))
})

it('retains distinct owned frozen fluent receivers and detached execution', () => {
	const receivers: Context<unknown, unknown, never, 'sync', Registry>[] = []
	function inspect(this: unknown) {
		const ctx = this as Context<unknown, unknown, never, 'sync', Registry>
		receivers.push(ctx)
		expect(ctx.execute(1)).toEqual(success(1))
		return ctx.use(transform(() => 'observed' as const))
	}
	const entry = { mode: 'sync' as const, method: inspect, factory() {
		throw new Error('native entry must not opt into the private fast path')
	} }
	const b = createBuilder({ inspect: entry })
	const first = b.inspect()
	const second = b.inspect()
	expect(receivers).toHaveLength(2)
	expect(receivers[0]).not.toBe(receivers[1])
	expect(first).not.toBe(second)
	expect(first.definition).not.toBe(second.definition)
	expect(first.definition.steps[0]).not.toBe(second.definition.steps[0])
	for (const p of [...receivers, first, second]) {
		expect(Object.getPrototypeOf(p)).toBe(Object.getPrototypeOf(first))
		expect(Object.keys(p)).toEqual(['mode', 'definition', 'execute', 'asStep', 'use'])
		expect(Object.isFrozen(p)).toBe(true)
		expect(Object.isFrozen(p.definition)).toBe(true)
		expect(Object.isFrozen(p.definition.steps)).toBe(true)
		for (const key of Object.keys(p)) {
			expect(Object.getOwnPropertyDescriptor(p, key)).toMatchObject({
				enumerable: true,
				writable: false,
				configurable: false,
			})
		}
	}
	const { execute, asStep } = first
	expect(execute(1)).toEqual(success('observed'))
	expect(asStep().definition.children[0]!.definition).toBe(first.definition)
	expect(createBuilder().use(first).execute(1)).toEqual(success('observed'))
	expect(() => createBuilder().use({ ...first })).toThrow(/unowned configured Step/)
	expect(receivers[0]!.definition.steps).toEqual([])
})

it('invokes root factories once, supports reentry and preserves owned Pipeline conversion', async () => {
	let configured = 0
	let reenter: () => void = () => {}
	const observed = defineStepFactory('observed', { mode: 'sync' })
		.description('Observed factory')
		.contract<{ input: unknown, output: number }>()
		.implement(({ step }) => () => {
			configured++
			reenter()
			return step(({ success }) => success(42))
		})
		.build()
	const b = createBuilder({ string, observed })
	reenter = () => expect(b.string().execute('inner')).toEqual(success('inner'))
	const p = b.observed()
	expect(configured).toBe(1)
	expect(p.execute(null)).toEqual(success(42))
	const q = b.use(p)
	expect(q.definition.steps[0]!.children[0]!.definition).toBe(p.definition)
	expect(q.execute(null)).toEqual(success(42))
	expect(await b.async().observed().execute(null)).toEqual(success(42))
	expect(configured).toBe(2)
	expect(() => b.use({ ...p })).toThrow(/unowned configured Step/)
	const marker = new Error('configuration error')
	reenter = () => {
		throw marker
	}
	expect(() => b.observed()).toThrow(marker)
	expect(configured).toBe(3)
})

it('retains empty receiver construction when fluent prototype assignment is observable', () => {
	const b = createBuilder({ string })
	const proto = Object.getPrototypeOf(b.input())
	let writes = 0
	Object.defineProperty(proto, 'mode', {
		configurable: true,
		get() { return undefined },
		set(value: Mode) {
			writes++
			Object.defineProperty(this, 'mode', { value, enumerable: true, configurable: true, writable: true })
		},
	})
	try {
		expect(b.string().execute('value')).toEqual(success('value'))
		expect(writes).toBe(2)
		expect(b.use(string()).execute('value')).toEqual(success('value'))
		expect(writes).toBe(4)
	}
	finally { Reflect.deleteProperty(proto, 'mode') }
	expect(b.string().execute('value')).toEqual(success('value'))
	expect(writes).toBe(4)
})

it('assigns fluent Pipeline properties through the prototype in a fixed order', () => {
	const b = createBuilder({ string })
	const proto = Object.getPrototypeOf(b.input())
	const keys = ['mode', 'definition', 'execute', 'asStep', 'use'] as const
	const writes: string[] = []
	for (const key of keys) {
		Object.defineProperty(proto, key, {
			configurable: true,
			get() { return undefined },
			set(value: unknown) {
				writes.push(key)
				Object.defineProperty(this, key, { value, enumerable: true, configurable: true, writable: true })
			},
		})
	}
	try {
		const p = b.input<string>().use(string())
		expect(writes).toEqual([...keys, ...keys])
		expect(Reflect.ownKeys(p)).toEqual([...keys])
		expect(p.execute('value')).toEqual(success('value'))
		expect(p.use.name).toBe('use')
		expect(Object.hasOwn(p.use, 'prototype')).toBe(false)
	}
	finally {
		for (const key of keys)
			Reflect.deleteProperty(proto, key)
	}
})
