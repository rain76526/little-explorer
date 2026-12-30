// The sign chips of the song cells: each draws its whole wave inside itself (nothing cut off), and at 320x568 a cell is at least 56 px.
// measure(page) -> { cell: smallest cell side, cut: [what sticks out of its chip by more than half a pixel] }
module.exports = (p) => p.evaluate(() => {
  const cut = [];
  document.querySelectorAll('.sng-want[data-want]').forEach((c, i) => {
    const r = c.getBoundingClientRect();
    [...c.children].forEach((k) => { const q = k.getBoundingClientRect(); if (q.width > 0 && (q.left < r.left - 0.5 || q.right > r.right + 0.5 || q.top < r.top - 0.5 || q.bottom > r.bottom + 0.5)) cut.push(i); });
    const w = c.querySelector('.shk-w'); if (w) { const q = w.getBoundingClientRect(); if (q.width < 10) cut.push('thin' + i); }
  });
  const cell = Math.min(...[...document.querySelectorAll('.sng-slot')].map((e) => { const r = e.getBoundingClientRect(); return Math.min(r.width, r.height); }));
  return { cell, cut };
});
