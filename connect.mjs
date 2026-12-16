import { chromium } from "playwright-core";

// <endpoint> is a Kitesurf /devtools/browser WebSocket URL, "browser-run" (Browser Run,
// browser=kitesurf; needs CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN), or "chrome" (local Chrome).
export async function connect(endpoint) {
  if (!endpoint) {
    console.error("usage: node <script> <ws endpoint> | browser-run | chrome");
    process.exit(2);
  }
  if (endpoint === "chrome") return chromium.launch({ channel: "chrome" });
  if (endpoint !== "browser-run") return chromium.connectOverCDP(endpoint);
  const { CLOUDFLARE_ACCOUNT_ID: account, CLOUDFLARE_API_TOKEN: token } = process.env;
  if (!account || !token) {
    console.error("set CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN");
    process.exit(2);
  }
  return chromium.connectOverCDP(
    `wss://api.cloudflare.com/client/v4/accounts/${account}/browser-run/devtools/browser?browser=kitesurf`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
}

export async function firstPage(browser) {
  const context = browser.contexts()[0] ?? (await browser.newContext());
  return context.pages()[0] ?? (await context.newPage());
}
