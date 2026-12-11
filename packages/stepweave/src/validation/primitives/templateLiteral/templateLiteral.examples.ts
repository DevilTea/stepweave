/* eslint-disable no-template-curly-in-string -- Expected rendered template grammar. */
import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { templateLiteral, templatePart } from 'stepweave/validation'

const v = createBuilder({ templateLiteral })
const pipeline = v.templateLiteral(['ID-', templatePart.number, ['px', 'em']])
const result = pipeline.execute('ID-42px')
// #endregion usage
assert.deepEqual(result, { ok: true, value: 'ID-42px' })
assert.deepEqual(pipeline.execute('bad'), { ok: false, error: [{ path: [], cause: { code: 'notTemplateLiteral', payload: { value: 'bad', template: '`ID-${number}${"px" | "em"}`' } } }] })
export const definition = pipeline.definition.steps.at(-1)!
