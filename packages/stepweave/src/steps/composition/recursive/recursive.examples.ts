/* eslint-disable perfectionist/sort-imports -- Keep the test-only assertion outside the copyable usage region. */
import assert from 'node:assert/strict'
// #region usage
import type { ErrorOf } from 'stepweave'
import { createBuilder } from 'stepweave'
import { recursive } from 'stepweave/steps'
import { array, object, string, unknown } from 'stepweave/validation'

interface Tree { name: string, children: Tree[] }
const v = createBuilder({ recursive, array, object, string, unknown })
// Derive the local shape's failures without a recursive type equation.
const _local = v.object({ name: v.string(), children: v.array(v.unknown()) })
type TreeError = ErrorOf<typeof _local>
const tree = v.recursive<Tree, TreeError>(self => v.object({
	name: v.string(),
	children: v.array(self),
}))
const input = { name: 'root', children: [{ name: 'leaf', children: [] }] }
const result = tree.execute(input)
// #endregion usage
assert.deepEqual(result, { ok: true, value: input })
assert.deepEqual(tree.execute({ name: 'root', children: [{ name: 1, children: [] }] }), { ok: false, error: [{ path: ['children', 0, 'name'], cause: { code: 'notText', payload: { value: 1 } } }] })
export const definition = tree.definition.steps[0]!
