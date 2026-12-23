'use strict';
// A new player is asked who she or he is before anything else (src/ui/outfit-ui.js), now that the boy has pictures.
// The browser checks that are about something else must get past that screen the way a child would: first tap picks the girl,
// second tap (after the 250 ms guard) chooses her. Put   require('../helpers/answer-pick.js');   at the top of such a script,
// BEFORE it requires playwright-core: this file patches the same playwright-core module (PLAYWRIGHT_CORE), so every page that
// script opens answers the screen after goto() and reload(). check-outfit.js does not use it: that script is about the screen.
const pw = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');

async function answer(p) {
  try {
    if (!(await p.$('#rolepick'))) return;
    await p.click('#rolepick .rolecard[data-role=girl]', { timeout: 3000 });
    await p.waitForTimeout(320);
    await p.click('#rolepick .rolecard[data-role=girl]', { timeout: 3000 });
    await p.waitForTimeout(200);
    // what the screen said and wrote is set-up, not what the check is about: clear the logs the scripts keep
    await p.evaluate(() => { ['__said', '__sets', '__writes'].forEach((k) => { if (Array.isArray(window[k])) window[k].length = 0; }); });
  } catch (e) { /* the page went away or the screen was not there: nothing to answer */ }
}

function patchPage(p) {
  if (p.__answers) return p;
  p.__answers = true;
  // a page that does not set up its own fake speech gets one that ends at once: a screen change waits for the voice to end (voice-gate.js),
  // and headless Chrome has no voice to end it. A script's own fake (addInitScript later) replaces this one.
  p.addInitScript(() => { try { Object.defineProperty(window, 'speechSynthesis', { value: { cancel() {}, speak(u) { setTimeout(() => u.onend && u.onend(), 30); } }, configurable: true }); } catch (e) { /* keep the real one */ } });
  // the opening story (src/ui/opening-ui.js) plays once for a new save and would cover every page these scripts look at: keep it out of the way
  // (check-story-opening.js is about it and deletes this flag)
  p.addInitScript(() => { window.__LE_NO_OPENING = true; });
  ['goto', 'reload'].forEach((m) => { const f = p[m].bind(p); p[m] = async (...a) => { const r = await f(...a); await answer(p); return r; }; });
  return p;
}
function patchContext(c) {
  if (c.__answers) return c;
  c.__answers = true;
  const np = c.newPage.bind(c);
  c.newPage = async (...a) => patchPage(await np(...a));
  return c;
}
function patchBrowser(b) {
  const nc = b.newContext.bind(b), np = b.newPage.bind(b);
  b.newContext = async (...a) => patchContext(await nc(...a));
  b.newPage = async (...a) => patchPage(await np(...a));
  return b;
}

const launch = pw.chromium.launch.bind(pw.chromium);
pw.chromium.launch = async (...a) => patchBrowser(await launch(...a));

module.exports = { answer };
