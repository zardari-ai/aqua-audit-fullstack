import fs from "node:fs";
import { config } from "./config.js";

fs.rmSync(config.storeFile, { force: true });
fs.rmSync(`${config.storeFile}.tmp`, { force: true });
await import("./store.js");

console.log("Store reset. Demo accounts:");
console.log(`  ${config.seed.admin.username} / ${config.seed.admin.password} (administrator)`);
console.log(`  ${config.seed.user.username} / ${config.seed.user.password} (analyst)`);
