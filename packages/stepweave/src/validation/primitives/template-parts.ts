// Declarative lexical slots, not executable Steps. A structural copy is accepted.
function createTemplateParts() {
	return Object.freeze({
		string: Object.freeze({ kind: 'string' } as const),
		number: Object.freeze({ kind: 'number' } as const),
		bigint: Object.freeze({ kind: 'bigint' } as const),
		boolean: Object.freeze({ kind: 'boolean' } as const),
	})
}

export const templatePart = /* @__PURE__ */ createTemplateParts()
export type TemplateSlot = (typeof templatePart)[keyof typeof templatePart]
export type TemplateLiteralValue = string | number | bigint | boolean | null | undefined
export type TemplateAtom = TemplateLiteralValue | TemplateSlot
export type TemplatePart = TemplateAtom | readonly [TemplateAtom, ...TemplateAtom[]]
