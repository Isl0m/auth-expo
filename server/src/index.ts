import { createApp } from "./app.ts";
import { env } from "./config/env.ts";
import { runMigrations } from "./db/index.ts";
import { ensureCatalog } from "./feed/catalog.ts";
import { startTelegramBot } from "./telegram/bot.ts";

async function main() {
  await runMigrations();
  await ensureCatalog();

  createApp().listen(env.port, () => {
    console.log(`Auth + feed server listening on http://0.0.0.0:${env.port}`);
  });

  startTelegramBot();
}

main().catch((err) => {
  console.error("failed to start:", err);
  process.exit(1);
});
