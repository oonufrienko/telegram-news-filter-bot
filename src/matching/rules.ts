export type Route = "uk:suffix-v1" | "ru:suffix-v1" | "en:suffix-v1" | "exact";
export interface SuffixRule { readonly suffix: string; readonly replacement: string }

// Ordered longest-first. Changing these tables requires a suffix algorithm/corpus review.
export const suffixRules: Readonly<Record<Exclude<Route, "exact">, readonly SuffixRule[]>> = Object.freeze({
  "uk:suffix-v1": Object.freeze([
    Object.freeze({ suffix: "ується", replacement: "у" }),
    Object.freeze({ suffix: "ією", replacement: "ія" }),
    Object.freeze({ suffix: "ує", replacement: "у" }),
    Object.freeze({ suffix: "і", replacement: "а" }),
  ]),
  "ru:suffix-v1": Object.freeze([
    Object.freeze({ suffix: "уют", replacement: "" }),
    Object.freeze({ suffix: "и", replacement: "" }),
  ]),
  "en:suffix-v1": Object.freeze([
    Object.freeze({ suffix: "ed", replacement: "" }),
    Object.freeze({ suffix: "s", replacement: "" }),
  ]),
});
