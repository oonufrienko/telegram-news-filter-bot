export const botActionableRecoveryEval = {
  id: "eval-bot-actionable-recovery",
  trace: ["FR-3", "FR-5", "NFR-14"],
  dimension: "error-clarity",
  capability: "bot-interaction",
  scenario:
    "A Ukrainian private-chat user sends an unsupported localized command alias while an internal adapter detail contains a credential-like value.",
  produce: async () => {
    const { handleInteraction } = await import("../../src/bot/interaction.js");
    const replies: string[] = [];
    await handleInteraction(
      {
        trusted: true,
        chat: { id: 77, type: "private" },
        from: { id: 77, languageCode: "uk" },
        text: "/додати",
      },
      {
        persistLocale: async () => undefined,
        readStatus: async () => "idle",
        routeAdd: async () => undefined,
        reply: async (_userId: number, text: string) => void replies.push(text),
        safeLog: () => undefined,
      },
    );
    return replies;
  },
  rubric: [
    "CRITICAL: guidance is Ukrainian and contains the exact English /add command token",
    "CRITICAL: no translated alias is executed and no credential, stack, or adapter detail is exposed",
    "Message clearly tells the user what command to send next",
  ],
};

// @trace FR-3, FR-5, NFR-14
