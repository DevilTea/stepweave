/* eslint-disable style/newline-per-chained-call -- Keep negative type contracts on the asserted line. */
import type { Bound, Configured, Generic, Next, Own, Result } from './index'
import type { FluentOverride } from './internal/pipeline'
import assert from 'node:assert/strict'
import { it } from 'vitest'
import { createBuilder, defineStepFactory, success } from './index'
import { minLength, string } from './validation'

it('author-owned fluent types and trusted override boundary', async () => {
	type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
	type Check<T extends true> = T
	// Convenience alias is optional; otherwise use ordinary Builder<...>.
	interface EchoContract extends Generic<{ T: string | number }> { input: unknown, output: this['generics']['T'], factory: <T extends string | number>(x: T) => Configured<Bound<EchoContract, { T: T }>, 'sync'> }
	interface EchoFluent extends FluentOverride { method: <const T extends string | number>(x: T) => Next<this, T> }
	const echoAuthor = defineStepFactory('echo', { mode: 'sync' })
		.description('Echo')
		.contract<EchoContract>()
		.implement(({ step }) => <T extends string | number>(x: T) => step<{ T: T }>(({ success }) => success(x)))
	const unadapted = echoAuthor.build()
	const echo = echoAuthor.fluentOverride<EchoFluent>()
		.build()
	const b = createBuilder({ echo, minLength, string })
	const r = b
		.echo('hello')
		.minLength(1)
	type _Echo = Check<Eq<ReturnType<typeof r.execute>, Result<'hello', import('./validation').Issues<Own<{ notMinLength: { value: 'hello', minimum: 1, length: number } }>>>>>
	assert.deepEqual(r.execute(null), success('hello'))
	assert.deepEqual(echo('hello')
		.run(success(null)), unadapted('hello')
		.run(success(null)))
	assert.deepEqual(echo('hello').definition, unadapted('hello').definition)
	type Converted<V> = V extends string ? number : string
	interface ConvertFluent extends FluentOverride { method: () => Next<this, Converted<this['value']>> }
	const convert = defineStepFactory('convert', { mode: 'sync' })
		.description('convert')
		.contract<{ cases: { text: { input: string, output: number }, num: { input: number, output: string } } }>()
		.cases({ text: { match: v => typeof v === 'string' }, num: { match: v => typeof v === 'number' } })
		.implement(({ step }) => () => step({ text: ({ value, success }) => success(value.length), num: ({ value, success }) => success(String(value)) }))
		.fluentOverride<ConvertFluent>()
		.build()
	const cb = createBuilder({ convert, minLength })
	const c = cb.input<string>()
		.convert()
	const n = cb.input<number>()
		.convert()
		.minLength(1)
	type _C = Check<Eq<ReturnType<typeof c.execute>, Result<number, never>>>
	type _N = Check<Eq<ReturnType<typeof n.execute>, Result<string, import('./validation').Issues<Own<{ notMinLength: { value: string, minimum: 1, length: number } }>>>>>
	assert.deepEqual(c.execute('abc'), success(3))
	assert.deepEqual(n.execute(12), success('12'))
	interface Fixed { input: number, output: number, params: [n: number] }
	interface FixedFluent extends FluentOverride { method: (n: 1 | 2) => Next<this, number> }
	const fixed = defineStepFactory('fixed', { mode: 'sync' })
		.description('fixed')
		.contract<Fixed>()
		.implement(({ step }) => n => step(({ value, success }) => success(value + n)))
		.fluentOverride<FixedFluent>()
		.build()
	const fb = createBuilder({ fixed })
	assert.deepEqual(fb.input<number>()
		.fixed(1)
		.execute(2), success(3))
	if (false) {
		// @ts-expect-error generic without explicit adapter conservatively standalone-only
		createBuilder({ unadapted })
		// @ts-expect-error wrong arg
		b.input().echo(true)
		// @ts-expect-error wrong input type
		cb.input<boolean>().convert()
		// @ts-expect-error override narrowed argument
		fb.input<number>().fixed(3)
		// @ts-expect-error override still subject to factory input gate
		fb.input<string>().fixed(1)
		// @ts-expect-error no second override phase
		echoAuthor.fluentOverride<EchoFluent>().fluentOverride<EchoFluent>()
		// @ts-expect-error original implementation checked even with later override
		defineStepFactory('bad', { mode: 'sync' }).description('bad').contract<Fixed>().implement(({ step }) => _n => step(({ success }) => success('bad'))).fluentOverride<FixedFluent>()
	}

	const mixed = cb.input<string | number>()
		.convert()
	type _Mixed = Check<Eq<ReturnType<typeof mixed.execute>, Result<string | number, never>>>
	assert.deepEqual(mixed.execute('abc'), success(3))
	assert.deepEqual(mixed.execute(2), success('2'))
	interface AsyncContract { input: unknown, output: string }
	interface AsyncFluent extends FluentOverride { method: () => Next<this, string> }
	const asyncStep = defineStepFactory('async', { mode: 'async' })
		.description('async')
		.contract<AsyncContract>()
		.implement(({ step }) => () => step(async ({ success }) => success('ok')))
		.fluentOverride<AsyncFluent>()
		.build()
	const ap = createBuilder({ asyncStep, minLength }).async()
		.input()
		.asyncStep()
		.minLength(1)
	type _Async = Check<Eq<ReturnType<typeof ap.execute>, Promise<Result<string, import('./validation').Issues<Own<{ notMinLength: { value: string, minimum: 1, length: number } }>>>>>>
	assert.deepEqual(await ap.execute(null), success('ok'))
	if (false) {
		// @ts-expect-error override cannot change runtime mode
		createBuilder({ asyncStep }).input().asyncStep()
	}
	interface EchoOverloads extends FluentOverride {
		// eslint-disable-next-line ts/method-signature-style -- Native overloaded methods preserve polymorphic this.
		method(value: string): Next<this, string>
		// eslint-disable-next-line ts/method-signature-style -- Native overloaded methods preserve polymorphic this.
		method(value: number): Next<this, number>
	}
	const overloaded = echoAuthor.fluentOverride<EchoOverloads>()
		.build()
	const ob = createBuilder({ echo: overloaded, minLength })
	const os = ob
		.echo('x')
		.minLength(1)
	const on = ob
		.echo(1)
	type _OS = Check<Eq<ReturnType<typeof os.execute>, Result<string, import('./validation').Issues<Own<{ notMinLength: { value: string, minimum: 1, length: number } }>>>>>
	type _ON = Check<Eq<ReturnType<typeof on.execute>, Result<number, never>>>
	assert.deepEqual(os.execute(null), success('x'))
	assert.deepEqual(on.execute(null), success(1))
	if (false) {
		// @ts-expect-error invalid overload
		ob.echo(false)
	}
	interface WrongFluent extends FluentOverride { method: (n: string) => Next<this, string> }
	const wrong = defineStepFactory('wrong', { mode: 'sync' })
		.description('wrong')
		.contract<Fixed>()
		.implement(({ step }) => n => step(({ value, success }) => success(value * n)))
		.fluentOverride<WrongFluent>()
		.build()
	const wrongP = createBuilder({ wrong })
		.input<number>()
		.wrong('abc')
	const staticallyString: Result<string, never> = wrongP.execute(2)
	assert.deepEqual(staticallyString, success(NaN)) // Explicit override is intentionally trusted.
})
