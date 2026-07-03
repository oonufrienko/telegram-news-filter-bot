import { describe, expect, it, vi } from "vitest";

import { COMMANDS, catalogs, resolveLocale, validateCatalogs } from "../../src/bot/i18n.js";
import { handleInteraction, type InteractionPorts, type TrustedUpdate } from "../../src/bot/interaction.js";

function update(overrides: Partial<TrustedUpdate> = {}): TrustedUpdate {
  return {
    trusted: true,
    chat: { id: 101, type: "private" },
    from: { id: 101, languageCode: "en" },
    text: "/start",
    ...overrides,
  };
}

function ports(): InteractionPorts {
  return {
    persistLocale: vi.fn(async () => undefined),
    readStatus: vi.fn(async () => "idle"),
    reply: vi.fn(async () => undefined),
    routeAdd: vi.fn(async () => undefined),
    safeLog: vi.fn(),
  };
}

describe("trusted private-chat identity", () => {
  // @trace FR-1
  it("accepts chat.id only when it equals from.id in a private trusted update", async () => {
    const adapters = ports();
    await handleInteraction(update(), adapters);

    expect(adapters.persistLocale).toHaveBeenCalledWith(101, "en");
    expect(adapters.readStatus).toHaveBeenCalledWith(101);
  });

  // @trace FR-1
  it.each([
    ["group", { chat: { id: -1, type: "group" as const } }],
    ["supergroup", { chat: { id: -2, type: "supergroup" as const } }],
    ["channel", { chat: { id: -3, type: "channel" as const } }],
    ["mismatch", { chat: { id: 101, type: "private" as const }, from: { id: 202, languageCode: "en" } }],
    ["missing sender", { from: undefined }],
    ["untrusted", { trusted: false }],
  ])("rejects %s before invoking any interaction port", async (_label, overrides) => {
    const adapters = ports();
    await handleInteraction(update(overrides as Partial<TrustedUpdate>), adapters);

    for (const adapter of Object.values(adapters)) expect(adapter).not.toHaveBeenCalled();
  });
});

describe("locale and catalogs", () => {
  // @trace FR-2, FR-4
  it.each([
    ["uk", "uk"],
    ["uk-UA", "uk"],
    ["en", "en"],
    ["en-US", "en"],
    ["de", "en"],
    [undefined, "en"],
  ] as const)("resolves %s to %s", (languageCode, expected) => {
    expect(resolveLocale(languageCode)).toBe(expected);
  });

  // @trace FR-2, FR-4
  it("persists fallback before routing the command", async () => {
    const order: string[] = [];
    const adapters = ports();
    adapters.persistLocale = vi.fn(async (_id, locale) => void order.push(`persist:${locale}`));
    adapters.routeAdd = vi.fn(async (_id, locale) => void order.push(`route:${locale}`));

    await handleInteraction(update({ text: "/add", from: { id: 101, languageCode: "fr" } }), adapters);
    expect(order).toEqual(["persist:en", "route:en"]);
  });

  // @trace FR-2, FR-5
  it("keeps English and Ukrainian catalogs complete", () => {
    expect(validateCatalogs()).toEqual({ valid: true, missing: [], extra: [] });
    expect(Object.keys(catalogs.en).sort()).toEqual(Object.keys(catalogs.uk).sort());
  });
});

describe("commands and safe guidance", () => {
  // @trace FR-1, FR-3
  it("shows localized start help containing /add without starting setup", async () => {
    const adapters = ports();
    await handleInteraction(update({ from: { id: 101, languageCode: "uk" } }), adapters);

    expect(adapters.reply).toHaveBeenCalledWith(101, expect.stringContaining("/add"));
    expect(adapters.routeAdd).not.toHaveBeenCalled();
  });

  // @trace FR-3
  it("defines and displays only stable English command tokens", () => {
    expect(COMMANDS).toEqual(["/start", "/add", "/list", "/remove", "/delete_data"]);
    expect(Object.values(catalogs.uk).join(" ")).toContain("/add");
    expect(Object.values(catalogs.uk).join(" ")).toContain("/list");
  });

  // @trace FR-3, FR-5
  it("does not route a localized alias and returns Ukrainian English-token guidance", async () => {
    const adapters = ports();
    await handleInteraction(
      update({ text: "/додати", from: { id: 101, languageCode: "uk" } }),
      adapters,
    );

    expect(adapters.routeAdd).not.toHaveBeenCalled();
    expect(adapters.reply).toHaveBeenCalledWith(101, expect.stringContaining("/add"));
  });

  // @trace FR-5
  it("renders actionable localized validation guidance without internal details", async () => {
    const adapters = ports();
    adapters.routeAdd = vi.fn(async () => {
      throw Object.assign(new Error("BOT_TOKEN=secret stack trace"), {
        safeCode: "invalid_channel",
        field: "channel",
      });
    });

    await handleInteraction(
      update({ text: "/add", from: { id: 101, languageCode: "en" } }),
      adapters,
    );

    const reply = String(vi.mocked(adapters.reply).mock.calls[0]?.[1]);
    expect(reply).toMatch(/channel/i);
    expect(reply).toMatch(/try|send|enter/i);
    expect(reply).not.toMatch(/BOT_TOKEN|secret|stack/i);
    expect(JSON.stringify(vi.mocked(adapters.safeLog).mock.calls)).not.toMatch(/BOT_TOKEN|secret/);
  });
});

