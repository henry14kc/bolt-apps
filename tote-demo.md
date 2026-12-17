# Tote Route | one selection, two checks

A small shop has two totes on a cart. Visit bin A-03 once for both orders, then check T-01 against the original sheet at the packing table. Notes in a real export can contain customer instructions. Tote Route prints only four validated fields. Only use nonpersonal data in the launcher.

![Replay of the packaged transforms with synthetic order lines](tote-route.gif)

## Try it

Get the [self-signed pack](tote-route.boltpack) or [review the two YAML files and the listing](https://github.com/henry14kc/bolt-apps/tree/4464079c2c036cf908ce1e8016588e0af1dabb6e/apps/tote-route). The pack can read launcher input and copy the result. It has no script, file or network permissions. A self-signature checks integrity. It does not verify the author's identity.

In Boltex, review the pack and its permissions. If you accept them, paste the original tab-separated block after `=pickrun`, then paste that same block after `=packrun`. Keep the header. Change 3 to 0 in the middle row and try again. Both commands should stop.

```text
Tote	Bin	SKU	Qty	Note
T-01	B-04	INK-2	1	Gift
T-02	A-03	PEN-7	3	Rush
T-01	A-03	PEN-7	2	Gift
```

## Reproduce the CLI replay

Run from this branch with Node 22 or newer. No npm install is needed.

```sh
git clone --single-branch --depth 1 --branch demo/tote-route https://github.com/henry14kc/bolt-apps.git tote-demo
cd tote-demo
node toolkit/bin/bolt-apps.mjs verify tote-route.boltpack
node tote-run.mjs input
node tote-run.mjs pickrun
node tote-run.mjs packrun
node tote-run.mjs invalid
node tote-run.mjs test
```

The [runner](tote-run.mjs) checks the pinned archive hash and uses the repository's pack and YAML readers. It runs the four operators in these transforms in JavaScript and compares them with an independent field parser. The 26 pack tests cover both commands. Another 6,040 comparisons include duplicates, invalid rows, line endings, folded separators and a 1,000-line stress case. This exercises the transformations outside the desktop launcher. Clipboard behavior and native launcher limits still need a desktop check.

The GIF typesets [actual command output](tote-session.json) with highlighting and reading pauses. Run `python record-tote.py` to recapture it with Python 3.10+, Pillow and either Segoe UI with Consolas or DejaVu Sans with DejaVu Sans Mono. The recorder replaces the local transcript and GIF. The runner, recording and sample pack are confined to this demo branch.

Created with OpenAI Codex assistance. Synthetic data only. Apache-2.0.
