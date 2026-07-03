import { randomBytes, randomUUID } from "node:crypto";

import type Database from "better-sqlite3";

import { prepareTerms } from "../matching/index.js";

export interface ChannelResolution { id: string; username: string; headMessageId: number }
export type PendingSetup = { state: string; payload: Record<string, unknown>; updatedAt: number };

export class SubscriptionService {
  public constructor(private readonly database: Database.Database) {}

  public upsertUser(telegramUserId: number, locale: "en" | "uk"): string {
    const id = `tg:${telegramUserId}`;
    this.database.prepare("INSERT INTO users (id, telegram_user_id, locale, created_at) VALUES (?, ?, ?, ?) ON CONFLICT(telegram_user_id) DO UPDATE SET locale=excluded.locale").run(id, String(telegramUserId), locale, Date.now());
    return id;
  }

  public beginAdd(userId: string): void { this.setPending(userId, "awaiting_channel", {}); }

  public pending(userId: string): PendingSetup | undefined {
    const row = this.database.prepare("SELECT state, payload, updated_at AS updatedAt FROM pending_setups WHERE user_id=?").get(userId) as { state: string; payload: string | null; updatedAt: number } | undefined;
    if (!row) return undefined;
    if (Date.now() - row.updatedAt > 30 * 60_000) { this.clearPending(userId); return undefined; }
    return { state: row.state, payload: row.payload ? JSON.parse(row.payload) as Record<string, unknown> : {}, updatedAt: row.updatedAt };
  }

  public setResolvedChannel(userId: string, channel: ChannelResolution): void { this.setPending(userId, "awaiting_terms", channel as unknown as Record<string, unknown>); }

  public createFromPending(userId: string, rawTerms: string): string {
    const pending = this.pending(userId);
    if (!pending || pending.state !== "awaiting_terms") throw new Error("No channel is awaiting terms");
    const prepared = prepareTerms(rawTerms);
    if (prepared.length > 20) throw new Error("At most 20 distinct terms are allowed");
    const channelId = String(pending.payload.id);
    const username = String(pending.payload.username);
    const headMessageId = Number(pending.payload.headMessageId);
    const subscriptionId = randomUUID();
    const termsSignature = JSON.stringify(prepared.map((term) => term.keys));
    this.database.transaction(() => {
      const count = (this.database.prepare("SELECT COUNT(*) AS count FROM subscriptions WHERE user_id=? AND status='active'").get(userId) as { count: number }).count;
      if (count >= 20) throw new Error("At most 20 active subscriptions are allowed");
      if (this.database.prepare("SELECT 1 FROM subscriptions WHERE user_id=? AND channel_id=? AND terms_signature=? AND status='active'").get(userId, channelId, termsSignature)) throw new Error("This subscription already exists");
      this.database.prepare("INSERT INTO channels (id, telegram_channel_id, username, created_at) VALUES (?, ?, ?, ?) ON CONFLICT(telegram_channel_id) DO UPDATE SET username=excluded.username").run(channelId, channelId, username, Date.now());
      this.database.prepare("INSERT INTO subscriptions (id,user_id,channel_id,status,terms_signature,created_at) VALUES (?,?,?,'active',?,?)").run(subscriptionId, userId, channelId, termsSignature, Date.now());
      for (const [index, term] of prepared.entries()) {
        this.database.prepare("INSERT INTO terms (id,subscription_id,value,normalized_value,created_at) VALUES (?,?,?,?,?)").run(`${subscriptionId}:${index}`, subscriptionId, rawTerms.split(",")[index]?.trim() ?? "", JSON.stringify(term.keys), Date.now());
      }
      this.database.prepare("INSERT INTO activation_watermarks (subscription_id,telegram_message_id,activated_at) VALUES (?,?,?)").run(subscriptionId, String(headMessageId), Date.now());
      this.clearPending(userId);
    })();
    return subscriptionId;
  }

  public list(userId: string): Array<{ id: string; username: string; status: string }> {
    return this.database.prepare("SELECT s.id, c.username, s.status FROM subscriptions s JOIN channels c ON c.id=s.channel_id WHERE s.user_id=? ORDER BY s.created_at").all(userId) as Array<{ id: string; username: string; status: string }>;
  }

  public markDeletingForUser(userId: string, subscriptionId: string): boolean {
    return this.database.prepare("UPDATE subscriptions SET status='deleting' WHERE id=? AND user_id=?").run(subscriptionId, userId).changes === 1;
  }
  public commitRemove(userId: string, subscriptionId: string): boolean {
    return this.database.prepare("DELETE FROM subscriptions WHERE id=? AND user_id=? AND status='deleting'").run(subscriptionId, userId).changes === 1;
  }
  public subscriptionIdsForUser(userId: string): string[] {
    return (this.database.prepare("SELECT id FROM subscriptions WHERE user_id=?").all(userId) as Array<{ id: string }>).map(({ id }) => id);
  }
  public markAllDeleting(userId: string): void { this.database.prepare("UPDATE subscriptions SET status='deleting' WHERE user_id=?").run(userId); }

  public issueDeleteConfirmation(userId: string): string {
    const token = randomBytes(6).toString("hex");
    this.setPending(userId, "confirm_delete", { token });
    return token;
  }

  public verifyDeleteToken(userId: string, token: string): boolean {
    const pending = this.pending(userId);
    return Boolean(pending && pending.state === "confirm_delete" && pending.payload.token === token && Date.now() - pending.updatedAt <= 10 * 60_000);
  }
  public commitDeleteUser(userId: string): boolean { return this.database.prepare("DELETE FROM users WHERE id=?").run(userId).changes === 1; }

  private setPending(userId: string, state: string, payload: Record<string, unknown>): void {
    this.database.prepare("INSERT INTO pending_setups (user_id,state,payload,updated_at) VALUES (?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET state=excluded.state,payload=excluded.payload,updated_at=excluded.updated_at").run(userId, state, JSON.stringify(payload), Date.now());
  }
  private clearPending(userId: string): void { this.database.prepare("DELETE FROM pending_setups WHERE user_id=?").run(userId); }
}
