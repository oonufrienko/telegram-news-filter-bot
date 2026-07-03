import { catalogs, resolveLocale, type Locale } from "./i18n.js";

export interface TrustedUpdate {
  trusted: boolean;
  chat: { id: number; type: "private" | "group" | "supergroup" | "channel" };
  from?: { id: number; languageCode?: string | undefined } | undefined;
  text?: string | undefined;
}

export interface InteractionPorts {
  persistLocale(userId: number, locale: Locale): Promise<void>;
  readStatus(userId: number): Promise<string>;
  reply(userId: number, text: string): Promise<void>;
  routeAdd(userId: number, locale: Locale): Promise<void>;
  safeLog(event: { event: "interaction_error"; errorCode: "invalid_channel" | "internal_error" }): void;
}

export async function handleInteraction(update: TrustedUpdate, ports: InteractionPorts): Promise<void> {
  if (!update.trusted || update.chat.type !== "private" || !update.from || update.chat.id !== update.from.id) {
    return;
  }

  const userId = update.chat.id;
  const locale = resolveLocale(update.from.languageCode);
  await ports.persistLocale(userId, locale);

  try {
    switch (update.text?.trim()) {
      case "/start":
        await ports.readStatus(userId);
        await ports.reply(userId, catalogs[locale].start);
        return;
      case "/add":
        await ports.routeAdd(userId, locale);
        return;
      default:
        await ports.reply(userId, catalogs[locale].unknown);
    }
  } catch (error) {
    const safeCode = getSafeCode(error);
    ports.safeLog({ event: "interaction_error", errorCode: safeCode });
    await ports.reply(userId, catalogs[locale][safeCode]);
  }
}

function getSafeCode(error: unknown): "invalid_channel" | "internal_error" {
  return typeof error === "object" && error !== null && "safeCode" in error && error.safeCode === "invalid_channel"
    ? "invalid_channel"
    : "internal_error";
}
