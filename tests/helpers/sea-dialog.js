// What the box of words and the round buttons over it do, measured in a page of chapter 6's sea levels:
//   ins: how far the words lie inside the box's edges {top, bottom, right} (the stitched seams are 15-20 px in; 26 px = 6 px or more inside them)
//   gap: the smallest clear distance between the replay/back buttons over the box and anything the child touches in the middle (cards, cells, shakers, play, tick, curtain button); negative = overlap
module.exports = function measure(p) {
  return p.evaluate(() => {
    const dg = document.querySelector('.scene-dialog'), tx = dg && dg.querySelector('.dlg-text');
    if (!dg || !tx) return null;
    const db = dg.getBoundingClientRect(), rg = document.createRange(); rg.selectNodeContents(tx);
    const rs = [...rg.getClientRects()].filter((x) => x.width > 0 && x.height > 0);
    const top = Math.min(...rs.map((x) => x.top)), bottom = Math.max(...rs.map((x) => x.bottom)), right = Math.max(...rs.map((x) => x.right));
    const ctl = [...dg.querySelectorAll('.dlg-ctl button')].filter((b) => getComputedStyle(b).visibility !== 'hidden' && b.offsetWidth > 0).map((b) => b.getBoundingClientRect());
    const touch = [...document.querySelectorAll('#songplay, #done, #curtain, #choices .item, #visual [data-slot], #visual .shk-shaker, #visual .sng-slot')].filter((e) => e.offsetWidth > 4 && e.offsetHeight > 4 && getComputedStyle(e).visibility !== 'hidden');
    let gap = 1e9, who = '';
    ctl.forEach((c) => touch.forEach((e) => { const q = e.getBoundingClientRect(), dx = Math.max(q.left - c.right, c.left - q.right), dy = Math.max(q.top - c.bottom, c.top - q.bottom), g = Math.max(dx, dy); if (g < gap) { gap = g; who = e.id || e.className.toString().slice(0, 18); } }));
    return { ins: { top: top - db.top, bottom: db.bottom - bottom, right: db.right - right }, gap, who };
  });
};
