# Change: Add bot interaction

## Why

The MVP needs a trusted, localized private-chat shell before subscription workflows can be exposed. Identity, locale, stable command tokens, and safe recovery messages must be fixed at the ingress boundary so later slices cannot accidentally leak or cross user state.

## What Changes

- Add trusted grammY long-polling ingress with strict private-chat identity validation.
- Add complete English and Ukrainian catalogs plus deterministic locale resolution and persistence.
- Add stable English command routing and localized `/start` help that directs users to `/add` without changing setup state.
- Add safe localized guidance for unknown commands, validation failures, and internal failures.
- Add pure handler contracts and adapter fakes for testable routing without implementing later subscription behavior.

## Impact

- Affected spec: `bot-interaction`
- Affected code: bot ingress/router, identity guard, i18n catalogs, locale repository port, interaction handler, and tests
- `/add`, `/list`, setup transitions, matching, ingestion, delivery, and lifecycle behavior remain outside this change.

