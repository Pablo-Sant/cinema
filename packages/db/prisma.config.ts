import "dotenv/config";
import { config as loadEnv } from "dotenv";
import { resolve } from "node:path";
import { defineConfig, env } from "prisma/config";

// The API's local environment file is the source of the database URLs when
// this workspace package is generated from the Turbo dev task.
loadEnv({
  path: resolve(process.cwd(), "../../apps/api/.env"),
  override: false,
});

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: env("DIRECT_URL"),
  },
});
