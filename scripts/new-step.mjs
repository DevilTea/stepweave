import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'

const [domain, group, name, ...rest] = process.argv.slice(2)
assert(!rest.length && ['steps', 'validation'].includes(domain) && /^[a-z][a-z0-9-]*$/.test(group ?? '') && /^[a-z][A-Za-z0-9]*$/.test(name ?? ''), 'Usage: pnpm new:step <steps|validation> <group> <camelCaseName>')
const dir = path.join('packages/stepweave/src', domain, group, name)
const groups = fs.readdirSync(path.join('packages/stepweave/src', domain), { withFileTypes: true })
	.filter(e => e.isDirectory())
assert(!groups.some(g => fs.existsSync(path.join('packages/stepweave/src', domain, g.name, name))), 'duplicate unit name')
const factory = domain === 'validation' ? 'defineValidationStepFactory' : 'defineStepFactory'
const importPath = domain === 'validation' ? '../../../validation-authoring' : '../../../index'
const files = {
	'.ts': `import { ${factory} } from '${importPath}'
${domain === 'validation' ? 'import type { ValidationContract } from \'../../../validation-authoring\'\n' : ''}
export const ${name} = /* @__PURE__ */ ${factory}('${name}', { mode: 'sync' })
 .description('TODO: describe the step')
 .contract<{ input: unknown, output: unknown }${domain === 'validation' ? ' & ValidationContract' : ''}>()
 .implement(({ step }) => () => step(() => { throw new Error('TODO: implement ${name}') }))
 .build()
`,
	'.unit.test.ts': `import { it } from 'vitest'
it('${name}: replace with discriminating contract assertions', () => { throw new Error('TODO: test ${name}') })
`,
	'.examples.ts': `// #region usage
import { createBuilder } from 'stepweave'
import { ${name} } from 'stepweave/${domain}'
const pipeline = createBuilder({ ${name} }).${name}()
// #endregion usage
export const definition = pipeline.definition.steps[0]!
throw new Error('TODO: verify example')
`,
	'.doc.md': 'TODO: Explain semantics and edge cases.\n',
}
fs.mkdirSync(dir, { recursive: true })
for (const [suffix, content] of Object.entries(files))fs.writeFileSync(path.join(dir, name + suffix), content, { flag: 'wx' })
console.log('Created', dir, '— complete implementation, test, example and narrative before verification.')
