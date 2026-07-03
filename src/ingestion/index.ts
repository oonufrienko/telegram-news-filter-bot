export interface IncomingPost {
  channelId: string;
  messageId: number;
  text?: string;
  caption?: string;
  edited?: boolean;
}

export interface MonitoredSubscription {
  id: string;
  channelId: string;
  active: boolean;
  activationMessageId: number;
}

export function processPost(
  post: IncomingPost,
  subscriptions: MonitoredSubscription[],
  match: (subscription: MonitoredSubscription, content: string) => boolean,
): Promise<string[]> {
  if (post.edited) return Promise.resolve([]);
  const content = post.text ?? post.caption;
  if (!content) return Promise.resolve([]);
  const matched: string[] = [];
  for (const subscription of subscriptions) {
    if (subscription.active && subscription.channelId === post.channelId && post.messageId > subscription.activationMessageId && match(subscription, content)) {
      matched.push(subscription.id);
    }
  }
  return Promise.resolve(matched);
}

export function canonicalizeAlbum(posts: IncomingPost[]): IncomingPost & { content?: string } {
  if (posts.length === 0) throw new Error("Album cannot be empty");
  const selected = posts.find((post) => post.caption) ?? [...posts].sort((a, b) => a.messageId - b.messageId)[0]!;
  const content = selected.caption ?? selected.text;
  return content ? { ...selected, content } : { ...selected };
}

export function renderNotification(input: { username: string; messageId: number; content: string; maxLength?: number }): string {
  const link = `https://t.me/${input.username}/${input.messageId}`;
  const header = `@${input.username}\n`;
  const maxLength = input.maxLength ?? 4096;
  const reserved = header.length + link.length + 2;
  const contentBudget = Math.max(0, maxLength - reserved);
  const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });
  const graphemes = [...segmenter.segment(input.content)].map(({ segment }) => segment);
  let content = "";
  for (const grapheme of graphemes) {
    if (`${content}${grapheme}`.length > contentBudget) break;
    content += grapheme;
  }
  if (content.length < input.content.length && contentBudget > 0) {
    while (`${content}…`.length > contentBudget) content = content.slice(0, -1);
    content = `${content}…`;
  }
  return `${header}${content}\n\n${link}`;
}

export function resolveChannelState(input: { username?: string | undefined; readable: boolean }): { active: boolean; reason?: string } {
  if (!input.readable) return { active: false, reason: "CHANNEL_UNAVAILABLE" };
  if (!input.username || !/^[A-Za-z0-9_]{5,32}$/.test(input.username)) return { active: false, reason: "EXACT_LINK_UNAVAILABLE" };
  return { active: true };
}

type Failure = { kind: string; status?: number; retryAfterMs?: number };

export function classifyDeliveryFailure(failure: Failure, attempt: number, maxAttempts: number):
  | { action: "retry"; delayMs: number; nextAttempt: number }
  | { action: "terminal"; category: string; removePayload: true } {
  if (failure.kind === "telegram_rejection" && (failure.status === 429 || (failure.status ?? 0) >= 500) && attempt < maxAttempts) {
    return { action: "retry", delayMs: Math.max(failure.retryAfterMs ?? 0, 1000 * 2 ** attempt), nextAttempt: attempt + 1 };
  }
  return { action: "terminal", category: failure.kind === "ambiguous_transport" ? "AMBIGUOUS_SEND_OUTCOME" : "PERMANENT_TELEGRAM_REJECTION", removePayload: true };
}
