// Loads two English Wikipedia articles in one page and prints, per article, the load.php requests,
// what MediaWiki saved in its localStorage module store, and the store's hit and failure counters.
//   node wikipedia.mjs <ws endpoint> | browser-run
import { connect, firstPage } from "./connect.mjs";

const browser = await connect(process.argv[2]);
const page = await firstPage(browser);
let requests = 0;
let engineError = "";
page.on("request", (r) => { if (r.url().includes("/w/load.php")) requests++; });
page.on("console", (m) => { if (m.text().startsWith("Kitesurf:")) engineError = m.text(); });

for (const article of ["Mont_Blanc", "Hedgehog"]) {
  requests = 0;
  try {
    await page.goto(`https://en.wikipedia.org/wiki/${article}`, { timeout: 90000 });
    await page.waitForTimeout(8000);
    const store = await page.evaluate(() => {
      const raw = localStorage.getItem("MediaWikiModuleStore:enwiki");
      const modules = raw ? Object.values(JSON.parse(raw).items) : [];
      const { hits, failed } = mw.loader.store.stats;
      return {
        stored: modules.length,
        broken: modules.filter((m) => m.includes("[native code]")).length,
        hits,
        failed,
        first: modules[0]?.split("\n")[0].slice(0, 60),
      };
    });
    console.log(`${article}: ${requests} load.php requests; store: ${store.stored} modules, ${store.broken} contain [native code], ${store.hits} hits, ${store.failed} failed`);
    if (store.first) console.log(`  first stored module: ${JSON.stringify(store.first)}`);
  } catch (e) {
    console.log(`${article}: ${e.message.split("\n")[0]} after ${requests} load.php requests`);
    if (engineError) console.log(`  ${engineError}`);
    break;
  }
}
await browser.close().catch(() => {});
