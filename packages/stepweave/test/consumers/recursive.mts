/* eslint-disable antfu/no-top-level-await -- Packed async outer pipeline assertion. */
import type { ErrorOf, Input, Output, Step } from 'stepweave'
import { createBuilder, success } from 'stepweave'
import { recursive } from 'stepweave/steps'
import { array, object, string, unknown } from 'stepweave/validation'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
interface Tree { name: string, children: Tree[] }
const v = createBuilder({ recursive, array, object, string, unknown })
const _local = v.object({ name: v.string(), children: v.array(v.unknown()) })
type TreeError = ErrorOf<typeof _local>
let escaped!: Step<unknown, Tree, TreeError>
const tree = v.recursive<Tree, TreeError>((self) => {
	escaped = self
	return v.object({ name: v.string(), children: v.array(v.use(self)) })
})
type _Input = Check<Eq<Input<typeof tree>, unknown>>
type _Output = Check<Eq<Output<typeof tree>, Tree>>
type _Error = Check<Eq<ErrorOf<typeof tree>, TreeError>>
const input: Tree = { name: 'leaf', children: [] }
const result = tree.execute(input)
if (!result.ok || result.value.name !== input.name)
	throw new Error('Recursive success mismatch')
const invalid = tree.execute({ name: 'root', children: [{ name: 1, children: [] }] })
if (invalid.ok || invalid.error[0].path.join('.') !== 'children.0.name')
	throw new Error('Recursive path mismatch')
const cyclic: Tree = { name: 'cycle', children: [] }
cyclic.children.push(cyclic)
function throws(fn: () => unknown) {
	try {
		fn()
	}
	catch (e) {
		if (e instanceof TypeError)
			return
		throw e
	}
	throw new Error('Expected TypeError')
}
throws(() => tree.execute(cyclic))
throws(() => escaped.run(success(input)))
throws(() => v.use(escaped))
if (!(await v.async()
	.use(tree)
	.execute(input)).ok) {
	throw new Error('Closed sync recursive pipeline in async failed')
}
const _count = v.input<number>()
	.recursive<string, never>(() => v.input<number>()
		.transform(String))
type _Context = Check<Eq<Input<typeof _count>, number>>
const _direct = recursive<string, never, number>(() => v.input<number>()
	.transform(String))
type _Direct = Check<Eq<Input<typeof _direct>, number>>
if (false) {
	// @ts-expect-error errors cannot be erased
	v.recursive<Tree, never>(self => v.object({ name: v.string(), children: v.array(self) }))
	// @ts-expect-error omitted contract
	v.recursive(() => v.string())
	// @ts-expect-error async body
	v.recursive<Tree, TreeError>(self => v.async()
		.use(self))
}
