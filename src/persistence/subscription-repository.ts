import type Database from "better-sqlite3";

export interface SubscriptionRecord { id: string; userId: string; channelId: string }

export class SubscriptionRepository {
  constructor(private readonly database: Database.Database) {}

  findForUser(userId: string, subscriptionId: string): SubscriptionRecord | undefined {
    return this.database.prepare(
      "SELECT id, user_id AS userId, channel_id AS channelId FROM subscriptions WHERE id = ? AND user_id = ?",
    ).get(subscriptionId, userId) as SubscriptionRecord | undefined;
  }

  deleteForUser(userId: string, subscriptionId: string): boolean {
    return this.database.prepare("DELETE FROM subscriptions WHERE id = ? AND user_id = ?")
      .run(subscriptionId, userId).changes === 1;
  }
}
