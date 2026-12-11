# Checked plan provenance and Result allocation

The checked plan now verifies the originating Failure at the Step boundary.
For a projected Step, the trusted recipe emits its own fresh Result. The
runner records whether the Result originated as a Failure before the
observable then lookup. For an own-policy Step, the runner checks declared
codes using the interpreter helper. Tests cover a Success rewritten during
then lookup for both policies. The differential probe also passed all 788
fixed inputs and 2,048 seeded inputs. Arbitrary intrinsic mutation remains
outside the cases verified here.

## Single final Result

A scalar experiment reuses the actual string, trim and minLength kernels
from the Step modules. Its Vite probe exposes those kernels within the
research bundle. Both unchecked loops use the same kernels and failure
format. The boxed loop keeps a native Result at each executed Step. The
single-Result loop forwards successful strings directly and returns a
native terminal Result. The two loop shapes and their branches differ,
so this comparison cannot attribute a timing delta solely to allocation.
The checked plan includes Step and pipeline boundary checks.

Node 24.20.0 on AMD Ryzen 5 3600. Median of three isolated process medians,
five 100 ms samples after 150 ms warmup. Values are ns/op. Every process
checks full Result equality on its 64 input fixtures before timing and
retains the latest 256 Results.

| Fixture | Checked plan | Unchecked boxed | Unchecked single |
|---|---:|---:|---:|
| String success | 34.7 | 12.0 | 17.6 |
| String failure | 51.7 | 30.0 | 30.6 |
| Text success | 148.2 | 39.6 | 47.3 |
| Text late failure | 150.6 | 66.1 | 53.1 |
| Text early failure | 76.3 | 29.8 | 30.4 |

Single-Result success was slower in all three process batches. The late
failure difference varied by batch. The research loop also bypasses the
observable thenable check. The checked plan remains the implementation
candidate. The next optimization to test is preparation-time specialization
of short checked pipelines, following the setup versus execution distinction
in the [Valchecker retrospective](valchecker-performance-retrospective.md).

## Preparation and lifecycle

Cold preparation medians across seven fresh processes were 145 µs for
string, 176 µs for text, 282 µs for the flat object and 288 µs for the nested
fixture. Timing starts after schema configuration. The lifecycle measure
includes preparation for the plan and then N executions in each fresh
process. Input preparation and process startup are excluded. Each cell
shows the median of seven process totals in µs.

| Fixture | Runs | Interpreter | Checked plan | Plan faster in pairs |
|---|---:|---:|---:|---:|
| Text | 1 | 191 | 290 | 0/7 |
| Text | 10 | 327 | 353 | 2/7 |
| Text | 100 | 633 | 552 | 7/7 |
| Text | 1,000 | 6,551 | 5,332 | 6/7 |
| Text | 10,000 | 11,119 | 9,213 | 7/7 |
| Flat | 1 | 463 | 617 | 0/7 |
| Flat | 10 | 746 | 736 | 5/7 |
| Flat | 100 | 3,479 | 2,583 | 6/7 |
| Flat | 1,000 | 10,397 | 6,960 | 7/7 |
| Flat | 10,000 | 52,952 | 33,907 | 7/7 |
| Nested | 1 | 891 | 670 | 7/7 |
| Nested | 10 | 1,508 | 944 | 7/7 |
| Nested | 100 | 7,482 | 5,709 | 6/7 |
| Nested | 1,000 | 15,887 | 10,636 | 7/7 |
| Nested | 10,000 | 73,278 | 36,561 | 7/7 |

The crossover depends on the fixture. These cells measure process-level
variability for three shapes on one host. They do not establish a
general preparation threshold or browser performance.

From the checkout root, reproduce with Node 24 and locked dependencies.

```sh
temp=$(mktemp -d)
cp design/experiments/checked-plan-followup.mjs.txt "$temp/followup.mjs"
node "$temp/followup.mjs" "$temp"
```

Raw samples are in [checked-plan-followup-results.json](experiments/checked-plan-followup-results.json).
