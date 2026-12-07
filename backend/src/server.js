import { createApp } from "./app.js";
import { config } from "./config.js";

const app = createApp();

app.listen(config.port, () => {
  console.log(`Aqua Audit API listening on http://localhost:${config.port} (${config.env})`);
  console.log(`Dashboard payload: ${config.dashboardFile}`);
  console.log(`Account store:     ${config.storeFile}`);
  if (config.isProduction && config.seed.admin.password === "admin123") {
    console.warn("Warning: demo credentials are active. Set SEED_* variables before deploying.");
  }
});
