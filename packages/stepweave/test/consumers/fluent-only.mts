import type { ErrorOf, Input, Output, Step } from 'stepweave'
import { createBuilder, defineStepFactory } from 'stepweave'
import { trim } from 'stepweave/steps'
import { array, length, number, string } from 'stepweave/validation'

const assert = {
	deepEqual(a: unknown, b: unknown) {
		if (JSON.stringify(a) !== JSON.stringify(b))
			throw new Error('result/definition mismatch')
	},
	equal(a: unknown, b: unknown) {
		if (a !== b)
			throw new Error('expected equal')
	},
	throws(fn: () => unknown, pattern: RegExp) {
		try {
			fn()
		}
		catch (e) {
			if (e instanceof TypeError && pattern.test(e.message))
				return
			throw e
		}
		throw new Error('expected TypeError')
	},
}
type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
const v = createBuilder({ string, number, trim, array, length })
const name = v.string()
	.trim()
const typed = v.input<string>()
	.trim()
const fixed = v.array(v.number())
	.length(2)
const used = v.use(name)
const union = v.use(Math.random() > 0.5 ? name : v.number())
const unionStep = v.use(Math.random() > 0.5 ? string() : number())
type _Input = Check<Eq<Input<typeof typed>, string>>
type _Output = Check<Eq<Output<typeof fixed>, [number, number]>>
type _Use = Check<Eq<Output<typeof used>, string>>
type _Failure = Check<Eq<ErrorOf<typeof used>, ErrorOf<typeof name>>>
type _Union = Check<Eq<Output<typeof union>, string | number>>
type _UnionStep = Check<Eq<Output<typeof unionStep>, string | number>>
type _UnionFailure = Check<Eq<ErrorOf<typeof unionStep>, ErrorOf<typeof union>>>
const extended = v.use(fixed)
	.length(2)
type _Evidence = Check<Eq<Output<typeof extended>, [number, number]>>
const child = defineStepFactory('example/child', { mode: 'sync' })
	.description('Delegate to configured child')
	.contract<{ input: unknown, output: string, children: { child: Step<unknown, string, ErrorOf<typeof name>> }, failureOutput: { kind: 'forward' } }>()
	.failureOutput('forward')
	.implement(({ step }) => () => step({ children: { child: name }, execute: ({ value, children }) => children.child(value) }))
	.build()
const p = v.register({ child })
	.child()
assert.deepEqual(p.execute(' hi '), name.execute(' hi '))
assert.deepEqual(p.execute(1), name.execute(1))
assert.deepEqual(used.definition, v.use(name.asStep()).definition)
assert.throws(() => v.use({ ...name }), /unowned configured Step/)
assert.deepEqual(v.use(name)
	.execute(' hi '), { ok: true, value: 'hi' })
assert.equal(createBuilder({ text: string })
	.text().definition.steps[0]?.operation, 'string')
if (false) {
	const numeric = v.number()
	// @ts-expect-error wrong input
	numeric.use(typed)
	// @ts-expect-error async child in sync pipeline
	v.use(v.async()
		.string())
	// @ts-expect-error one branch incompatible
	v.use(Math.random() > 0.5 ? name : typed)
	// @ts-expect-error removed public API
	v.createPipeline()
}
// @ts-expect-error obsolete public builder
type _RemovedBuilder = typeof import('stepweave').createPipeline
// @ts-expect-error obsolete factory name
type _RemovedFactory = typeof import('stepweave').createStepFactory
void [union, unionStep, extended]
