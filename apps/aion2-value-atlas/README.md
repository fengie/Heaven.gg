# Atreia Atlas — AION 2 Value Intelligence

**Version 0.1.0 · Research snapshot October 9, 2026 (America/New_York).**

**Canonical deployment:** https://fengie.github.io/Heaven.gg/aion2/index.html (GitHub Pages; verify exact deployed SHA and route). The former AppDeploy URL was a separate historical prototype, not the current release channel.

A visual, local/offline-first dashboard for comparing AION 2 Global cash-shop items: Quna packs, bonus A2 Mileage, direct-money cosmetics, passes, persistent convenience, regional patch history and source confidence. Intended for players who prioritize collecting skins and long-term enjoyment over combat meta.

## Open it right now

Open `index.html` in Chrome, Edge, Firefox or Safari. There is **no account login, network dependency, backend or required package installation**. The page uses system font fallbacks and performs no external requests to initialize.

## Features

- Adjustable fashion / playtime / meta preferences and sorted product catalog with source confidence.
- Quna versus Mileage normalized to 4,000/10,000/20,000/40,000 Quna, exact cent math.
- Budget optimizer up to $500 maximizing explicitly weighted Quna + Mileage; the mileage valuation is **your assumption** and adjustable.
- All ten listed A2 Mileage Shop products and their per-character/daily limits.
- Source-linked regional patch timeline, past events vs scheduled dates, community vs official evidence.
- Export source JSON directly from the dashboard.
- [Offline character/gear planner](profile.html), with local JSON/CSV import and transparent upgrade assumptions.
- [Offline Frame Generation Lab](performance.html), with explicit monitor Hz, FPS-counter source, generated-frame ratio and no invented input latency. These pages are copied into Heaven.gg's production Pages artifact.

## Canonical inputs & rebuild

Edit `data/catalog.json` to add sourced product observations, then:

```sh
python scripts/build.py
python -m unittest discover -s tests -v
```

Commit the JSON and generated `index.html` together. `scripts/build.py` validates source references and fails closed on invalid data. Static CI checks generated-byte parity and final embedded JavaScript syntax. The offline `index.html` is deliberately checked into Git for reproducibility and direct browser use.

## Scope, known gaps & responsible use

Initial coverage is **NOT an exhaustive current cash shop** and is not live-updating. Confirm exact products and purchase limits in the actual client. NCSOFT official data and user screenshot are distinguished from community estimates. Unknown direct cash Mileage is null rather than falsely treated as zero. No guarantee that spending Quna itself generates more Mileage. Scores are editorial, not objective arbitrage. Paid skins may be limited to a character/server and do not earn Collection Points.

## Heaven Toolbox alignment

Bootstrapped using `fengie/heaven-toolbox` guidance: `AGENTS.md`, `GLOBAL_GIT_DIRECTIVE.md`, `_AGENT_TRAINING/CONTINUITY_PROTOCOL.md`, `DEVELOPMENT_PIPELINE.md`, `VERIFICATION_DOCTRINE.md`, `APP_AUTOUPDATE_STANDARD.md`. Research and rationale live under `_AGENT_CONTEXT/RESEARCH_FINDINGS/records/2026/10/`. Source contract + test + release timestamps exist. **Current site release is GitHub Pages in fengie/Heaven.gg; source CI, provider deployment and independently served HTTP routes are separate gates.** `.heaven/update-policy.json` is a declared target only; see `NEXT-AGENT-START-HERE.md` for outstanding deployment work.

## Recent patches

- **0.1.0 — 2026-10-09:** Offline dashboard, data-source ledger, Quna pack optimizer, Mileage table and patch radar.

© Fan research, not affiliated with NCSOFT. No automated purchases or scheduled agents.

## Conditional reroll economics (source engine)

The existing intelligence engine exports `estimateStationaryReroll` for the
whole-build optimizer's restricted stationary retry scenario (#32). It accepts
explicit `sync` conditional-single-line or `full-binding` joint-acceptance
probability, a separate exact per-attempt resource cost and budget vector,
maximum attempts, and optional target success probability. It requires explicit
independence/stationarity and preservation of the current usable state on
failure. The result gives bounded affordable attempts, chance of reaching the
target, expected spend when stopping at first success, worst-case spend and
unbounded geometric expectation when representable. Bound and tradable Kina
are never combined, and real-money inputs are excluded.

Full-roll inclusion odds cannot substitute for Sync odds. Missing data,
state-changing/destructive failures or an unsupported action return unknown;
no actual acquisition probability or budget is inferred from reference gear.
The five synthetic regressions cover arithmetic, zero/certain probability,
resource separation, missing assumptions and small probabilities. This is
source-level math only, not calibrated AION 2 economics, an armory/provider
request, a live recommendation, UI integration or authorization to spend.
The real item/patch/action transition kernel and CP calibration remain on
[issue #32](https://github.com/fengie/Heaven.gg/issues/32).

### Finite reroll scenarios

Open [Character Intelligence](intelligence.html), then use **Reroll or keep**.
Paste the state and action graph for the item you want to compare. No character
lookup is required. The page runs the existing bounded solver locally and
displays the first action or the choice to keep the current roll, expected
utility, terminal target probability, expected attempts, and separate costs.
This calculation uses the supplied utilities and probabilities. It cannot
verify the game's current rules, odds or legal rolls.

This example illustrates the input format with hypothetical numbers. For your
own item, verify each legal action, cost and outcome for its region and patch.
Use `target-probability` instead of `expected-utility` to rank choices by the
chance of ending in a state marked as a target.

```json
{
  "initialState": "current",
  "objective": "expected-utility",
  "budget": {"marketKina": 200, "boundKina": 2},
  "maxAttempts": 2,
  "states": [
    {
      "id": "current",
      "utility": 5,
      "target": false,
      "actions": [{
        "id": "try-sync",
        "kind": "sync",
        "cost": {"marketKina": 100, "boundKina": 1},
        "outcomes": [
          {"stateId": "target", "probability": 0.6},
          {"stateId": "current", "probability": 0.4}
        ]
      }]
    },
    {"id": "target", "utility": 10, "target": true, "actions": []}
  ]
}
```

Declare a budget for every resource that an action spends. An empty action list
means there are no further actions at that state. Missing budgets, missing
transitions, invalid probability totals, and scenarios beyond the solver's
limits produce no recommendation. The page does not save or send the scenario.
