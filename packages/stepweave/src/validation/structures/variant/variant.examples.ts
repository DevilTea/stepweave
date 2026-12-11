import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { literal, number, object, string, variant } from 'stepweave/validation'

const v = createBuilder({ variant, object, literal, number, string })
const pipeline = v.variant(
	'type',
	['click', v.object({ type: v.literal('click'), x: v.number() })],
	['keypress', v.object({ type: v.literal('keypress'), key: v.string() })],
)
const result = pipeline.execute({ type: 'click', x: 42 })
// #endregion usage
assert.deepEqual(result, { ok: true, value: { type: 'click', x: 42 } })
assert.deepEqual(pipeline.execute({ type: 'other' }), { ok: false, error: [{ path: ['type'], cause: { code: 'invalidDiscriminator', payload: { value: { type: 'other' }, discriminator: 'type', received: 'other', expected: ['click', 'keypress'] } } }] })
export const definition = pipeline.definition.steps.at(-1)!
