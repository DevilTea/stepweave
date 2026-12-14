import { createBuilder } from 'stepweave'
import { trim } from 'stepweave/steps'
import { array, boolean, minLength, number, object, strictObject, string } from 'stepweave/validation'

const v = createBuilder({ array, boolean, minLength, number, object, string, strictObject, trim })

// Built in a loop: the plugin evaluates the module, so this is fine.
const tags = Object.fromEntries(['a', 'b', 'c'].map(key => [key, v.string()]))

export const User = v.object({
	name: v.string()
		.trim()
		.minLength(3),
	age: v.number(),
	tags: v.object(tags, 'collect-all'),
	items: v.array(v.strictObject({ id: v.string(), done: v.boolean() }), 'collect-all'),
}, 'collect-all')

export const Name = v.string()
	.trim()
	.minLength(3)
