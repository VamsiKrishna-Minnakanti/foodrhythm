import { readFileSync, writeFileSync } from "node:fs";
const value = process.argv[2];
if (!value) throw new Error("Provide your published FoodRhythm HTTPS URL: npm run configure -- https://your-published-address");
const url = new URL(value);
if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash || url.pathname !== "/") {
  throw new Error("Use the published HTTPS origin only, without a path, credentials or query.");
}
if (url.hostname.includes("id-preview--") || url.hostname === "localhost") throw new Error("Use your published address, not a preview address.");
const config = JSON.parse(readFileSync(new URL("./capacitor.config.json", import.meta.url), "utf8"));
config.server = { url: url.origin, cleartext: false };
writeFileSync(new URL("./capacitor.config.json", import.meta.url), JSON.stringify(config, null, 2) + "\n");
console.log("FoodRhythm phone shell configured. Run npm run sync before building.");