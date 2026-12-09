# Agent instructions — Heaven.gg (game research and product implementation)

**Native-first agent entry.** Follow the [current Toolbox connector-only entry](https://github.com/fengie/heaven-toolbox/blob/main/tools/app-platform/CONNECTOR_SOURCE_ENTRY.md) and [native owner route](https://github.com/fengie/heaven-toolbox/blob/main/tools/agent-control/NATIVE_PR_PUBLISHING.md). Private Heaven plugins are not required for native repository work or GitHub-only receiving-agent verification. Do not install, update, publish or repair them solely because they are absent or stale. Use them only for an explicitly required adapter or authorized legacy rollback. Verify actual native managed/host capabilities and their authority separately. Preserve product-specific integrations and reviewed capability pins.

Canonical repository: `fengie/Heaven.gg@main`. This repository owns the **AION 2 / Atreia Atlas** and **Celtic Heroes** products, their product-specific research, designs, evidence, data, source, tests, decisions and implementation. It is not a scratchpad for generic agent-platform development.

Before work, verify the live target repository, current branches/PRs and ownership; read the current `fengie/heaven-toolbox@main` `AGENTS.md`, `GLOBAL_GIT_DIRECTIVE.md` and applicable shared training. Higher-priority policies and the user's current explicit instructions prevail. Do not rely on stale snapshots as live market facts.

### Start ordinary GitHub issue work without a checkout

For ordinary source work that starts from a GitHub issue, verify the authenticated owner, Heaven.gg main, this file at that revision, and the original issue through GitHub. After the bootstrap reads above, follow the [shared projectless task lookup](https://github.com/fengie/heaven-toolbox/issues/1365#issuecomment-7254752651) before planning, using the original Heaven.gg issue as the only task input. The guide selects the shared launcher on verified Toolbox main when available and provides bounded authenticated GitHub reads when the launcher is absent.

Resolve current Toolbox main independently for research and keep the [declared capability pin](.heaven/toolbox-subscriptions.json) as inheritance lineage. Verify exact source and applicability before reuse. If identity, access, freshness, or scope cannot be verified, record the gap and hold the affected reuse. Keep private evidence in the authorized session. Continue to use the existing Heaven.gg layout, ownership, review and publication rules and any applicable managed admission.

### Research from a verified Toolbox checkout

For engineering tasks, set `$Toolbox` to the clean Toolbox checkout and `$ToolboxSourceSha` to the full parent commit verified at task start. Keep that revision in the existing task evidence and restore it on resume. Use a short engineering question without player, account or market data. Set `$Task` to that question and run the shared lookup from this repository. Check any returned finding against this product’s source and tests.

```powershell
node (Join-Path $Toolbox 'tools/agent-control/research-preflight.mjs') --root $Toolbox --task $Task --scope fengie/Heaven.gg --source-sha $ToolboxSourceSha
```

For AION 2, use `apps/aion2-value-atlas/` for product source and research and `tests/` for repository-wide integration/regression coverage. For Celtic Heroes, use `ch_tables/`, `data/`, `docs/` and root `tests/` according to existing structure. Preserve current provenance and original source references. Material findings should be dated, clearly separate official/client/user observations from community estimates, and never expose private screenshots, account details or credentials in this public repository.

Shared, independently reusable engineering-process lessons, generic enforcement, agent/Bridge/tooling infrastructure and bootstrap logic belong in `fengie/heaven-toolbox`, **not** in Heaven.gg. Promote only source-linked, transferable improvements to the existing Toolbox lesson catalog/control, with a linked product precedent. Do not copy game mechanics, market values, active product status or unverified claims into Toolbox's training files.

Check actual source, tests and guards before implementation. For every meaningful authorized change: research and compare → implement the narrowest solution → add tests → verify relevant gates → push/checkpoint in the owning repo → reconcile against fresh main and applicable admission → record exact result and remaining uncertainty. A source branch or PR is not an integrated or deployed feature. No unsolicited trades, purchases, external disclosures, recurring agents, scheduled collectors or machine execution. User authorization does not waive cross-repository ownership, privacy, security or protected merge requirements.
