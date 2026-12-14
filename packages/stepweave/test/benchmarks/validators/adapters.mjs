// Spike: the executor that the compile-time plugin would emit for the
// schema, loaded here through new Function in place of the built module.
async function compiledRunner() {
	const { generateExecutorFactory } = await import('stepweave/compile')
	return (schema) => {
		const source = generateExecutorFactory(schema)
		if (!source)
			throw new TypeError('schema outside the compiled set')
		// eslint-disable-next-line no-new-func -- stands in for the emitted module.
		return new Function(`return ${source}`)()(input => schema.execute(input))
	}
}

export async function loadAdapter(name, valcheckerEntry) {
	if (name === 'stepweave' || name === 'stepweave-compiled') {
		const { createBuilder } = await import('stepweave')
		const { string, number, boolean, array, object, strictObject, minLength } = await import('stepweave/validation')
		const { trim } = await import('stepweave/steps')
		const builder = createBuilder({ string, number, boolean, array, object, strictObject, minLength, trim })
		return {
			string: () => builder.string(),
			number: () => builder.number(),
			boolean: () => builder.boolean(),
			trimMin: () => builder.string()
				.trim()
				.minLength(3),
			array: item => builder.array(item, 'collect-all'),
			object: shape => builder.object(shape, 'collect-all'),
			strictObject: shape => builder.strictObject(shape, 'collect-all'),
			run: name === 'stepweave'
				? schema => input => schema.execute(input)
				: await compiledRunner(),
			ok: result => result.ok,
			value: result => result.value,
			issues: result => result.error,
			path: issue => issue.path,
		}
	}
	if (name === 'valchecker') {
		const { createValchecker, string, number, boolean, array, object, strictObject, toTrimmed, isLengthAtLeast } = await import(valcheckerEntry)
		const builder = createValchecker({ steps: [string, number, boolean, array, object, strictObject, toTrimmed, isLengthAtLeast] })
		return {
			string: () => builder.string(),
			number: () => builder.number(),
			boolean: () => builder.boolean(),
			trimMin: () => builder.string()
				.toTrimmed()
				.isLengthAtLeast(3),
			array: item => builder.array(item, { collectAllIssues: true }),
			object: shape => builder.object(shape, { collectAllIssues: true }),
			strictObject: shape => builder.strictObject(shape, { collectAllIssues: true }),
			run: schema => input => schema.execute(input),
			ok: result => !('issues' in result),
			value: result => result.value,
			issues: result => result.issues,
			path: issue => issue.path,
		}
	}
	if (name === 'valibot') {
		const v = await import('valibot')
		const config = { abortEarly: false, abortPipeEarly: false }
		return {
			string: v.string,
			number: v.number,
			boolean: v.boolean,
			trimMin: () => v.pipe(v.string(), v.trim(), v.minLength(3)),
			array: v.array,
			object: v.object,
			strictObject: v.strictObject,
			run: schema => input => v.safeParse(schema, input, config),
			ok: result => result.success,
			value: result => result.output,
			issues: result => result.issues,
			path: issue => issue.path?.map(item => item.key) ?? [],
		}
	}
	if (name === 'zod-classic' || name === 'zod-compile' || name === 'zod-mini') {
		const mini = name === 'zod-mini'
		const z = mini ? await import('zod/mini') : await import('zod')
		return {
			string: z.string,
			number: z.number,
			boolean: z.boolean,
			trimMin: mini
				? () => z.string()
						.check(z.trim(), z.minLength(3))
				: () => z.string()
						.trim()
						.min(3),
			array: z.array,
			object: z.object,
			strictObject: z.strictObject,
			run(schema) {
				const parser = name === 'zod-compile' ? z.compile(schema) : schema
				return input => parser.safeParse(input)
			},
			ok: result => result.success,
			value: result => result.data,
			issues: result => result.error.issues,
			path: issue => issue.path,
		}
	}
	throw new TypeError(`Unknown adapter: ${name}`)
}
