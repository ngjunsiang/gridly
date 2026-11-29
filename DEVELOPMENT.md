# Developing gridly

Practical workflows and the gotchas that will bite you otherwise.

## Run locally

```bash
npm run serve        # serves on http://127.0.0.1:8080 (no-store headers)
# or any static server: python3 -m http.server, etc.
```

ES modules require http:// — opening index.html via file:// will not work.

## Tests

```bash
npm install          # installs @playwright/test
npx playwright install chromium   # once per machine
npm test             # starts the dev server on :4173 and runs tests/
```

The suite (tests/gridly.spec.js) covers boot/seed, placement, drag
rejection and swaps, affordances, modes, renames, constraints,
persistence, undo/redo, and keyboard navigation. CI runs it before
every Pages deploy (see .github/workflows/deploy-pages.yml).

## The service worker will serve you yesterday's code

`sw.js` precaches the app shell. During development this means:

- **Change any cached asset → bump `VERSION` in sw.js.** Otherwise
  returning browsers keep the old version until the update cycle
  completes (one extra load after the new SW installs).
- Installs fetch with `cache: "reload"`, so a fresh install never
  caches stale HTTP copies — but the *page itself* can still render
  HTTP-cached modules on the first load after a deploy. Reload twice
  when verifying.
- To force a clean state in a browser: unregister service workers,
  delete caches, then reload:

```js
await Promise.all((await navigator.serviceWorker.getRegistrations()).map(r => r.unregister()));
await Promise.all((await caches.keys()).map(k => caches.delete(k)));
```

`scripts/devserver.py` sends `Cache-Control: no-store`, which removes
the HTTP-cache half of the problem but not the SW precache half.

## Architecture in one line

DOM events → FSM (`state.js`) → commands (`command.js`) → DOM mutation
→ autosave (`board-state.js`). See ARCHITECTURE.md.
