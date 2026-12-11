import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { mapItems } from 'stepweave/validation'

const pipeline = createBuilder({ mapItems })
	.input<ReadonlySet<string>>()
	.mapItems(item => item.toLowerCase(), { onDuplicate: 'dedupe' })
const result = pipeline.execute(new Set(['A', 'a']))
// #endregion usage
assert.deepEqual(result, { ok: true, value: new Set(['a']) })
export const definition = pipeline.definition.steps[0]!
