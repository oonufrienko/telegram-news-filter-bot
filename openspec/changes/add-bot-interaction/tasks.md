# Tasks

## 1. Test-first contract

- [ ] 1.1 Validate this OpenSpec change strictly.
- [ ] 1.2 Add red tests traced to FR-1 through FR-5 for trusted identity, routing, locale persistence/fallback, catalog parity, command tokens, and safe errors.
- [ ] 1.3 Add an eval case for localized actionable recovery quality.

## 2. Interaction implementation

- [ ] 2.1 Implement the grammY long-polling adapter with no public webhook surface.
- [ ] 2.2 Implement the private-chat `chat.id === from.id` identity guard before all state access.
- [ ] 2.3 Implement locale resolution, per-update persistence, asynchronous lookup, and English fallback.
- [ ] 2.4 Implement complete English/Ukrainian catalogs and stable English command constants.
- [ ] 2.5 Implement `/start` help/status without setup mutation and delegate `/add` through a port.
- [ ] 2.6 Implement localized unknown-command, validation, and internal-error recovery without protected details.

## 3. Green and gates

- [ ] 3.1 Make interaction tests green without implementing subscription behavior.
- [ ] 3.2 Pass strict typecheck, lint, tests, coverage, traceability, build, and no-AI audit.
- [ ] 3.3 Complete independent spec, code, and security review; resolve all critical/high findings.
- [ ] 3.4 Mark tasks complete and archive only after all gates pass.

