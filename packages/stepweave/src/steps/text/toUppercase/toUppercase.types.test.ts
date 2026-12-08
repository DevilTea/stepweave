import type { ErrorOf, Result } from '../../../index'
import { expectTypeOf } from 'vitest'
import { createBuilder, createPipeline } from '../../../index'
import { literal, string } from '../../../validation'
import { toUppercase } from './toUppercase'

const p = createPipeline({ mode: 'sync', steps: [toUppercase()] })
expectTypeOf(p.execute).returns.toEqualTypeOf<Result<string, never>>()
const f = createBuilder({ mode: 'sync', methods: { string, toUppercase } })
	.input()
	.string()
	.toUppercase()
expectTypeOf(f.execute).returns.toEqualTypeOf<Result<string, ErrorOf<ReturnType<typeof string>>>>()
// @ts-expect-error numeric input is incompatible with uppercase
createPipeline({ mode: 'sync', steps: [literal(1), toUppercase()] })
