import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { object, parseJSON, string } from 'stepweave/validation'

const v = createBuilder({ string, parseJSON, object })
const parser = v.string()
	.parseJSON()
const pipeline = parser.object({ name: v.string() })
const result = pipeline.execute('{"name":"Ada"}')
// #endregion usage
assert.deepEqual(result, { ok: true, value: { name: 'Ada' } })
assert.equal(parser.execute('{').ok, false)
export const definition = parser.definition.steps.at(-1)!
