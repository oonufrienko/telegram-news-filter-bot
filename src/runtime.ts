import type Database from "better-sqlite3";
import { Bot, type Context } from "grammy";

import { catalogs, resolveLocale, type Locale } from "./bot/i18n.js";
import { SqliteDeliveryWorkflow } from "./ingestion/delivery-workflow.js";
import { renderNotification } from "./ingestion/index.js";
import { evaluatePost } from "./matching/index.js";
import { SubscriptionService } from "./subscriptions/service.js";
import { MtprotoReader, type ChannelPost } from "./telegram/mtproto.js";

export class ApplicationRuntime {
  private readonly bot: Bot;
  private readonly reader: MtprotoReader;
  private readonly subscriptions: SubscriptionService;
  private readonly deliveries: SqliteDeliveryWorkflow;
  private readonly activeSends = new Map<string, Promise<void>>();

  public constructor(token: string, telegram: { apiId: number; apiHash: string; session: string }, private readonly database: Database.Database) {
    this.bot = new Bot(token);
    this.reader = new MtprotoReader(telegram.apiId, telegram.apiHash, telegram.session);
    this.subscriptions = new SubscriptionService(database);
    this.deliveries = new SqliteDeliveryWorkflow(database);
    this.registerHandlers();
  }

  public async start(): Promise<void> {
    await this.reader.connect();
    this.reader.onPost(async (post) => this.handlePost(post));
    void this.bot.start({ allowed_updates: ["message", "my_chat_member"] });
  }

  public async stop(): Promise<void> {
    await this.bot.stop();
    await this.reader.disconnect();
  }

  private registerHandlers(): void {
    this.bot.command("start", async (context) => this.reply(context, catalogs[this.locale(context)].start));
    this.bot.command("add", async (context) => {
      const userId = this.user(context);
      this.subscriptions.beginAdd(userId);
      await this.reply(context, catalogs[this.locale(context)].enter_channel);
    });
    this.bot.command("list", async (context) => {
      const rows = this.subscriptions.list(this.user(context));
      await this.reply(context, rows.length ? rows.map((row) => `${row.id} — @${row.username} (${row.status})`).join("\n") : catalogs[this.locale(context)].empty_list);
    });
    this.bot.command("remove", async (context) => {
      const id = context.match.trim();
      const locale = this.locale(context);
      const userId = this.user(context);
      if (!id || !this.subscriptions.markDeletingForUser(userId, id)) { await this.reply(context, catalogs[locale].remove_usage); return; }
      await this.activeSends.get(id);
      await this.reply(context, this.subscriptions.commitRemove(userId, id) ? catalogs[locale].removed : catalogs[locale].remove_usage);
    });
    this.bot.command("delete_data", async (context) => {
      const userId = this.user(context);
      const locale = this.locale(context);
      const token = context.match.trim();
      if (token && this.subscriptions.verifyDeleteToken(userId, token)) {
        const ids = this.subscriptions.subscriptionIdsForUser(userId);
        this.subscriptions.markAllDeleting(userId);
        await Promise.all(ids.map((id) => this.activeSends.get(id) ?? Promise.resolve()));
        this.subscriptions.commitDeleteUser(userId);
        await this.reply(context, catalogs[locale].deleted);
        return;
      }
      const confirmation = this.subscriptions.issueDeleteConfirmation(userId);
      await this.reply(context, catalogs[locale].delete_confirm.replace("{token}", confirmation));
    });
    this.bot.on("my_chat_member", async (context) => {
      if (context.chat.type === "private" && context.myChatMember.new_chat_member.status === "kicked") {
        const userId = `tg:${context.chat.id}`;
        const ids = this.subscriptions.subscriptionIdsForUser(userId);
        this.subscriptions.markAllDeleting(userId);
        await Promise.all(ids.map((id) => this.activeSends.get(id) ?? Promise.resolve()));
        this.subscriptions.commitDeleteUser(userId);
      }
    });
    this.bot.on("message:text", async (context) => this.handleSetupInput(context));
  }

  private async handleSetupInput(context: Context & { message: { text: string } }): Promise<void> {
    if (context.message.text.startsWith("/")) return;
    const userId = this.user(context);
    const locale = this.locale(context);
    const pending = this.subscriptions.pending(userId);
    if (pending?.state === "awaiting_channel") {
      try {
        this.subscriptions.setResolvedChannel(userId, await this.reader.resolveAndJoin(context.message.text));
        await this.reply(context, catalogs[locale].enter_terms);
      } catch { await this.reply(context, catalogs[locale].invalid_channel); }
    } else if (pending?.state === "awaiting_terms") {
      try { this.subscriptions.createFromPending(userId, context.message.text); await this.reply(context, catalogs[locale].activated); }
      catch { await this.reply(context, catalogs[locale].internal_error); }
    }
  }

  private async handlePost(post: ChannelPost): Promise<void> {
    const rows = this.database.prepare(`SELECT s.id AS subscriptionId,u.telegram_user_id AS telegramUserId,t.normalized_value AS normalizedValue,w.telegram_message_id AS watermark
      FROM subscriptions s JOIN users u ON u.id=s.user_id JOIN terms t ON t.subscription_id=s.id JOIN activation_watermarks w ON w.subscription_id=s.id
      WHERE s.channel_id=? AND s.status='active'`).all(post.channelId) as Array<{ subscriptionId: string; telegramUserId: string; normalizedValue: string; watermark: string }>;
    const grouped = new Map<string, { telegramUserId: string; terms: Array<{ keys: string[] }>; watermark: number }>();
    for (const row of rows) {
      const current = grouped.get(row.subscriptionId) ?? { telegramUserId: row.telegramUserId, terms: [], watermark: Number(row.watermark) };
      current.terms.push({ keys: JSON.parse(row.normalizedValue) as string[] });
      grouped.set(row.subscriptionId, current);
    }
    for (const [subscriptionId, record] of grouped) {
      if (post.messageId <= record.watermark || !evaluatePost(record.terms, post.content).matched) continue;
      if (!this.deliveries.claim(subscriptionId, post.channelId, post.messageId, "runtime-memory-only")) continue;
      if (!this.deliveries.acquireLease(subscriptionId, post.channelId, post.messageId, "single-worker", Date.now() + 30_000).acquired) continue;
      const sending = (async () => {
      try {
        await this.bot.api.sendMessage(Number(record.telegramUserId), renderNotification({ username: post.username, messageId: post.messageId, content: post.content }));
        this.deliveries.complete(subscriptionId, post.channelId, post.messageId);
      } catch { this.deliveries.expireLease(subscriptionId, post.channelId, post.messageId, Date.now() + 30_001); }
      })();
      this.activeSends.set(subscriptionId, sending);
      try { await sending; } finally { this.activeSends.delete(subscriptionId); }
    }
  }

  private user(context: Context): string {
    if (context.chat?.type !== "private" || !context.from || context.chat.id !== context.from.id) throw new Error("Private chat required");
    return this.subscriptions.upsertUser(context.from.id, this.locale(context));
  }
  private locale(context: Context): Locale { return resolveLocale(context.from?.language_code); }
  private async reply(context: Context, text: string): Promise<void> { await context.reply(text); }
}
