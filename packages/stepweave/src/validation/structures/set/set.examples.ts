import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { set, string } from 'stepweave/validation'

const v = createBuilder({ set, string })
const pipeline = v.set(v.string()
	.transform(value => value.toUpperCase()))
const result = pipeline.execute(new Set(['a', 'b']))
const deduped = v.set(v.string()
	.transform(value => value.toUpperCase()), { onDuplicate: 'dedupe' })
	.execute(new Set(['a', 'A', 'b']))
// #endregion usage
assert.deepEqual(result, { ok: true, value: new Set(['A', 'B']) })
assert.deepEqual(deduped, { ok: true, value: new Set(['A', 'B']) })
export const definition = pipeline.definition.steps[0]!
