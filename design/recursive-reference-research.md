# Recursive pipeline reference research (RR1–RR4; accepted 2026-12-11)

Historical prototype research for CM4; RR1–RR4 subsequently accepted. General Core must remain domain-independent.
The prototype uses only existing exported factories against built declarations;
no production Core changes or new public API.

## RR1: configuration-time lexical binding, not execution-time construction

A candidate `recursive<Output, Error>(self => body)` creates an owned success
Step reference, builds its body once, and returns an owned wrapper Step.
Existing Fluent .use and structural combinators already accept owned Steps;
the callback is configuration-time only. Eager body creation detects invalid
config before execution. The body may not call the self reference while
constructing it. A leaked reference outside a binding has no execution context.
Prefer one self-binding initially; mutual recursion across arbitrary bindings
requires a separate group API and is not experimentally verified here.

A more guided authoring shape can instead declare mode and contract in stages:
`defineRecursive({mode:'sync'}).contract<{input: unknown, output: Tree, error: TreeError}>().build(self => v.object(...))`.
The function and step names are illustrative; settle public syntax separately.
A general binding needs explicit input/output/error and mode (unknown input
may be a convenience default), not a validation-only dependency.

## RR2: explicit recursive contract at feedback edge

The forward reference needs a known input, output and failure type. Check
that the configured body is assignable to these declared types; reject an
incompatible output, missing failure union member or async body in a
sync binding. Nonrecursive descendants retain existing fluent inference.
Recursive structural output and nested error paths were verified.

Do not pretend self has error never to infer the final union. The probe
simulates this inference trick: recover(error => error) then infers never
output and the outer declared Tree, yet on failure returns an actual issue
array into a child slot. This is a concrete type-soundness counterexample,
not just a TypeScript inference limitation. Using unknown avoids that
unsoundness but erases the exact error union. Keep an explicit typed
feedback edge; allow type aliases deriving error unions from nonrecursive
leaf factories where useful. No new Emit mechanism.

## RR3: finite reference graph, not object cycles or opaque deferred callbacks

The prototype uses a private symbol token in the two configured Definition
param lists; root owns body via ordinary child edge, reference is a leaf.
The configured tree walks to finite completion without executing user code.
A sample projection maps the symbol to graph-local numeric ID and reaches
the reference and binding once. This demonstrates topology, NOT a general
JSON serialization of Definition params (existing params may contain
pipelines, symbols and executable callbacks).

Production must make binder/reference metadata explicit and immutable,
validate lexical ownership and resolution at configuration, and let
inspectors traverse resolved graph edges with visited identities. An
unrecognized reference cannot advertise an empty transitive failure set:
the binder's body supplies the transitive metadata. Names are optional
labels, not binding identities. Do not implement portable JSON Schema or
JIT here; these can consume explicitly resolved graph edges later.

Compare alternatives:

- Runtime lazy factory: easy initial API, but changes graph every execution,
  hides children/failure inventory, and makes compilation/inspection unsafe.
- Cyclic Definition object graph: direct pointer identity, but frozen eager
  construction and existing tree walkers/JSON serialization are awkward.
- Explicit lexical reference token: finite inspectable graph, no runtime
  reconstruction; requires ownership validation and resolver tooling.
  Recommended.

## RR4: execution context and supported scope

Prototype synchronous lexical binding maintains an execution-local active
set and a synchronous context stack. Repeated aliases on separate branches
are allowed; repeating the same value on the active branch is rejected.
Success does not guarantee alias preservation because object/array children
construct fresh outputs. Context is cleaned in finally and subsequent runs
after a cycle error work. A depth-64 finite tree works; no stack-independent
or unbounded recursion guarantee. Same primitive active value is treated as
non-progressing as well (conservative for stateful callbacks); exceptions are
not validation Issues. Cycle policy is a public contract decision: propose
rejecting active-path repeated values with a dedicated Core exception,
not silently hanging, restoring input cycles or globally memoizing outputs.
A deterministic depth guard is separate from cycle detection and needs
evaluation before release.

Do not extend this synchronous stack to async: a controlled pair of
overlapping awaits demonstrates A reads B's context, then B reads A's.
Current validation combinators are sync-only anyway. True async binding
requires explicit internal execution context propagation through all child
invocations and nested pipelines, including any policy for branches and
reentry. AsyncLocalStorage would be Node-specific and would not solve
browser portability. Recommend first bounded scope: synchronous,
single-binder refs with ordinary synced composition; async/mutual recursion
are deferred rather than falsely supported.

## Evidence and reproduction

Strict TypeScript 6.0.3, exactOptionalPropertyTypes, noUncheckedIndexedAccess,
Node 24.20.0. Run against built package from a temporary directory containing
a node_modules/stepweave symlink to packages/stepweave:

- Copy experiments/recursive-reference-probe.mts.txt as probe.mts.
- Compile with `pnpm exec tsc --ignoreConfig --strict --noUncheckedIndexedAccess --exactOptionalPropertyTypes --noEmit --target es2022 --module nodenext --typeRoots "$PWD/node_modules/@types" --types node "$temp/probe.mts"`.
- Run `node "$temp/probe.mts"`.

Verified positive/negative type contracts, exactly one build, reference
ownership at execution for a leaked self, nested validation issue path,
repeated alias, 64-depth valid tree, cycle rejection, cleanup, finite
graph projection, never-error counterexample, shared async stack race.
Not verified: production ownership enforcement, actual JSON Schema/JIT,
browser, async context propagation, mutual recursion, stack safety,
portable serialization of all params. No implementation claim for the prototype. See production follow-up below.

### Context protocol follow-up

A standalone model with explicit immutable ancestor frames verifies overlapping
async roots, concurrent sibling aliases and active-path-cycle rejection.
It is not integrated into the real execution engine. A possible internal
protocol adds an optional private context argument to Definition runtime
execution, passes it through pipeline and nested use wrappers and framework
child handles, and creates frames only upon entering recursive bindings.
The public execute/run signature stays unchanged. Nonrecursive execution
need not allocate recursion contexts. The current runtime association,
nested pipeline execute closures and child handles require integration work;
arbitrary user callbacks executing captured pipelines directly would start
independent contexts, not inherit hidden ambient state. This protocol could
support async later; the sync-only prototype is deliberately not evidence
of that capability. An immutable ancestry chain costs O(depth) per active
membership check; a persistent indexed structure may be considered if
measured workloads justify it. Do not ship ambient global async context.

## Production follow-up

The accepted registered factory is recursive<O, E, I = unknown> under
stepweave/steps; Fluent supplies contextual input. Type-only missing-contract
defaults and NoInfer prevent accidental omission of the two feedback types.
Both direct configured Steps and Pipelines can be returned from the callback.
The reference identity is a symbol in frozen Definition metadata rather than
a parameter. Free-reference ownership propagates bottom-up through configured
children and use wrappers. Escaped free graphs are rejected both at configuration
and execution, including paths where the reference would not be reached.

The implementation replaces the prototype's ambient execution stack with
private context passing through framework handles and pipeline runners. A
WeakSet identifies live contexts; each binding invocation has its own active
input Set. Configuration uses a synchronous lexical scope restored in finally,
not a global execution context. The nonrecursive path allocates no context.
The current scope still rejects async free graphs and cross-binding free
references; independent closed bindings are supported.
