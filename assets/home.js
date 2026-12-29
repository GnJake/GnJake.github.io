// The name is built from boba pearls. They fall in, dodge the pointer and burst when tapped.
const stage = document.querySelector('.stage'), canvas = stage.querySelector('canvas'), ctx = canvas.getContext('2d');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const images = [0, 1, 2, 3, 4].map(i => { const img = new Image(); img.src = `assets/pearls/pearl_${i}.png`; return img; });
const pointer = { x: -9999, y: -9999 };
let pearls = [], drifting = [], sprites = [], w, h, size, last = 0, visible = true, running = false;

function layout() {
  const box = stage.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
  w = box.width; h = box.height;
  canvas.width = w * dpr; canvas.height = h * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Draw the word off screen, then put a pearl wherever a grid point lands on a letter.
  const pad = document.createElement('canvas'); pad.width = w; pad.height = h;
  const p = pad.getContext('2d', { willReadFrequently: true });
  p.textAlign = 'center'; p.textBaseline = 'middle';
  p.font = '100px "Mochiy Pop One", sans-serif';
  const font = Math.min(100 * w * .9 / p.measureText('gnjake').width, h * .62);
  p.font = `${font}px "Mochiy Pop One", sans-serif`;
  p.fillText('gnjake', w / 2, h * .44);
  const ink = p.getImageData(0, 0, pad.width, pad.height).data;
  size = Math.max(5, font / 17);
  const left = w / 2 - p.measureText('gnjake').width / 2;
  const ends = [1, 2, 3, 4, 5].map(n => left + p.measureText('gnjake'.slice(0, n)).width); // one flavour per letter
  const spots = [];
  for (let row = 0, y = size / 2; y < h; y += size * .87, row++)
    for (let x = row % 2 ? size : size / 2; x < w; x += size)
      if (ink[((y | 0) * pad.width + (x | 0)) * 4 + 3] > 128) spots.push([x, y]);

  const old = pearls;
  pearls = spots.map(([x, y], i) => {
    const q = old[i] || { x: x + (Math.random() - .5) * w * .3, y: -Math.random() * h * 1.2 - 20, vx: 0, vy: 0};
    q.homeX = x; q.homeY = y; q.color = ends.filter(end => x > end).length % 5;
    if (still) { q.x = x; q.y = y; }
    return q;
  });
  drifting = Array.from({ length: Math.round(w / 70) }, () => ({ x: Math.random() * w, y: Math.random() * h, s: size * (1.5 + Math.random() * 3), v: 12 + Math.random() * 26, color: Math.floor(Math.random() * 5) }));
  sprites = images.map(img => { const c = document.createElement('canvas'); c.width = c.height = Math.ceil(size * dpr * 1.1); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c; });
}

function draw() {
  ctx.clearRect(0, 0, w, h);
  ctx.globalAlpha = .16;
  for (const d of drifting) ctx.drawImage(images[d.color], d.x - d.s / 2, d.y - d.s / 2, d.s, d.s);
  ctx.globalAlpha = 1;
  const s = size * 1.1;
  for (const q of pearls) ctx.drawImage(sprites[q.color], q.x - s / 2, q.y - s / 2, s, s);
}

function move(dt) {
  const reach = Math.max(60, size * 6), damp = Math.exp(-5 * dt);
  for (const q of pearls) {
    q.vx += (q.homeX - q.x) * 45 * dt; q.vy += (q.homeY - q.y) * 45 * dt;
    const dx = q.x - pointer.x, dy = q.y - pointer.y, d = Math.hypot(dx, dy) || 1;
    if (d < reach) { const push = (1 - d / reach) * 9000 * dt; q.vx += dx / d * push; q.vy += dy / d * push; }
    q.vx *= damp; q.vy *= damp;
    q.x += q.vx * dt; q.y += q.vy * dt;
  }
  for (const d of drifting) { d.y += d.v * dt; if (d.y > h + d.s) { d.y = -d.s; d.x = Math.random() * w; } }
}

function frame(now) {
  if (!visible) { running = false; return; }
  move(Math.min((now - last) / 1000, 1 / 30)); last = now;
  draw();
  requestAnimationFrame(frame);
}
function run() { if (running || still) return; running = true; last = performance.now(); requestAnimationFrame(frame); }

function place(e) { const b = canvas.getBoundingClientRect(); pointer.x = e.clientX - b.left; pointer.y = e.clientY - b.top; }
function leave() { pointer.x = pointer.y = -9999; }
stage.addEventListener('pointermove', place);
for (const type of ['pointerleave', 'pointercancel']) stage.addEventListener(type, leave);
stage.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') leave(); });
stage.addEventListener('pointerdown', e => {
  place(e);
  for (const q of pearls) {
    const dx = q.x - pointer.x, dy = q.y - pointer.y, d = Math.hypot(dx, dy) || 1, kick = 2600 * Math.exp(-d / (w * .16));
    q.vx += dx / d * kick; q.vy += dy / d * kick - kick * .3;
  }
});

Promise.all([document.fonts.load('100px "Mochiy Pop One"', 'gnjake').catch(() => {}), ...images.map(i => i.decode())]).then(() => {
  layout(); stage.classList.add('ready'); draw(); run();
  let width = w;
  addEventListener('resize', () => { if (stage.clientWidth === width && Math.abs(stage.clientHeight - h) < 120) return; width = stage.clientWidth; layout(); draw(); });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) run(); }).observe(stage);
}).catch(() => {}); // without pictures, the plain heading stays
