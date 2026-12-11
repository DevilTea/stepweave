import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { mimeType } from 'stepweave/validation'

const pipeline = createBuilder({ mimeType })
	.input<{ type: string, name: string }>()
	.mimeType('image/*', 'application/pdf')
const result = pipeline.execute({ type: 'image/png', name: 'photo.png' })
// #endregion usage
assert.deepEqual(result, { ok: true, value: { type: 'image/png', name: 'photo.png' } })
const wrong = { type: 'text/plain', name: 'notes.txt' }
assert.deepEqual(pipeline.execute(wrong), { ok: false, error: [{ path: [], cause: { code: 'notMimeType', payload: { value: wrong, actual: 'text/plain', expected: ['image/*', 'application/pdf'] } } }] })
export const definition = pipeline.definition.steps.at(-1)!
