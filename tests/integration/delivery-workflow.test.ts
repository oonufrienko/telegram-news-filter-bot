import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { openDatabase } from "../../src/persistence/database.js";
import { SqliteDeliveryWorkflow } from "../../src/ingestion/delivery-workflow.js";

describe("durable delivery workflow", () => {
  // @trace FR-20, FR-21
  it("claims duplicate update once, survives restart, and scopes identity per subscription", () => {
    const dir = mkdtempSync(join(tmpdir(), "delivery-workflow-"));
    const path = join(dir, "bot.sqlite");
    try {
      const firstDb = openDatabase(path);
      const first = new SqliteDeliveryWorkflow(firstDb);
      first.seedActiveSubscription("sub-a");
      first.seedActiveSubscription("sub-b");
      expect(first.claim("sub-a", "ch", 321, "encrypted-payload")).toBe(true);
      expect(first.claim("sub-a", "ch", 321, "encrypted-payload")).toBe(false);
      first.complete("sub-a", "ch", 321);
      firstDb.close();

      const reopenedDb = openDatabase(path);
      const reopened = new SqliteDeliveryWorkflow(reopenedDb);
      expect(reopened.claim("sub-a", "ch", 321, "encrypted-payload")).toBe(false);
      expect(reopened.claim("sub-b", "ch", 321, "encrypted-payload")).toBe(true);
      reopenedDb.close();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  // @trace FR-21, FR-22
  it("serializes sending lease with deletion intent and terminalizes expiry ambiguously", () => {
    const dir = mkdtempSync(join(tmpdir(), "delivery-fence-"));
    const db = openDatabase(join(dir, "bot.sqlite"));
    try {
      const workflow = new SqliteDeliveryWorkflow(db);
      workflow.seedActiveSubscription("sub-a");
      workflow.claim("sub-a", "ch", 1, "encrypted-payload");
      expect(workflow.acquireLease("sub-a", "ch", 1, "worker-1", 1_000)).toEqual({ acquired: true });
      workflow.markDeleting("sub-a");
      expect(workflow.acquireLease("sub-a", "ch", 1, "worker-2", 2_000)).toEqual({ acquired: false });
      expect(workflow.expireLease("sub-a", "ch", 1, 2_001)).toEqual({
        state: "terminal",
        category: "AMBIGUOUS_SEND_OUTCOME",
        payloadPresent: false,
      });
      workflow.commitDeletion("sub-a");
      expect(workflow.acquireLease("sub-a", "ch", 1, "worker-3", 3_000)).toEqual({ acquired: false });
    } finally {
      db.close();
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

