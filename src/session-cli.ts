import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";

import { TelegramClient } from "telegram";
import { StringSession } from "telegram/sessions/index.js";

const apiId = Number(process.env.TELEGRAM_API_ID);
const apiHash = process.env.TELEGRAM_API_HASH;
if (!Number.isInteger(apiId) || apiId <= 0 || !apiHash) throw new Error("Set TELEGRAM_API_ID and TELEGRAM_API_HASH first");

const terminal = createInterface({ input: stdin, output: stdout });
const session = new StringSession("");
const client = new TelegramClient(session, apiId, apiHash, { connectionRetries: 5 });
await client.start({
  phoneNumber: async () => terminal.question("Dedicated Telegram account phone (+...): "),
  phoneCode: async () => terminal.question("Telegram login code: "),
  password: async () => terminal.question("2FA password (if enabled): "),
  onError: (error) => console.error(error.message),
});
console.log(`\nTELEGRAM_SESSION=${session.save()}`);
await client.disconnect();
terminal.close();
