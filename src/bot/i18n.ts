export type Locale = "en" | "uk";

export const COMMANDS = ["/start", "/add", "/list", "/remove", "/delete_data"] as const;

export const catalogs = {
  en: {
    start: "Use /add to monitor a channel, /list to view subscriptions, /remove to delete one, or /delete_data to erase all data.",
    unknown: "Unknown command. Use /add or /list.",
    invalid_channel: "The channel is invalid or unavailable. Enter a public @username or t.me link and try again.",
    internal_error: "Something went wrong. Please try again later.",
    enter_channel: "Send a public channel as @username or a t.me link.",
    enter_terms: "Send comma-separated search terms (maximum 20).",
    activated: "Monitoring is active.",
    empty_list: "You have no subscriptions. Use /add.",
    removed: "Subscription removed.",
    remove_usage: "Use /remove <subscription-id>. See /list.",
    delete_confirm: "To permanently delete all data, send /delete_data {token} within 10 minutes.",
    deleted: "All your data was deleted.",
  },
  uk: {
    start: "Використайте /add, щоб додати канал, /list — переглянути підписки, /remove — видалити одну, /delete_data — стерти всі дані.",
    unknown: "Невідома команда. Використайте /add або /list.",
    invalid_channel: "Канал некоректний або недоступний. Введіть публічний @username чи t.me посилання та спробуйте ще раз.",
    internal_error: "Сталася помилка. Спробуйте пізніше.",
    enter_channel: "Надішліть публічний канал як @username або t.me посилання.",
    enter_terms: "Надішліть пошукові слова через кому (не більше 20).",
    activated: "Моніторинг активовано.",
    empty_list: "У вас немає підписок. Використайте /add.",
    removed: "Підписку видалено.",
    remove_usage: "Використайте /remove <subscription-id>. Перелік: /list.",
    delete_confirm: "Щоб назавжди видалити всі дані, надішліть /delete_data {token} протягом 10 хвилин.",
    deleted: "Усі ваші дані видалено.",
  },
} as const;

export function resolveLocale(languageCode: string | undefined): Locale {
  return languageCode?.toLowerCase().split("-")[0] === "uk" ? "uk" : "en";
}

export function validateCatalogs(): { valid: boolean; missing: string[]; extra: string[] } {
  const expected = Object.keys(catalogs.en);
  const actual = Object.keys(catalogs.uk);
  return {
    valid: expected.length === actual.length && expected.every((key) => actual.includes(key)),
    missing: expected.filter((key) => !actual.includes(key)),
    extra: actual.filter((key) => !expected.includes(key)),
  };
}
