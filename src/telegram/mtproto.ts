import { Api, TelegramClient, utils } from "telegram";
import { NewMessage, type NewMessageEvent } from "telegram/events/index.js";
import { StringSession } from "telegram/sessions/index.js";

import type { ChannelResolution } from "../subscriptions/service.js";

export interface ChannelPost { channelId: string; username: string; messageId: number; content: string }

export class MtprotoReader {
  private readonly client: TelegramClient;
  public constructor(apiId: number, apiHash: string, session: string) {
    this.client = new TelegramClient(new StringSession(session), apiId, apiHash, { connectionRetries: 5 });
  }
  public async connect(): Promise<void> { await this.client.connect(); }
  public async disconnect(): Promise<void> { await this.client.disconnect(); }
  public async resolveAndJoin(reference: string): Promise<ChannelResolution> {
    const username = normalizeReference(reference);
    const entity = await this.client.getEntity(username);
    await this.client.invoke(new Api.channels.JoinChannel({ channel: entity }));
    const messages = await this.client.getMessages(entity, { limit: 1 });
    const id = utils.getPeerId(entity);
    const canonicalUsername = "username" in entity && typeof entity.username === "string" ? entity.username : username;
    return { id, username: canonicalUsername, headMessageId: messages[0]?.id ?? 0 };
  }
  public onPost(handler: (post: ChannelPost) => Promise<void>): void {
    this.client.addEventHandler((event: NewMessageEvent) => { void this.handleEvent(event, handler); }, new NewMessage({ incoming: true }));
  }
  private async handleEvent(event: NewMessageEvent, handler: (post: ChannelPost) => Promise<void>): Promise<void> {
    if (!event.isChannel || !event.message.message) return;
    const chat = await event.getChat();
    if (!chat || !("username" in chat) || typeof chat.username !== "string" || !event.chatId) return;
    await handler({ channelId: event.chatId.toString(), username: chat.username, messageId: event.message.id, content: event.message.message });
  }
}

export function normalizeReference(reference: string): string {
  const trimmed = reference.trim().replace(/^https?:\/\/(?:www\.)?t\.me\//i, "").replace(/^@/, "").replace(/\/$/, "");
  if (!/^[A-Za-z0-9_]{5,32}$/.test(trimmed)) throw new Error("Invalid public channel reference");
  return trimmed;
}
