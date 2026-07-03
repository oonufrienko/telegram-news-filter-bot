import { resolve } from "node:path";

import { z } from "zod";

const environmentSchema = z.object({
  BOT_TOKEN: z.string().regex(/^\d+:[A-Za-z0-9_-]{10,}$/),
  TELEGRAM_API_ID: z.coerce.number().int().positive(),
  TELEGRAM_API_HASH: z.string().regex(/^[a-fA-F0-9]{32}$/),
  TELEGRAM_SESSION: z.string().min(1),
  DATABASE_PATH: z.string().min(1),
  HEALTH_TOKEN: z.string().min(32),
  ENCRYPTION_KEY: z.string().regex(/^[a-fA-F0-9]{64}$/),
});

export interface RuntimeConfig {
  readonly botToken: string;
  readonly telegram: Readonly<{ apiId: number; apiHash: string; session: string }>;
  readonly databasePath: string;
  readonly healthToken: string;
  readonly encryptionKey: string;
}

export function loadConfig(environment: Record<string, string | undefined>, options: Readonly<{ allowNonPersistentDatabasePath?: boolean }> = {}): RuntimeConfig {
  const parsed = environmentSchema.safeParse(environment);
  if (!parsed.success) {
    const fields = [...new Set(parsed.error.issues.map((issue) => String(issue.path[0])))];
    throw new Error(`Invalid runtime configuration: ${fields.join(", ")}`);
  }
  const databasePath = resolve(parsed.data.DATABASE_PATH);
  if (!options.allowNonPersistentDatabasePath && !databasePath.startsWith("/app/data/")) {
    throw new Error("Invalid runtime configuration: DATABASE_PATH must be under /app/data");
  }
  const telegram = Object.freeze({
    apiId: parsed.data.TELEGRAM_API_ID,
    apiHash: parsed.data.TELEGRAM_API_HASH,
    session: parsed.data.TELEGRAM_SESSION,
  });
  return Object.freeze({
    botToken: parsed.data.BOT_TOKEN,
    telegram,
    databasePath,
    healthToken: parsed.data.HEALTH_TOKEN,
    encryptionKey: parsed.data.ENCRYPTION_KEY,
  });
}
