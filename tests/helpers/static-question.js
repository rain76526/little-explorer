'use strict';
// Chapter 1's questions change every time the game is played. The older browser checks were written for the fixed questions of the fruit shop, so they
// play those: every page they open gets window.__LE_QUESTION = 'static' (a test setting; it is not on the screen or in the address). The checks of the
// changing questions (check-ch1-random.js) do not use this helper and set their own.
// Use: const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
module.exports = function (chromium) {
  if (chromium.__staticQuestion) return chromium;
  chromium.__staticQuestion = true;
  const launch = chromium.launch.bind(chromium);
  const mark = (ctx) => ctx.addInitScript(() => { if (window.__LE_QUESTION === undefined) window.__LE_QUESTION = 'static'; }).then(() => ctx);
  chromium.launch = async function (...a) {
    const b = await launch(...a);
    const newContext = b.newContext.bind(b), newPage = b.newPage.bind(b);
    b.newContext = async (...x) => mark(await newContext(...x));
    b.newPage = async (...x) => { const p = await newPage(...x); await p.context().addInitScript(() => { if (window.__LE_QUESTION === undefined) window.__LE_QUESTION = 'static'; }); return p; };
    return b;
  };
  return chromium;
};
