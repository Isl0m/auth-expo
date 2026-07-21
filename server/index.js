const crypto = require("node:crypto");

const express = require("express");
const admin = require("firebase-admin");
const { Bot, Keyboard } = require("grammy");

admin.initializeApp({
  credential: admin.credential.cert(require("./service-account.json")),
});

if (!process.env.BOT_TOKEN) {
  console.error("Missing BOT_TOKEN. Put it in server/.env (see README).");
  process.exit(1);
}

const SESSION_TTL_MS = 5 * 60 * 1000;
const sessions = new Map(); // code -> { status, token, expiresAt }
const chatToCode = new Map(); // Telegram chat id -> session code

// ---- HTTP API the app talks to -------------------------------------------

const app = express();

app.post("/sessions", (_req, res) => {
  const code = crypto.randomBytes(8).toString("hex");
  sessions.set(code, {
    status: "pending",
    token: null,
    expiresAt: Date.now() + SESSION_TTL_MS,
  });
  res.json({ code });
});

app.get("/sessions/:code", (req, res) => {
  const session = sessions.get(req.params.code);
  if (!session || session.expiresAt < Date.now()) {
    return res.status(404).json({ status: "expired" });
  }
  if (session.status === "done") {
    sessions.delete(req.params.code); // each token is delivered only once
    return res.json({ status: "done", token: session.token });
  }
  res.json({ status: "pending" });
});

app.listen(8787, () => {
  console.log("Auth server listening on http://0.0.0.0:8787");
});

// ---- Telegram bot ---------------------------------------------------------

const bot = new Bot(process.env.BOT_TOKEN);

// Opening t.me/YourBot?start=CODE sends "/start CODE"; grammY puts the
// payload in ctx.match.
bot.command("start", async (ctx) => {
  const session = sessions.get(ctx.match);
  if (!session || session.expiresAt < Date.now()) {
    return ctx.reply("This sign-in expired. Go back to the app and try again.");
  }
  chatToCode.set(ctx.chat.id, ctx.match);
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

  const code = chatToCode.get(ctx.chat.id);
  const session = code && sessions.get(code);
  if (!session || session.expiresAt < Date.now()) {
    return ctx.reply("This sign-in expired. Go back to the app and try again.");
  }

  const uid = `tg:${ctx.from.id}`;
  const phoneNumber = "+" + contact.phone_number.replace(/\D/g, "");
  try {
    await admin.auth().getUser(uid);
  } catch {
    await admin
      .auth()
      .createUser({ uid, displayName: ctx.from.first_name, phoneNumber })
      .catch(() =>
        admin.auth().createUser({ uid, displayName: ctx.from.first_name }),
      );
  }

  session.status = "done";
  session.token = await admin.auth().createCustomToken(uid);
  chatToCode.delete(ctx.chat.id);
  await ctx.reply("You're signed in! Go back to the app 🎉", {
    reply_markup: { remove_keyboard: true },
  });
});

bot.catch((err) => console.error("bot error:", err));

bot.start();
