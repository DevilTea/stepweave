import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { json, string } from 'stepweave/validation'

const v = createBuilder({ string, json })
const pipeline = v.string()
	.json()
const result = pipeline.execute(' {"name":"Ada"} ')
// #endregion usage
assert.deepEqual(result, { ok: true, value: ' {"name":"Ada"} ' })
const invalid = pipeline.execute('{')
assert(!invalid.ok)
assert.equal(invalid.error[0].cause.code, 'invalidJSON')
export const definition = pipeline.definition.steps.at(-1)!
