import { Bot, Keyboard } from "grammy";

import { env } from "../config/env.ts";
import { adminAuth } from "../lib/firebase.ts";
import { linkChat, getSession, sessionForChat, unlinkChat } from "./sessions.ts";

const EXPIRED = "This sign-in expired. Go back to the app and try again.";

// ---- Telegram bot ---------------------------------------------------------

export function startTelegramBot(): void {
  if (!env.botToken) {
    console.warn("No BOT_TOKEN set — Telegram sign-in is disabled.");
    return;
  }

  const bot = new Bot(env.botToken);

  // Opening t.me/YourBot?start=CODE sends "/start CODE"; grammY puts the
  // payload in ctx.match.
  bot.command("start", async (ctx) => {
    if (!getSession(ctx.match)) return ctx.reply(EXPIRED);

    linkChat(ctx.chat.id, ctx.match);
    await ctx.reply("Tap the button below to sign in with your phone number:", {
      reply_markup: new Keyboard()
        .requestContact("✅ Share my phone number")
        .oneTime()
        .resized(),
    });
  });

  bot.on("message:contact", async (ctx) => {
    const contact = ctx.message.contact;
    if (contact.user_id !== ctx.from.id) {
      return ctx.reply("Please use the button to share your own contact.");
    }

    const session = sessionForChat(ctx.chat.id);
    if (!session) return ctx.reply(EXPIRED);

    const uid = `tg:${ctx.from.id}`;
    const phoneNumber = "+" + contact.phone_number.replace(/\D/g, "");
    try {
      await adminAuth.getUser(uid);
    } catch {
      await adminAuth
        .createUser({ uid, displayName: ctx.from.first_name, phoneNumber })
        .catch(() =>
          adminAuth.createUser({ uid, displayName: ctx.from.first_name }),
        );
    }

    session.status = "done";
    session.token = await adminAuth.createCustomToken(uid);
    unlinkChat(ctx.chat.id);
    await ctx.reply("You're signed in! Go back to the app 🎉", {
      reply_markup: { remove_keyboard: true },
    });
  });

  bot.catch((err) => console.error("bot error:", err));

  bot.start().catch((err: unknown) => {
    console.error("Telegram bot failed to start; the HTTP API is unaffected:", err);
  });
}
