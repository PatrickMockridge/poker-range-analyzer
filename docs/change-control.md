# Change control

This is the operational index for the management-of-change (MoC) process. The full charter,
roles, decision rights, change register, packages, milestones, risk register, and rollback plan
are in [Improvement plan — poker-player review (December 2026)](improvement-plan-2026-12-poker-player.md).

## Change requests

- Every change has a CR id: `CR-YYYY-NNN`.
- The CR records: package, findings, class, priority, owner, independent verifier, acceptance
  criteria, verification commands, spec/book impact, rollback, dependencies, and evidence.
- Statuses: Proposed, Approved, In progress, In verification, Accepted, Released, Closed,
  Deferred, Rejected, Rolled back.
- The register lives in §7 of the improvement plan and is updated in place.

## Post-plan change requests

- [CR-2026-017 — Statistical notebook extension](change-requests/CR-2026-017-notebook-extension.md)
  (Normal; Part XI notebooks, Python teaching model, Node-only manifest check; Revision 2 adds
  the Part I lab gateway and inline lab thread).
- [CR-2026-018 — Live slider responses and U-RESPONSE](change-requests/CR-2026-018-slider-response.md)
  (Normal; live slider previews/charts, spec clause and audit, legacy dead slider removed).
- [CR-2026-019 — Computed ranges and coverage](change-requests/CR-2026-019-computed-ranges-coverage.md)
  (Major; chart-calibrated frequency-weighted priors, prior provenance, Frequency/Share display,
  Coverage tab for Hold'em/Omaha/draw, coverage worker job, 9th screenshot).

## Gates

1. **G0 Intake** — CR registered and classified.
2. **G1 Design** — acceptance, verification, dependencies, rollback agreed.
3. **G2 Implementation** — branch/PR, `npm run verify`, spec/control/doc registration.
4. **G3 Verification** — independent verifier reproduces the acceptance evidence.
5. **G4 Release** — Release Lead confirms tag, changelog, rollback readiness, smoke plan.
6. **G5 Post-release** — live smoke, PIR, register closure.

## Mandatory checks

`npm run verify` runs typecheck, the full test suite, the spec audit, formatting, the production
build, the book build, and the book/docs checks. CI runs the same command on pull requests and
pushes to `main`; deploy stays manual.

## Segregation of duties

The implementer cannot be the sole verifier. Every Normal/Major CR needs an independent
verification sign-off; every Major CR also needs a release/rollback reviewer. P1 closures need
Sponsor sign-off.

## Release and rollback

Release from a tagged commit with CI green. Record the previous tag and `gh-pages` SHA before
deploy. The rollback runbook is in [Deployment](deployment.md#rollback).
