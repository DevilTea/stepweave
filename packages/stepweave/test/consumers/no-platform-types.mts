import type { Output } from 'stepweave'
import { createBuilder } from 'stepweave'
import { blob, file, jwtFormat, number, url } from 'stepweave/validation'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
const v = createBuilder({ blob, file, jwtFormat, number, url })
const _b = v.blob()
const _f = v.file()
const _n = v.number()
type _Blob = Check<Eq<Output<typeof _b>, unknown>>
type _File = Check<Eq<Output<typeof _f>, unknown>>
type _Number = Check<Eq<Output<typeof _n>, number>>

const _url = v.input<'https://example.com'>()
	.url()
type _URL = Check<Eq<Output<typeof _url>, 'https://example.com'>>
const _jwt = v.input<'abc'>()
	.jwtFormat()
type _JWT = Check<Eq<Output<typeof _jwt>, 'abc'>>
