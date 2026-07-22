function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    console.error(`Missing ${name}. Put it in server/.env (see .env.example).`);
    process.exit(1);
  }
  return value;
}

export const env = {
  databaseUrl: required("DATABASE_URL"),
  port: Number(process.env.PORT ?? 8787),
  botToken: process.env.BOT_TOKEN ?? null,
};
