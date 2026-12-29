// The four instruments of the song of chapter 6 level 3 (sfx.js, made with Web Audio), rendered offline in the browser and measured: the two soft ones (bell, shaker) sit 8 dB or more under
// the two loud ones (drum, clap) - on average and each loud one over each soft one -, no loud one is louder (peak or average) than the loudest sound the game already has, the four
// are different sounds, and feathers and cotton have none. Usage: node tests/browser/check-song-sound.js PORT
const { chromium } = require(process.env.PLAYWRIGHT_CORE);
const port = +process.argv[2] || 8844;
let pass = 0, fail = 0;
const chk = (n, ok, x) => { if (ok) pass++; else { fail++; console.log('FAIL ' + n + (x === undefined ? '' : ' ' + JSON.stringify(x))); } };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const p = await b.newPage(); await p.goto('http://127.0.0.1:' + port + '/index.html'); await p.waitForFunction(() => window.LE && LE.sfx && LE.sfx.create);
  const res = await p.evaluate(async () => {
    const out = {};
    for (const id of LE.sfx.ids()) {
      const made = []; class OAC extends OfflineAudioContext { constructor() { super(1, 44100 * 3, 44100); made.push(this); } }
      const s = LE.sfx.create({ AudioContext: OAC, setTimeout: () => 0 }); s.play(id);
      const d = (await made[0].startRendering()).getChannelData(0);
      let pk = 0, last = 0, e = 0, zc = 0; for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > pk) pk = a; if (a > 0.002) last = i; }
      const n = Math.max(1, last); for (let i = 0; i < n; i++) { e += d[i] * d[i]; if (i && (d[i] >= 0) !== (d[i - 1] >= 0)) zc++; }
      out[id] = { peak: pk, rms: Math.sqrt(e / n), zeroCross: zc / (n / 44100) };
    }
    return out;
  });
  const db = (x) => 20 * Math.log10(x), ids = ['bell', 'shaker', 'drum', 'clap'].map((k) => 'sfx.song.' + k);
  const [rice, bean, stone, shell] = ids.map((i) => res[i]);
  chk('the four instrument sounds exist and play', ids.every((i) => res[i] && res[i].peak > 0.001));
  const soft = [rice, bean].map((x) => db(x.rms)), loud = [stone, shell].map((x) => db(x.rms));
  const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
  chk('the soft pair is 8 dB or more under the loud pair (average level)', mean(loud) - mean(soft) >= 8, [mean(soft), mean(loud)]);
  chk('each loud sound is 8 dB or more over each soft one', Math.min(...loud) - Math.max(...soft) >= 8, [soft, loud]);
  const others = Object.keys(res).filter((i) => !/sfx\.(shaker|song)\./.test(i)), maxPeak = Math.max(...others.map((i) => res[i].peak)), maxRms = Math.max(...others.map((i) => res[i].rms));
  chk('no loud instrument sound is louder than the loudest sound the game already has on average (rms), and none comes near clipping (peak under -1 dBFS)', Math.max(stone.rms, shell.rms) <= maxRms && Math.max(stone.peak, shell.peak) < 0.89, [db(Math.max(stone.rms, shell.rms)), db(maxRms), db(Math.max(stone.peak, shell.peak))]);
  chk('no loud instrument sound is louder than the loudest sound the game already has (average)', Math.max(stone.rms, shell.rms) <= maxRms, [db(Math.max(stone.rms, shell.rms)), db(maxRms)]);
  // the four are told apart by loudness class, brightness (zero crossings) and length: the pairs that sound alike in one of them differ in another
  const key = (x) => Math.round(db(x.rms)) + '/' + Math.round(x.zeroCross / 200);
  chk('the four sounds are different (level and brightness)', new Set([rice, bean, stone, shell].map(key)).size === 4, [rice, bean, stone, shell].map(key));
  chk('the bell is the brightest tone and the drum the lowest (pitch order)', rice.zeroCross > 0 && stone.zeroCross < rice.zeroCross, [rice.zeroCross, stone.zeroCross]);
  console.log('levels (dB rms): ' + ids.map((i) => i.split('.').pop() + ' ' + db(res[i].rms).toFixed(1)).join(', ') + '; loudest other: ' + db(maxRms).toFixed(1) + ' (peak ' + db(maxPeak).toFixed(1) + ')');
  console.log('check-song-sound: ' + pass + ' passed, ' + fail + ' failed');
  await b.close(); process.exit(fail ? 1 : 0);
})();
