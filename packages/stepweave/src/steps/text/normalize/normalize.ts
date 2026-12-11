import { defineStepFactory } from '../../../index'

type Form = 'NFC' | 'NFD' | 'NFKC' | 'NFKD'

export const normalize = /* @__PURE__ */ defineStepFactory('normalize', { mode: 'sync' })
	.description('Normalize Unicode text.')
	.contract<{ input: string, output: string, params: [form?: Form] }>()
	.implement(({ step }) => (form = 'NFC') => {
		if (form !== 'NFC' && form !== 'NFD' && form !== 'NFKC' && form !== 'NFKD')
			throw new TypeError('normalize() form must be NFC, NFD, NFKC, or NFKD')
		return step(({ value, success }) => success(value.normalize(form)))
	})
	.build()
