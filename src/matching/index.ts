import { suffixRules, type Route } from "./rules.js";

export interface CanonicalToken { readonly normalized: string; readonly route: Route; readonly key: string }
export interface PreparedItem { readonly keys: readonly string[] }
export type PreparedTerms = readonly PreparedItem[];
export interface MatchDecision { readonly distinctCount: number; readonly requiredCount: number; readonly matchedCount: number; readonly matched: boolean }
export interface PreparedSubscription { readonly id: string; readonly userId: string; readonly channelId: string; readonly terms: PreparedTerms }
export interface SubscriptionDecision extends MatchDecision { readonly subscriptionId: string; readonly userId: string }

const ukrainianDiscriminators = /[іїєґ]/u;
const russianDiscriminators = /[ыэъё]/u;
const letters = /^\p{L}+$/u;

function normalize(value: string): string {
  return value.normalize("NFKC").toLowerCase().replaceAll("’", "'");
}

export function tokenize(value: string): string[] {
  return normalize(value).match(/\p{L}+(?:'\p{L}+)*|\p{N}+/gu) ?? [];
}

function routeToken(token: string): Route {
  if (/^[a-z]+$/u.test(token)) return "en:suffix-v1";
  if (!letters.test(token) || !/^\p{Script=Cyrillic}+$/u.test(token)) return "exact";
  const ukrainian = ukrainianDiscriminators.test(token);
  const russian = russianDiscriminators.test(token);
  if (ukrainian && !russian) return "uk:suffix-v1";
  if (russian && !ukrainian) return "ru:suffix-v1";
  return "exact";
}

function stem(token: string, route: Exclude<Route, "exact">): string {
  for (const rule of suffixRules[route]) {
    if (!token.endsWith(rule.suffix)) continue;
    const candidate = `${token.slice(0, -rule.suffix.length)}${rule.replacement}`;
    if ([...candidate].filter((character) => /\p{L}/u.test(character)).length >= 3) return candidate;
    return token;
  }
  return token;
}

export function canonicalizeToken(value: string): CanonicalToken {
  const normalized = normalize(value);
  const route = routeToken(normalized);
  const canonical = route === "exact" ? normalized : stem(normalized, route);
  return Object.freeze({ normalized, route, key: `${route}:${canonical}` });
}

export function prepareTerms(input: string): PreparedTerms {
  const unique = new Map<string, PreparedItem>();
  for (const rawItem of input.split(",")) {
    const keys = tokenize(rawItem).map((token) => canonicalizeToken(token).key);
    if (keys.length === 0) continue;
    const identity = JSON.stringify(keys);
    if (!unique.has(identity)) unique.set(identity, Object.freeze({ keys: Object.freeze(keys) }));
  }
  if (unique.size === 0) throw new Error("At least one search term is required");
  return Object.freeze([...unique.values()]);
}

function occurs(item: PreparedItem, postKeys: readonly string[]): boolean {
  if (item.keys.length > postKeys.length) return false;
  for (let start = 0; start <= postKeys.length - item.keys.length; start += 1) {
    if (item.keys.every((key, offset) => postKeys[start + offset] === key)) return true;
  }
  return false;
}

export function evaluatePost(terms: PreparedTerms, post: string): MatchDecision {
  const postKeys = tokenize(post).map((token) => canonicalizeToken(token).key);
  const matchedCount = terms.reduce((count, item) => count + (occurs(item, postKeys) ? 1 : 0), 0);
  const requiredCount = Math.ceil(terms.length * 0.6);
  return Object.freeze({ distinctCount: terms.length, requiredCount, matchedCount, matched: matchedCount >= requiredCount });
}

export function evaluateSubscriptions(channelId: string, post: string, subscriptions: readonly PreparedSubscription[]): readonly SubscriptionDecision[] {
  return Object.freeze(subscriptions.filter((subscription) => subscription.channelId === channelId).map((subscription) => {
    const decision = evaluatePost(subscription.terms, post);
    return Object.freeze({ subscriptionId: subscription.id, userId: subscription.userId, ...decision });
  }));
}
