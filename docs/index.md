---
layout: home
hero:
  name: Stepweave
  text: Typed Result pipelines
  tagline: Fluent composition, selective imports, inspectable definitions — validation is just the beginning.
  actions:
    - theme: brand
      text: Get started
      link: /guide
    - theme: alt
      text: Explore Steps
      link: /reference/validation/primitives/string
    - theme: alt
      text: GitHub
      link: https://github.com/DevilTea/stepweave
features:
  - title: Fluent, scoped authoring
    details: Compose named Steps through immutable, reusable builder roots. Register only the capabilities your pipeline needs.
  - title: Typed success and failure
    details: Carry inferred input, output and declared failure codes through each operation. Recover explicitly rather than implicitly swallowing exceptions.
  - title: Inspectable by design
    details: Inspect configured Definition graphs, child roles and failure inventories. Runtime ownership is private; metadata is not executable serialization.
  - title: Domain-neutral core
    details: Build data validation, transformation or other Result-based workflows with the same pipeline model.
---

## A small pipeline

```ts
import { createBuilder } from 'stepweave'
import { trim } from 'stepweave/steps'
import { minLength, string } from 'stepweave/validation'

const v = createBuilder({ string, trim, minLength })
const name = v.string()
	.trim()
	.minLength(3)
name.execute(' Ada ') // { ok: true, value: 'Ada' }
```

Stepweave is in first-release preparation. The npm package has not yet been published. [Read about the design goals](/concepts), [runtime compatibility](/compatibility), or [the complete Step reference](/reference/validation/primitives/string).
