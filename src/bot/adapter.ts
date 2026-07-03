import { Bot } from "grammy";

import { handleInteraction, type InteractionPorts } from "./interaction.js";

export function createBot(token: string, ports: InteractionPorts): Bot {
  const bot = new Bot(token);
  bot.on("message:text", async (context) => {
    await handleInteraction(
      {
        trusted: true,
        chat: { id: context.chat.id, type: context.chat.type },
        from: context.from
          ? { id: context.from.id, languageCode: context.from.language_code }
          : undefined,
        text: context.message.text,
      },
      ports,
    );
  });
  return bot;
}
