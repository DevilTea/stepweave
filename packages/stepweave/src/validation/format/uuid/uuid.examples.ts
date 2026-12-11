import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { string, uuid } from 'stepweave/validation'

const pipeline = createBuilder({ uuid, string })
	.string()
	.uuid()
const result = pipeline.execute('123e4567-e89b-12d3-a456-426614174000')
// #endregion usage
assert.deepEqual(result, { ok: true, value: '123e4567-e89b-12d3-a456-426614174000' })
assert.deepEqual(pipeline.execute('123e4567-e89b-92d3-a456-426614174000'), { ok: false, error: [{ path: [], cause: { code: 'notUuid', payload: { value: '123e4567-e89b-92d3-a456-426614174000' } } }] })
export const definition = pipeline.definition.steps.at(-1)!
