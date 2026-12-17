# Offcut

A shop needs five patterned wallpaper panels. Can it fill the order from one 10 m roll with a 90 mm blemish?

![Three layouts at the same scale. Wall order runs short by 1,700 mm. The best order has 40 mm left. Moving the mark 1 mm earlier leaves a 1,560 mm shortage.](layout.svg)

**Hold the order if the mark is uncertain by 1 mm.** In the nominal plan, panel E ends exactly where the defect starts. With an earlier mark, E overlaps it. The pattern repeats every 320 mm, so moving that panel a single millimetre would break registration.

## Try it offline

Download this repository and open **index.html** beside **planner.js**. Switch the order and the defect position. No server is needed. Alternatively, use Node 20.12 or newer. The planner and its tests have no dependencies.

```sh
node offcut.mjs
node --test offcut.test.mjs
```

For a different job, copy the JSON from [RULES.md](RULES.md) into a file and run `node offcut.mjs job.json`. Use 1–16 uniquely named panels and whole millimetres. Each start modulo the repeat must equal the requested phase. Intervals include their start and exclude their end. The signed margin is relative to the roll end. A shortfall assumes the same pattern continues with no further defects. It is not a plan to join two rolls.

## What the agent checks

1. Retrieve the measured job from a pinned Knolo V5 image over local MCP.
2. Compute a layout. For each subset, [the solver](planner.js) keeps the smallest attainable end. An earlier end can wait for any later eligible start. This gives an exact search in O(n × 2ⁿ) time and O(2ⁿ) states.
3. Check every ID, interval, phase and length independently. The [test oracle](offcut.test.mjs) enumerates coordinates instead of using subsets. It agrees on both ordering modes for 11,440 small jobs, or 22,880 comparisons.
4. Recheck the plan against the uncertainty interval. A verified receipt establishes the integrity of the recorded query. It cannot establish where a real blemish begins.

## Verify the evidence

From the repository root, install the [locked packages](pnpm-lock.yaml) with pnpm, then run the checks locally.

```sh
pnpm install --frozen-lockfile --ignore-scripts
node evidence.mjs verify
node evidence.mjs replay
node evidence.mjs build
```

- **verify** runs `knolo receipt verify` and `knolo receipt cite` on the shipped redacted bundle. It checks the output against [results.json](results.json). Both commands must reject a copy of the image with a single bit changed.
- **replay** mounts the image with the included policy via `@knolo/mcp` over stdio. It searches for `pattern ledger synthetic mural`, reads the hit, matches all six source sections, computes the decision from the retrieved job, and exports and checks a fresh redacted receipt for that query.
- **build** uses `@knolo/box` to build from [RULES.md](RULES.md) alone. It repeats the MCP test and writes a separate release under a new local `.offcut-*` scratch directory. Fresh receipts have their own timestamps and digests. No private scopes, model or cloud service are needed.

The [image](offcut.v5), [pin](pin.json), [policy](policy.json) and [receipt](offcut.receipt.json) travel together. Keep these bytes unchanged.

| Artifact | Pin |
| --- | --- |
| Image SHA-256 | `6dbb3e8e6ea01c97416c1b6a861ed71a98489cd1ceac4cc81967ac4a3bbd3908` |
| State root | `sha256-d5f47f97fcc55be39fb9d6755835cb85f3cc7ce0c79dc6a6c0f8e6bc46f98252` |
| Bundle digest | `sha256-a133fa5519a33367c5d53aedba3e49d87e15b825bbd95972d1e008e757bf1a40` |

Tested with Node 24.24.0 on Windows. The example is synthetic. It assumes one continuous roll, fixed orientation, one marked interval and no extra length lost at a cut. It does not estimate physical measurement error.

## Provenance

[Knolo Open-Source Challenge #294](https://github.com/HiveForensics-AI/knolo-core/issues/294) · Lane 3 · [Apache-2.0](LICENSE). Submitted by [henry14kc](https://github.com/henry14kc). OpenAI Codex agents produced the original example, code, viewer, documentation and automated checks with the entrant's authorization. No customer orders are included.

The evidence workflow follows the upstream guides on [sharing and mounting](https://github.com/HiveForensics-AI/knolo-core/blob/main/docs/guides/pack-share-mount.md) and [portable receipts](https://github.com/HiveForensics-AI/knolo-core/blob/main/docs/guides/receipt-bundle.md). To regenerate the figure from the solver, run `node figure.mjs`.
