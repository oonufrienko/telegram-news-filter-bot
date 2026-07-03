import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import {
  canonicalizeToken,
  evaluatePost,
  evaluateSubscriptions,
  prepareTerms,
  tokenize,
} from "../../src/matching/index.js";

type CorpusEntry = { token: string; route: string; key: string; group: string };
const corpus = JSON.parse(
  readFileSync(new URL("../fixtures/suffix-v1-corpus.json", import.meta.url), "utf8"),
) as CorpusEntry[];

describe("canonicalization and suffix-v1", () => {
  // @trace FR-12
  it("normalizes NFKC, case, punctuation, combining forms, and apostrophes", () => {
    expect(tokenize("ＲОСІЯ, Києва. об’єкт")).toEqual(["rосія", "києва", "об'єкт"]);
    expect(tokenize("и\u0306")).toEqual(tokenize("й"));
    expect(tokenize("!!! 🛰️")).toEqual([]);
    expect(canonicalizeToken("рос").key).not.toBe(canonicalizeToken("росія").key);
  });

  it("keeps mixed scripts exact and splits adjacent letter and number runs", () => {
    expect(canonicalizeToken("рr")).toMatchObject({ route: "exact", key: "exact:рr" });
    expect(canonicalizeToken("рr").key).not.toBe(canonicalizeToken("рр").key);
    expect(tokenize("abc123")).toEqual(["abc", "123"]);
  });

  // @trace FR-13, FR-18
  it.each(corpus)("canonicalizes corpus token $token without AI", ({ token, route, key }) => {
    expect(canonicalizeToken(token)).toEqual({ normalized: token.normalize("NFKC").toLowerCase(), route, key });
  });

  // @trace FR-13
  it("makes planuietsia and planuie canonical equivalents", () => {
    expect(canonicalizeToken("планується").key).toBe("uk:suffix-v1:плану");
    expect(canonicalizeToken("планує").key).toBe("uk:suffix-v1:плану");
  });
});

describe("terms, phrases, and fixed threshold", () => {
  // @trace FR-14, FR-16
  it("deduplicates canonical terms and counts repeated occurrences once", () => {
    const terms = prepareTerms("планується, планує, росія");
    const result = evaluatePost(terms, "Росія Росія планує планує");

    expect(terms).toHaveLength(2);
    expect(result).toMatchObject({ distinctCount: 2, requiredCount: 2, matchedCount: 2, matched: true });
  });

  // @trace FR-14, FR-15
  it.each([
    [2, 2],
    [4, 3],
    [5, 3],
  ])("requires ceil(60%% of %i) = %i", (count, expected) => {
    const terms = prepareTerms(Array.from({ length: count }, (_, index) => `term${index}`).join(","));
    expect(evaluatePost(terms, "").requiredCount).toBe(expected);
  });

  // @trace FR-14, FR-15
  it("matches at the boundary and rejects one below it", () => {
    const terms = prepareTerms("alpha,beta,gamma,delta,epsilon");
    expect(evaluatePost(terms, "alpha beta gamma").matched).toBe(true);
    expect(evaluatePost(terms, "alpha beta").matched).toBe(false);
  });

  // @trace FR-14
  it("rejects an empty configured-item set", () => {
    expect(() => prepareTerms(" , , ")).toThrow(/term/i);
  });

  // @trace FR-12, FR-16
  it("requires phrases to be contiguous and ordered", () => {
    const phrase = prepareTerms("черговий обстріл");
    expect(evaluatePost(phrase, "планує черговий, обстріл України").matched).toBe(true);
    expect(evaluatePost(phrase, "обстріл черговий").matched).toBe(false);
    expect(evaluatePost(phrase, "черговий масований обстріл").matched).toBe(false);
  });
});

describe("acceptance examples and isolation", () => {
  const configured = prepareTerms("війна, росія, напад, планується, обстріл");

  // @trace FR-12, FR-13, FR-14, FR-16
  it("matches the supplied positive example", () => {
    const post =
      "Росія планує черговий обстріл України, Києва. Вони давно це планували. При обяві тривоги ходіть в укриття.";
    expect(evaluatePost(configured, post)).toMatchObject({ matchedCount: 3, requiredCount: 3, matched: true });
  });

  // @trace FR-15
  it("rejects the supplied negative example", () => {
    const post =
      "Президент України відвідав країни Балтії, заручився підтримкою у війні з Росією. Проти Росії ввели жорсткіші санкції.";
    expect(evaluatePost(configured, post)).toMatchObject({ matchedCount: 2, requiredCount: 3, matched: false });
  });

  // @trace FR-17
  it("evaluates only the source channel and each subscription's own terms", () => {
    const results = evaluateSubscriptions(
      "channel-a",
      "Росія планує обстріл",
      [
        { id: "sub-a1", userId: "user-1", channelId: "channel-a", terms: configured },
        { id: "sub-a2", userId: "user-2", channelId: "channel-a", terms: prepareTerms("спорт, футбол") },
        { id: "sub-b", userId: "user-3", channelId: "channel-b", terms: configured },
      ],
    );

    expect(results).toEqual([
      expect.objectContaining({ subscriptionId: "sub-a1", userId: "user-1", matched: true }),
      expect.objectContaining({ subscriptionId: "sub-a2", userId: "user-2", matched: false }),
    ]);
    expect(JSON.stringify(results)).not.toMatch(/Росія|спорт|обстріл/);
  });

  // @trace FR-18
  it("does not match a lexically absent synonym", () => {
    expect(evaluatePost(prepareTerms("напад"), "атака").matched).toBe(false);
  });
});
