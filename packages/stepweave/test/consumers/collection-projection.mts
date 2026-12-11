import type { ErrorOf, Output } from 'stepweave'
import { createBuilder, success } from 'stepweave'
import { slice, toArray, toEntries, toKeys, toLength, toSize, toValues } from 'stepweave/steps'
import { array, length, number } from 'stepweave/validation'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
const v = createBuilder({ toLength, toSize, toArray, toEntries, toKeys, toValues, slice, array, length, number })
const count = v.array(v.number())
	.length(3)
	.toLength()
const tuple = v.input<readonly [1, 2]>()
	.toLength()
const size = v.input<{ size: 7 }>()
	.toSize()
const fromSet = v.input<ReadonlySet<'a' | 'b'>>()
	.toArray()
const fromMap = v.input<ReadonlyMap<string, number>>()
	.toArray()
const fromString = v.input<string>()
	.toArray()
const entries = v.input<ReadonlySet<1 | 2>>()
	.toEntries()
const keys = v.input<ReadonlyMap<'a' | 'b', number>>()
	.toKeys()
const values = v.input<readonly [1, 2]>()
	.toValues()
const combined = v.input<ReadonlyMap<string, number> | ReadonlySet<boolean>>()
	.toEntries()
const str = v.input<'hello'>()
	.slice(-2)
const list = v.input<readonly [1, 2, 3]>()
	.slice(1, 2)
const both = v.input<string | readonly number[]>()
	.slice()
const direct = toLength()
	.run(success([1, 2] as const))
const alias = createBuilder()
	.register({ items: toArray })
	.input<ReadonlySet<1 | 2>>()
	.items()
type _Count = Check<Eq<Output<typeof count>, 3>>
type _Tuple = Check<Eq<Output<typeof tuple>, 2>>
type _Size = Check<Eq<Output<typeof size>, 7>>
type _Set = Check<Eq<Output<typeof fromSet>, ('a' | 'b')[]>>
type _Map = Check<Eq<Output<typeof fromMap>, [string, number][]>>
type _Text = Check<Eq<Output<typeof fromString>, string[]>>
type _Entries = Check<Eq<Output<typeof entries>, [1 | 2, 1 | 2][]>>
type _Keys = Check<Eq<Output<typeof keys>, ('a' | 'b')[]>>
type _Values = Check<Eq<Output<typeof values>, (1 | 2)[]>>
type _Combined = Check<Eq<Output<typeof combined>, [string, number][] | [boolean, boolean][]>>
type _SliceString = Check<Eq<Output<typeof str>, string>>
type _SliceArray = Check<Eq<Output<typeof list>, (1 | 2 | 3)[]>>
type _SliceUnion = Check<Eq<Output<typeof both>, string | number[]>>
type _Direct = Check<Eq<Extract<typeof direct, { ok: true }>['value'], 2>>
type _Alias = Check<Eq<Output<typeof alias>, (1 | 2)[]>>
type _NoFailure = Check<Eq<ErrorOf<typeof tuple | typeof size | typeof fromSet | typeof entries | typeof keys | typeof values | typeof str>, never>>
if (false) {
	v.input<number>()
		// @ts-expect-error non-iterable
		.toArray()
	v.input<{ length: string }>()
		// @ts-expect-error nonnumeric length
		.toLength()
	v.input<{ a: 1 }>()
		// @ts-expect-error no object fallback
		.toKeys()
	v.input<number>()
		// @ts-expect-error wrong receiver
		.slice()
	// @ts-expect-error wrong bound
	slice('1')
	// @ts-expect-error only two bounds
	slice(1, 2, 3)
	v.input<AsyncIterable<number>>()
		// @ts-expect-error no async iteration
		.toArray()
	// @ts-expect-error unknown receiver
	v.toLength()
}
const tests = [
	[count.execute([1, 2, 3]), success(3)],
	[tuple.execute([1, 2]), success(2)],
	[size.execute({ size: 7 }), success(7)],
	[fromSet.execute(new Set(['b', 'a'] as const)), success(['b', 'a'])],
	[fromMap.execute(new Map([['a', 1]])), success([['a', 1]])],
	[fromString.execute('🙂a'), success(['🙂', 'a'])],
	[entries.execute(new Set([1, 2] as const)), success([[1, 1], [2, 2]])],
	[keys.execute(new Map([['b', 2], ['a', 1]])), success(['b', 'a'])],
	[values.execute([1, 2]), success([1, 2])],
	[combined.execute(new Set([true])), success([[true, true]])],
	[str.execute('hello'), success('lo')],
	[list.execute([1, 2, 3]), success([2])],
	[both.execute([1, 2]), success([1, 2])],
	[alias.execute(new Set([1, 2] as const)), success([1, 2])],
	[direct, success(2)],
]
for (const [actual, expected] of tests) {
	if (JSON.stringify(actual) !== JSON.stringify(expected))
		throw new Error('collection projection mismatch')
}
