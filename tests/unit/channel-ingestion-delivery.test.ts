import { describe, expect, it, vi } from "vitest";

import {
  canonicalizeAlbum,
  classifyDeliveryFailure,
  processPost,
  renderNotification,
  resolveChannelState,
} from "../../src/ingestion/index.js";

describe("post eligibility and canonicalization", () => {
  // @trace FR-11
  it("evaluates only post-activation source-channel text/caption and ignores edits", async () => {
    const match = vi.fn((...args: [{ id: string }, string]) => args.length === 2);
    const subscriptions = [
      { id: "eligible", channelId: "ch-a", active: true, activationMessageId: 700 },
      { id: "old", channelId: "ch-a", active: true, activationMessageId: 701 },
      { id: "other", channelId: "ch-b", active: true, activationMessageId: 1 },
    ];

    await processPost({ channelId: "ch-a", messageId: 701, text: "text", edited: false }, subscriptions, match);
    await processPost({ channelId: "ch-a", messageId: 702, caption: "caption", edited: false }, subscriptions, match);
    await processPost({ channelId: "ch-a", messageId: 703, text: "edited", edited: true }, subscriptions, match);

    expect(match.mock.calls.map(([subscription, content]) => [subscription.id, content])).toEqual([
      ["eligible", "text"],
      ["eligible", "caption"],
      ["old", "caption"],
    ]);
  });

  // @trace FR-11, FR-19
  it("uses one caption-bearing album item or otherwise the lowest message ID", () => {
    expect(canonicalizeAlbum([
      { channelId: "ch", messageId: 12 },
      { channelId: "ch", messageId: 11, caption: "album caption" },
    ])).toMatchObject({ messageId: 11, content: "album caption" });
    expect(canonicalizeAlbum([
      { channelId: "ch", messageId: 12 },
      { channelId: "ch", messageId: 10 },
    ])).toMatchObject({ messageId: 10 });
  });
});

describe("exact notification rendering and channel state", () => {
  // @trace FR-19
  it("renders text/caption with the exact current t.me post link", () => {
    const rendered = renderNotification({ username: "example_channel", messageId: 321, content: "News * item" });
    expect(rendered).toContain("example_channel");
    expect(rendered).toContain("https://t.me/example_channel/321");
    expect(rendered).not.toContain("https://t.me/example_channel\n");
  });

  // @trace FR-19
  it("truncates content deterministically without splitting Unicode or the exact link", () => {
    const input = { username: "example_channel", messageId: 321, content: "🛰️".repeat(5000), maxLength: 256 };
    const first = renderNotification(input);
    expect(first).toBe(renderNotification(input));
    expect(first.length).toBeLessThanOrEqual(256);
    expect(first).toContain("https://t.me/example_channel/321");
    expect(first).not.toContain("�");
  });

  // @trace FR-11, FR-19
  it.each([
    [{ username: undefined, readable: true }, "EXACT_LINK_UNAVAILABLE"],
    [{ username: "bad/name", readable: true }, "EXACT_LINK_UNAVAILABLE"],
    [{ username: "valid_name", readable: false }, "CHANNEL_UNAVAILABLE"],
  ])("inactivates missing/invalid username or inaccessible channel", (state, reason) => {
    expect(resolveChannelState(state)).toEqual({ active: false, reason });
  });
});

describe("delivery outcomes", () => {
  // @trace FR-22
  it("retries only explicit transient rejection and honors longer retry_after", () => {
    expect(classifyDeliveryFailure({ kind: "telegram_rejection", status: 429, retryAfterMs: 30_000 }, 2, 5)).toEqual({
      action: "retry",
      delayMs: 30_000,
      nextAttempt: 3,
    });
  });

  // @trace FR-21, FR-22
  it.each([
    [{ kind: "ambiguous_transport" }, "AMBIGUOUS_SEND_OUTCOME"],
    [{ kind: "telegram_rejection", status: 403 }, "PERMANENT_TELEGRAM_REJECTION"],
  ])("terminalizes %o without retry", (failure, category) => {
    expect(classifyDeliveryFailure(failure, 1, 5)).toEqual({ action: "terminal", category, removePayload: true });
  });
});
