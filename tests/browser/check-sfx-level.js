'use strict';
// Browser check: the sounds a child has to hear (the calls of the animals, the little train, the three beats of the rhythm) are loud enough next to the voice and never too
// loud. The sound is drawn in an offline audio context (the real sfx.js with a stand-in for AudioContext) and measured: the mean level over the time it sounds and the peak.
// The recorded voice lines measure about -18 dB mean and -2.5 dB peak; the sounds must be at most 8 dB under the voice (mean -26 dB or more) and keep the peak under -5 dB.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-sfx-level.js
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'voice', 'sfx.js'), 'utf8');
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; if (process.env.VERBOSE) console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const p = await b.newPage(); await p.goto('about:blank');
  const ids = ['sfx.call.owl', 'sfx.call.frog', 'sfx.call.dog', 'sfx.train.chug', 'sfx.beat.drum', 'sfx.beat.bell', 'sfx.beat.clap'];
  const out = await p.evaluate(async ({ src, ids }) => {
    const res = {};
    for (const id of ids) {
      let off = null;
      const root = { AudioContext: function () { off = new OfflineAudioContext(1, 44100 * 3, 44100); off.resume = () => Promise.resolve(); return off; }, setTimeout: () => 0, clearTimeout: () => {} };
      const m = { exports: {} };
      new Function('module', src)(m);
      const ok = m.exports.create(root).play(id);
      const buf = await off.startRendering(), d = buf.getChannelData(0);
      let peak = 0, sum = 0, n = 0;
      for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > peak) peak = a; if (a > 0.002) { sum += d[i] * d[i]; n++; } }
      res[id] = { ok, peakDb: +(20 * Math.log10(peak || 1e-9)).toFixed(1), meanDb: +(10 * Math.log10((sum / Math.max(1, n)) || 1e-9)).toFixed(1) };
    }
    return res;
  }, { src, ids });
  ids.forEach((id) => {
    const r = out[id];
    chk(id + ' plays', r.ok === true, r);
    chk(id + ' is not more than 8 dB under the voice (mean ' + r.meanDb + ' dB)', r.meanDb >= -26, r);
    chk(id + ' keeps its peak under -5 dB (' + r.peakDb + ' dB)', r.peakDb <= -5, r);
  });
  await b.close();
  console.log(pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('ERR', e); process.exit(1); });
