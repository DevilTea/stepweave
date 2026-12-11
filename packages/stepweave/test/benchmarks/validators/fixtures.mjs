export const adapters = ['stepweave', 'zod-classic', 'zod-mini', 'zod-compile', 'valibot', 'valchecker']
export const valcheckerCommit = '38a71630495b4a0f23bcc04d501810cfcd9e7b6c'

const keys = Array.from({ length: 10 }, (_, index) => `f${index}`)
const flat = api => api.object(Object.fromEntries(keys.map(key => [key, api.string()])))
function nested(api) {
	return api.object({
		name: api.trimMin(),
		items: api.array(api.object({ id: api.string(), label: api.trimMin() })),
	})
}
const flatData = index => Object.fromEntries(keys.map(key => [key, `value-${index}-${key}`]))
const flatInput = index => ({ ...flatData(index), extra: 1 })
function nestedInput(index) {
	return {
		name: ` name${index} `,
		extra: 1,
		items: [{ id: 'one', label: ' abc ', extra: 1 }, { id: 'two', label: ' def ' }],
	}
}

function valid(schema, input, output = input) {
	return { schema, input, output }
}

function invalid(schema, input, paths) {
	return { schema, input, paths }
}

const string = api => api.string()
const trimMin = api => api.trimMin()
const runtime = {
	'string': valid(string, i => `value${i}`),
	'string-failure': invalid(string, i => i, [[]]),
	'trim-min': valid(trimMin, i => ` abc${i} `, i => `abc${i}`),
	'trim-min-failure': invalid(trimMin, i => i % 2 ? ' x ' : ' y ', [[]]),
	'flat-10': valid(flat, flatInput, flatData),
	'flat-10-failure': invalid(flat, i => ({ ...flatInput(i), f0: 1, f9: null }), [['f0'], ['f9']]),
	'nested-array': valid(nested, nestedInput, i => ({
		name: `name${i}`,
		items: [{ id: 'one', label: 'abc' }, { id: 'two', label: 'def' }],
	})),
	'nested-array-failure': invalid(nested, i => ({
		...nestedInput(i),
		items: [{ id: 1, label: ' x ' }, { id: 'two', label: ' def ' }],
	}), [['items', 0, 'id'], ['items', 0, 'label']]),
}
export const fixtures = {
	...runtime,
	'construct-trim-min': { ...runtime['trim-min'], construct: true },
	'construct-flat-10': { ...runtime['flat-10'], construct: true },
	'construct-nested-array': { ...runtime['nested-array'], construct: true },
}
export const measurement = { inputs: 64, retained: 256, warmupMs: 150, sampleMs: 100, samples: 5, batches: 2 }
