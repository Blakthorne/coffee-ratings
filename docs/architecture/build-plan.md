# Build plan and progress

The milestones from the approved plan, each one branch and one pull request merged by David. Branches are stacked: each starts from the one before. This page is updated as work lands, so anyone (or any session) can pick up where it stopped.

## Progress

| #   | Milestone                                                    | Branch                | State         |
| --- | ------------------------------------------------------------ | --------------------- | ------------- |
| 0   | Foundations                                                  | `m0-foundations`      | Done, PR open |
| 1   | Gear and catalog                                             | `m1-gear-catalog`     | Not started   |
| 2   | Home cups                                                    | `m2-home-cups`        | Not started   |
| 3   | Go live (code: compose, Caddy, backups, workflows, runbooks) | `m3-go-live`          | Not started   |
| 4   | Verdicts and finding things                                  | `m4-verdicts-search`  | Not started   |
| 5   | Cafés                                                        | `m5-cafes`            | Not started   |
| 6   | Named recipes                                                | `m6-recipes`          | Not started   |
| 7   | Photos                                                       | `m7-photos`           | Not started   |
| 8   | Insights                                                     | `m8-insights`         | Not started   |
| 9   | Export and hardening                                         | `m9-export-hardening` | Not started   |

Outside the repo: the plan's Step 0 on the homelab (lengthening an existing service's certificate) was done on 2026-12-06.

## Waiting on David

Things only David can do. Code for them is written; nothing here is blocked on the code.

- Merge the pull requests, in order.
- Go-live by hand (milestone 3): create the VM, join it to NetBird, add the DNS record, run the CA script on the Mac and trust the root on each device, create the R2 bucket and the age key pair, add the deploy secrets and the protected `production` environment in GitHub. The runbooks in `docs/runbooks/` walk through each.
- Approve or replace the stand-in app icon.

## Milestone 0 — Foundations

Done when: sign in and see the empty home with its bottom nav and no sideways scroll; `pnpm check` passes; the container answers `/health`.

- [x] Node 26 alongside 24 (`.nvmrc`)
- [x] Tooling: TypeScript, Biome, Vitest, Playwright, guards, `pnpm check`
- [x] First migration (the full schema) and generated types
- [x] App shell: layout, tab bar, Log sheet, toasts, not-found and error pages
- [x] Sign-in: one password set from the command line, 13-month sessions, origin check, throttle
- [x] Manifest and icons
- [x] Docs: CLAUDE.md, domain, decisions, schema, development
- [x] Image build and `/health` in the container (read-only root filesystem)
- [x] `check.yml`
