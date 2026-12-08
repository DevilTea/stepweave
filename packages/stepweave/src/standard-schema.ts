import type { StandardSchemaV1 } from '@standard-schema/spec'
import type { Mode, Result } from './internal/core'
import type { Pipeline } from './internal/pipeline'
import type { Issues } from './validation'

interface Schema<O, M extends Mode> { readonly '~standard': Omit<StandardSchemaV1.Props<unknown, O>, 'validate'> & { readonly validate: (value: unknown, options?: StandardSchemaV1.Options) => M extends 'sync' ? StandardSchemaV1.Result<O> : Promise<StandardSchemaV1.Result<O>> } }
export function toStandardSchema<O, E extends Issues<unknown>, M extends Mode>(pipeline: Pipeline<unknown, O, E, M>, format: (issue: NoInfer<E>[number], options?: StandardSchemaV1.Options) => string): Schema<O, M> {
	function convert(r: Result<O, E>, options?: StandardSchemaV1.Options): StandardSchemaV1.Result<O> {
		if (r.ok)
			return { value: r.value }
		if (!r.error.length)
			throw new TypeError('empty Issue list violates validation contract')
		return { issues: r.error.map(issue => ({ message: format(issue, options), path: [...issue.path] })) }
	}
	const validate = (value: unknown, options?: StandardSchemaV1.Options) => {
		const result = pipeline.execute(value)
		return pipeline.mode === 'async'
			? Promise.resolve(result)
					.then(r => convert(r, options))
			: convert(result as Result<O, E>, options)
	}
	return Object.freeze({ '~standard': Object.freeze({ version: 1 as const, vendor: 'stepweave', validate }) }) as Schema<O, M>
}
