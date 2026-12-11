export async function loadAdapter(name, valcheckerEntry) {
	if (name === 'stepweave') {
		const { createBuilder } = await import('stepweave')
		const { string, array, object, minLength } = await import('stepweave/validation')
		const { trim } = await import('stepweave/steps')
		const builder = createBuilder({ string, array, object, minLength, trim })
		return {
			string: () => builder.string(),
			trimMin: () => builder.string()
				.trim()
				.minLength(3),
			array: item => builder.array(item, 'collect-all'),
			object: shape => builder.object(shape, 'collect-all'),
			run: schema => input => schema.execute(input),
			ok: result => result.ok,
			value: result => result.value,
			issues: result => result.error,
			path: issue => issue.path,
		}
	}
	if (name === 'valchecker') {
		const { createValchecker, string, array, object, toTrimmed, isLengthAtLeast } = await import(valcheckerEntry)
		const builder = createValchecker({ steps: [string, array, object, toTrimmed, isLengthAtLeast] })
		return {
			string: () => builder.string(),
			trimMin: () => builder.string()
				.toTrimmed()
				.isLengthAtLeast(3),
			array: item => builder.array(item, { collectAllIssues: true }),
			object: shape => builder.object(shape, { collectAllIssues: true }),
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
			trimMin: () => v.pipe(v.string(), v.trim(), v.minLength(3)),
			array: v.array,
			object: v.object,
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
			trimMin: mini
				? () => z.string()
						.check(z.trim(), z.minLength(3))
				: () => z.string()
						.trim()
						.min(3),
			array: z.array,
			object: z.object,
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
