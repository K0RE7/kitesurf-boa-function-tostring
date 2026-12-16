# Kitesurf: functions that run on boa stringify as `function () { [native code] }`

A function created by `eval`, by `new Function`, or by a script inserted after the page loaded runs on boa in Kitesurf. When a page script calls `String(fn)` on it, Kitesurf returns `function () { [native code] }` (for a method, the source of an internal trampoline). Chrome returns the function's source.

MediaWiki caches its modules in `localStorage` as `String(fn)`. In Kitesurf every cached module is `function () { [native code] }`, so the next Wikipedia page fails to load from the cache, retries in a loop, and on Browser Run is terminated at the page memory limit.

## Run it

```sh
npm install
node tostring.mjs  <endpoint>   # the repro: stringifies functions created four ways, plus a control
node wikipedia.mjs <endpoint>   # the impact: loads Mont_Blanc, then Hedgehog, in one page
```

`<endpoint>` is a Kitesurf `/devtools/browser` WebSocket URL, `browser-run` (Browser Run with `browser=kitesurf`; set `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN`), or `chrome` (local Chrome). `wikipedia.mjs` reads a live site, so its counts vary a little between runs.

## Results

`tostring.mjs`:

| Engine | `eval`, `new Function`, inserted script | method | Output |
| --- | --- | --- | --- |
| Chrome | source | source | `results/tostring-chrome.txt` |
| Kitesurf `main` at 7c95cf2 | `function () { [native code] }` | trampoline source | `results/tostring-kitesurf-7c95cf2.txt` |
| Browser Run, 2026-12-16 | `function () { [native code] }` | trampoline source | `results/tostring-browser-run.txt` |
| Kitesurf 7c95cf2 with the patch | source | source | `results/tostring-kitesurf-7c95cf2-patched.txt` |

`wikipedia.mjs` (the two Kitesurf builds ran in a local container with no memory limit):

| Engine | Mont_Blanc | Hedgehog | Output |
| --- | --- | --- | --- |
| Browser Run, 2026-12-16 | 101 modules cached, all `[native code]` | 158 `load.php` requests, then `Kitesurf: page exceeded its memory limit and was terminated.` | `results/wikipedia-browser-run.txt` |
| Kitesurf 7c95cf2 | 101 modules cached, all `[native code]` | 269 requests, 83 cache failures, cache refilled with `[native code]` modules | `results/wikipedia-kitesurf-7c95cf2.txt` |
| Kitesurf 7c95cf2 with the patch | 97 modules cached | 18 requests, 86 cache hits, 0 failures | `results/wikipedia-kitesurf-7c95cf2-patched.txt` |

Normal for one article is about 23 requests. The patched build caches 97 modules, not 101, because MediaWiki skips modules over 100 kB ([T66721](https://phabricator.wikimedia.org/T66721)); a `[native code]` string is always short enough.

## Patch

`0001-core-page-script-print-the-source-of-functions-that-run-on-boa.patch`, against Kitesurf `main` at 7c95cf2. When `Function.prototype.toString` is called on one of the bridge's stand-ins for a boa function, it returns the source boa keeps for that function. The stand-in is found through the registry that `ks_is_bridged` uses, so no page `Proxy` trap runs.

With the patch, `pnpm run check`, `pnpm run lint:rust`, the unit and Rust tests, and the e2e files that use `toString`, `eval`, `new Function` or inserted scripts pass, as on unpatched `main`. `new Function` prints boa's `function(){return 3}` rather than Chrome's `function anonymous(…)` form; that comes from how Kitesurf builds the function and is outside this patch.
