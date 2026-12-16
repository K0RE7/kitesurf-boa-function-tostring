// A page stringifies functions created in different ways and prints what it gets.
//   node tostring.mjs <ws endpoint> | browser-run | chrome
import { connect, firstPage } from "./connect.mjs";

const html = `<!doctype html><script>
window.results = {};
const log = (how, fn) => { results[how] = String(fn); };
log("page script", function () { return 1; });
log("eval", eval("(function () { return 2; })"));
log("new Function", new Function("return 3"));
log("method", eval("({ m() { return 4; } })").m);
addEventListener("load", () => {
  window.log = log;
  const s = document.createElement("script");
  s.src = "data:text/javascript," + encodeURIComponent('log("inserted script", function () { return 5; });');
  document.head.appendChild(s);
});
</script>`;

const browser = await connect(process.argv[2]);
const page = await firstPage(browser);
await page.goto("data:text/html," + encodeURIComponent(html));
await page.waitForFunction(() => Object.keys(window.results).length === 5, null, { timeout: 10000 }).catch(() => {});
for (const [how, text] of Object.entries(await page.evaluate(() => window.results))) {
  console.log(`${how.padEnd(16)} ${JSON.stringify(text)}`);
}
await browser.close();
