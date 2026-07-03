# Telegram news filter bot

The bot monitors public Telegram channels through one dedicated Telegram service account and sends matching posts through a BotFather bot. Matching is deterministic and uses no AI. The service runs as exactly one Docker container and stores SQLite data on the VPS persistent disk.

Supported commands: `/start`, `/add`, `/list`, `/remove <subscription-id>`, and `/delete_data`. Replies use Ukrainian when Telegram reports a Ukrainian locale and English otherwise.

## Deploy to a Linux VPS

Install Docker Engine, its Compose plugin, and Git using your Linux distribution's official instructions. Then:

```sh
git clone <repository-ssh-url> telegram-news-filter-bot
cd telegram-news-filter-bot
cp .env.example .env
chmod 600 .env
mkdir -p data
export APP_UID="$(id -u)" APP_GID="$(id -g)"
printf '\nAPP_UID=%s\nAPP_GID=%s\n' "$APP_UID" "$APP_GID" >> .env
chown "$APP_UID:$APP_GID" data
chmod 700 data
```

Fill `.env` as follows:

1. Create the notification bot with Telegram `@BotFather` and put its token in `BOT_TOKEN`.
2. Create a dedicated Telegram account for reading public channels. Do not use a personal account.
3. Sign in at `https://my.telegram.org`, create an application, and put its `api_id` and `api_hash` in `TELEGRAM_API_ID` and `TELEGRAM_API_HASH`.
4. Set `HEALTH_TOKEN` to at least 32 random characters and `ENCRYPTION_KEY` to 64 hexadecimal characters. For example, `openssl rand -hex 32` produces a suitable encryption key.
5. Keep `DATABASE_PATH=/app/data/bot.sqlite`.

Build the image and generate the service-account session interactively on the VPS:

```sh
docker compose build
docker compose run --rm bot node dist/session-cli.js
```

Telegram sends a login code to the dedicated account. Copy the printed `TELEGRAM_SESSION=...` line into `.env`. Never commit or paste this value into logs or chat.

Start and inspect the single replica:

The Compose user mapping above makes the bind-mounted directory writable without running the application as root. `APP_UID` and `APP_GID` must identify the owner of `./data`.

The MTProto session is currently supplied through the server-only `.env` file and is **not encrypted at rest by the application**. Restrict `.env` to mode `600` and protect the VPS disk. Secret-manager delivery and application-managed session encryption are deploy-gated and currently unmet; `ENCRYPTION_KEY` is reserved for the later data-lifecycle capability and does not change this limitation.

```sh
docker compose up -d --build
docker compose ps
docker compose logs -f bot
```

In Telegram, open the BotFather bot you created, run `/start`, then `/add`. Send a public `@channel` or `https://t.me/channel` reference followed by comma-separated search terms.

Update with:

```sh
git pull --ff-only
docker compose build
docker compose up -d
```

If configuration changes, force container recreation with `docker compose up -d --force-recreate`.

Do not run `docker compose up --scale bot=...`: SQLite supports one application process/writer in this deployment.

## Interim manual SQLite snapshot

This is optional and manual. Never copy the live `bot.sqlite` file on its own because WAL state may be omitted. Create a consistent snapshot through SQLite inside a temporary container while the bot is running:

```sh
mkdir -p snapshots
docker run --rm --user "$(id -u):$(id -g)" -v "$PWD/data:/data" -v "$PWD/snapshots:/snapshots" alpine:3.21 sh -c 'apk add --no-cache sqlite >/dev/null && sqlite3 /data/bot.sqlite "VACUUM INTO '\''/snapshots/bot-snapshot.sqlite'\''" && sqlite3 /snapshots/bot-snapshot.sqlite "PRAGMA integrity_check"'
```

The final output must be `ok`. The operator is responsible for encrypting and moving the snapshot to protected off-server storage and for its retention/deletion.

**Warning:** the MVP does not automate scheduling, off-server storage, encryption, retention, restore rehearsal, or RPO/RTO guarantees (Future NFR-18). Without a protected off-server copy, loss of the VPS persistent disk loses all service data; this deployment is not fully production-safe.
