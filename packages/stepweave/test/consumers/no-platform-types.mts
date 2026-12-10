import type { Output } from 'stepweave'
import { createBuilder } from 'stepweave'
import { blob, file, number } from 'stepweave/validation'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
const v = createBuilder({ blob, file, number })
const _b = v.blob()
const _f = v.file()
const _n = v.number()
type _Blob = Check<Eq<Output<typeof _b>, unknown>>
type _File = Check<Eq<Output<typeof _f>, unknown>>
type _Number = Check<Eq<Output<typeof _n>, number>>
