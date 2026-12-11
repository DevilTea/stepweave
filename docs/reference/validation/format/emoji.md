# emoji

Emoji sequence text

One or more emoji sequences. Structural mode (default) uses the legacy UTS #51-inspired sequence grammar, including non-RGI ZWJ chains and arbitrary regional indicator pairs. RGI mode uses the runtime Unicode RGI_Emoji property minus standalone emoji components. Empty text, standalone components and mixed ordinary text fail. Both modes preserve input type and text. Unicode data depends on runtime. Unsupported RegExp syntax or invalid mode throws TypeError at configuration; no silent fallback, full Unicode conformance or rendering guarantee.

**Execution mode:** sync

## Usage

```ts
import { createBuilder } from 'stepweave'
import { emoji, string } from 'stepweave/validation'

const pipeline = createBuilder({ emoji, string })
	.string()
	.emoji('structural')
const result = pipeline.execute('😀‍🚀')
```

## Factory signature

```ts
<const A extends [mode?: Mode | undefined]>(...params: A): DependentStep<AtArgs<EmojiContract, A>, "sync">
```

## Own failures

- `notEmoji`: Expected emoji sequence text in configured mode
