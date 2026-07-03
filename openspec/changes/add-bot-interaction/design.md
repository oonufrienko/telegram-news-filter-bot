# Design: Bot interaction

## Trusted boundary

Only updates produced by the configured grammY long-polling adapter reach the interaction handler. A handler accepts identity only when `chat.type === "private"`, `chat.id === from.id`, and both identifiers are present. Group, supergroup, channel, missing-sender, mismatched, and untrusted inputs are rejected before repository or command ports are called.

## Localization

`resolveLocale(languageCode)` maps `uk` and `uk-*` to Ukrainian, `en` and `en-*` to English, and absent/unsupported codes to English. Every accepted private update upserts the resolved locale by verified Telegram user ID. Asynchronous messages read that persisted locale and fall back to English when absent.

English is the canonical catalog-key set; build/tests require exact key parity in Ukrainian. Slash-command tokens are immutable English constants. Explanatory text is localized, but `/start`, `/add`, `/list`, `/remove`, and `/delete_data` never change by locale.

## Handler ports

The pure interaction handler receives locale persistence, status lookup, reply, and command-routing ports. `/start` reads status and sends help containing `/add`; it never invokes the setup route or writes setup state. `/add` is delegated with verified user ID and locale. Unsupported/localized aliases send localized guidance and invoke no command.

Errors are selected from catalog keys and carry only safe field/recovery parameters. Adapter errors, stack traces, credentials, sessions, message bodies, and terms are neither interpolated into user output nor logs.

