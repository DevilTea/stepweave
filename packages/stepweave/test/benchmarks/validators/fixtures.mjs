export const adapters = ['stepweave', 'stepweave-compiled', 'zod-classic', 'zod-mini', 'zod-compile', 'valibot', 'valchecker']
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
// The shared object case of moltar/typescript-runtime-type-benchmarks (MIT),
// commit f398533: the same data and the same two schemas, loose (unknown keys
// removed from the output) and strict (unknown keys rejected). That suite
// times only valid data; the unknown-key and invalid variants here are its
// semantic tests, timed as well.
const rtbLongString = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur. Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum. Vivendum intellegat et qui, ei denique consequuntur vix. Semper aeterno percipit ut his, sea ex utinam referrentur repudiandae. No epicuri hendrerit consetetur sit, sit dicta adipiscing ex, in facete detracto deterruisset duo. Quot populo ad qui. Sit fugit nostrum et. Ad per diam dicant interesset, lorem iusto sensibus ut sed. No dicam aperiam vis. Pri posse graeco definitiones cu, id eam populo quaestio adipiscing, usu quod malorum te. Ex nam agam veri, dicunt efficiantur ad qui, ad legere adversarium sit. Commune platonem mel id, brute adipiscing duo an. Vivendum intellegat et qui, ei denique consequuntur vix. Offendit eleifend moderatius ex vix, quem odio mazim et qui, purto expetendis cotidieque quo cu, veri persius vituperata ei nec. Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur.'
function rtbData() {
	return {
		number: 1,
		negNumber: -1,
		maxNumber: Number.MAX_VALUE,
		string: 'string',
		longString: rtbLongString,
		boolean: true,
		deeplyNested: { foo: 'bar', num: 1, bool: false },
	}
}
function rtbSchema(api, object) {
	return object({
		number: api.number(),
		negNumber: api.number(),
		maxNumber: api.number(),
		string: api.string(),
		longString: api.string(),
		boolean: api.boolean(),
		deeplyNested: object({ foo: api.string(), num: api.number(), bool: api.boolean() }),
	})
}
const rtbLoose = api => rtbSchema(api, api.object)
const rtbStrict = api => rtbSchema(api, api.strictObject)
function rtbUnknownKeys() {
	const data = rtbData()
	return { ...data, extraAttribute: 'foo', deeplyNested: { ...data.deeplyNested, extraNestedAttribute: 'bar' } }
}
const rtb = {
	'rtb-parse-safe': valid(rtbLoose, rtbData),
	'rtb-parse-safe-unknown-keys': valid(rtbLoose, rtbUnknownKeys, rtbData),
	'rtb-parse-safe-failure': invalid(rtbLoose, () => ({ ...rtbData(), number: 'foo' }), [['number']]),
	'rtb-parse-strict': valid(rtbStrict, rtbData),
}

export const fixtures = {
	...runtime,
	...rtb,
	'construct-trim-min': { ...runtime['trim-min'], construct: true },
	'construct-flat-10': { ...runtime['flat-10'], construct: true },
	'construct-nested-array': { ...runtime['nested-array'], construct: true },
}
export const measurement = { inputs: 64, retained: 256, warmupMs: 150, sampleMs: 100, samples: 5, batches: 2 }
