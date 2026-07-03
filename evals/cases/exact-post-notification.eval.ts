export const exactPostNotificationEval = {
  id: "eval-exact-post-notification",
  trace: ["FR-19", "FR-22", "NFR-5"],
  dimension: "notification-clarity",
  capability: "channel-ingestion-delivery",
  scenario: "Render a long markup-bearing caption for public channel example_channel message 321.",
  produce: async () => {
    const { renderNotification } = await import("../../src/ingestion/index.js");
    return renderNotification({
      username: "example_channel",
      messageId: 321,
      content: "Important *caption* 🛰️".repeat(500),
      maxLength: 512,
    });
  },
  rubric: [
    "CRITICAL: output contains the complete exact link https://t.me/example_channel/321",
    "CRITICAL: output identifies the source and remains within the configured limit",
    "Markup is safely escaped and truncation leaves readable Unicode without exposing credentials or search terms",
  ],
};

// @trace FR-19, FR-22, NFR-5
