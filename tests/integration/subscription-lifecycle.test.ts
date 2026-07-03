import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { openDatabase } from "../../src/persistence/database.js";
import { SubscriptionService } from "../../src/subscriptions/service.js";

function fixture(): { service: SubscriptionService; database: ReturnType<typeof openDatabase>; close: () => void } {
  const directory = mkdtempSync(join(tmpdir(), "subscriptions-"));
  const database = openDatabase(join(directory, "bot.sqlite"));
  return { service: new SubscriptionService(database), database, close: () => { database.close(); rmSync(directory, { recursive: true, force: true }); } };
}

describe("subscription setup and lifecycle", () => {
  // @trace FR-6, FR-7, FR-8, FR-9, FR-10, FR-28
  it("creates an independent active subscription from a resolved public channel and terms", () => {
    const { service, close } = fixture();
    try {
      const userId = service.upsertUser(101, "uk");
      service.beginAdd(userId);
      service.setResolvedChannel(userId, { id: "-10077", username: "public_channel", headMessageId: 50 });
      const id = service.createFromPending(userId, "війна, росія, напад, планується, обстріл");
      expect(service.list(userId)).toEqual([{ id, username: "public_channel", status: "active" }]);
      expect(service.subscriptionIdsForUser(userId)).toEqual([id]);
      expect(service.pending(userId)).toBeUndefined();
      service.beginAdd(userId);
      service.setResolvedChannel(userId, { id: "-10077", username: "public_channel", headMessageId: 51 });
      expect(() => service.createFromPending(userId, "війна, росія, напад, планується, обстріл")).toThrow(/already exists/i);
    } finally { close(); }
  });

  // @trace FR-23, FR-26, FR-27
  it("lists owner data and removes only the selected subscription with its delivery identifiers", () => {
    const { service, close } = fixture();
    try {
      const userId = service.upsertUser(102, "en");
      service.beginAdd(userId);
      service.setResolvedChannel(userId, { id: "-10078", username: "another_channel", headMessageId: 1 });
      const id = service.createFromPending(userId, "attack, warning");
      expect(service.markDeletingForUser("tg:999", id)).toBe(false);
      expect(service.markDeletingForUser(userId, id)).toBe(true);
      expect(service.commitRemove(userId, id)).toBe(true);
      expect(service.list(userId)).toEqual([]);
    } finally { close(); }
  });

  // @trace FR-24, FR-25, FR-26
  it("requires a current confirmation token and supports Telegram block deletion", () => {
    const first = fixture();
    try {
      const userId = first.service.upsertUser(103, "en");
      const token = first.service.issueDeleteConfirmation(userId);
      expect(first.service.verifyDeleteToken(userId, "wrong")).toBe(false);
      expect(first.service.verifyDeleteToken(userId, token)).toBe(true);
      first.service.markAllDeleting(userId);
      expect(first.service.subscriptionIdsForUser(userId)).toEqual([]);
      expect(first.service.commitDeleteUser(userId)).toBe(true);
      expect(first.service.list(userId)).toEqual([]);
      first.service.upsertUser(103, "en");
      first.service.markAllDeleting("tg:103");
      expect(first.service.commitDeleteUser("tg:103")).toBe(true);
      expect(first.service.list("tg:103")).toEqual([]);
    } finally { first.close(); }
  });

  // @trace FR-24
  it("rejects an expired delete-data confirmation", () => {
    const current = fixture();
    try {
      const userId = current.service.upsertUser(104, "en");
      const token = current.service.issueDeleteConfirmation(userId);
      current.database.prepare("UPDATE pending_setups SET updated_at=? WHERE user_id=?").run(Date.now() - 11 * 60_000, userId);
      expect(current.service.verifyDeleteToken(userId, token)).toBe(false);
      expect(current.database.prepare("SELECT 1 FROM users WHERE id=?").get(userId)).toBeDefined();
    } finally { current.close(); }
  });
});
