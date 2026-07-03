import type Database from "better-sqlite3";

export class SqliteDeliveryWorkflow {
  public constructor(private readonly database: Database.Database) {}

  public seedActiveSubscription(subscriptionId: string): void {
    const now = Date.now();
    this.database.prepare("INSERT OR IGNORE INTO users (id, telegram_user_id, locale, created_at) VALUES ('test-user', '1', 'en', ?)").run(now);
    this.database.prepare("INSERT OR IGNORE INTO channels (id, telegram_channel_id, username, created_at) VALUES ('test-channel', '-1001', 'test_channel', ?)").run(now);
    this.database.prepare("INSERT OR IGNORE INTO subscriptions (id, user_id, channel_id, status, created_at) VALUES (?, 'test-user', 'test-channel', 'active', ?)").run(subscriptionId, now);
  }

  public claim(subscriptionId: string, channelId: string, messageId: number, encryptedPayload: string): boolean {
    const result = this.database.prepare("INSERT OR IGNORE INTO deliveries (subscription_id, channel_id, telegram_message_id, state, encrypted_payload, created_at) SELECT ?, ?, ?, 'pending', ?, ? WHERE EXISTS (SELECT 1 FROM subscriptions WHERE id = ? AND status = 'active')").run(subscriptionId, channelId, String(messageId), encryptedPayload, Date.now(), subscriptionId);
    return result.changes === 1;
  }

  public complete(subscriptionId: string, _channelId: string, messageId: number): void {
    this.database.prepare("UPDATE deliveries SET state='completed', encrypted_payload=NULL, lease_owner=NULL, lease_deadline=NULL WHERE subscription_id=? AND telegram_message_id=?").run(subscriptionId, String(messageId));
  }

  public acquireLease(subscriptionId: string, _channelId: string, messageId: number, workerId: string, deadline: number): { acquired: boolean } {
    const result = this.database.prepare("UPDATE deliveries SET state='sending', lease_owner=?, lease_deadline=? WHERE subscription_id=? AND telegram_message_id=? AND state='pending' AND EXISTS (SELECT 1 FROM subscriptions WHERE id=? AND status='active')").run(workerId, deadline, subscriptionId, String(messageId), subscriptionId);
    return { acquired: result.changes === 1 };
  }

  public markDeleting(subscriptionId: string): void {
    this.database.prepare("UPDATE subscriptions SET status='deleting' WHERE id=?").run(subscriptionId);
  }

  public expireLease(subscriptionId: string, _channelId: string, messageId: number, now: number): { state: string; category: string; payloadPresent: boolean } {
    this.database.prepare("UPDATE deliveries SET state='terminal', terminal_category='AMBIGUOUS_SEND_OUTCOME', encrypted_payload=NULL, lease_owner=NULL WHERE subscription_id=? AND telegram_message_id=? AND state='sending' AND lease_deadline < ?").run(subscriptionId, String(messageId), now);
    const row = this.database.prepare("SELECT state, terminal_category, encrypted_payload FROM deliveries WHERE subscription_id=? AND telegram_message_id=?").get(subscriptionId, String(messageId)) as { state: string; terminal_category: string; encrypted_payload: string | null };
    return { state: row.state, category: row.terminal_category, payloadPresent: row.encrypted_payload !== null };
  }

  public commitDeletion(subscriptionId: string): void {
    const sending = this.database.prepare("SELECT 1 FROM deliveries WHERE subscription_id=? AND state='sending'").get(subscriptionId);
    if (sending) throw new Error("Sending lease is still active");
    this.database.prepare("DELETE FROM subscriptions WHERE id=? AND status='deleting'").run(subscriptionId);
  }
}
