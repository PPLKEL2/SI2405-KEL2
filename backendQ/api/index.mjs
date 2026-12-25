import { app, ensureDatabaseReady } from "../dist/index.js";

export default async function handler(req, res) {
  await ensureDatabaseReady();
  return app(req, res);
}
