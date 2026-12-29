// The big face at the top of the home page, lit block by block.
(() => {
  const hero = document.querySelector('.hero');
  const canvas = hero.querySelector('canvas');
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Last three rows of the face. Everything above them is hair.
  const hair = null, eye = 'eye';
  const skin = [[184, 159, 141], [187, 164, 151], [186, 165, 150]];
  const rows = [
    [hair, hair, hair, skin[1], hair, hair, hair, hair],
    [hair, skin[0], eye, skin[2], skin[1], eye, skin[0], hair],
    [skin[0], skin[0], skin[2], skin[2], skin[1], skin[2], skin[0], skin[0]],
  ];
  const letters = {
    g: ['....', '....', '.111', '1..1', '1..1', '1..1', '.111', '...1', '111.'],
    n: ['....', '....', '111.', '1..1', '1..1', '1..1', '1..1', '....', '....'],
    j: ['.1', '..', '.1', '.1', '.1', '.1', '.1', '.1', '1.'],
    a: ['....', '....', '111.', '...1', '.111', '1..1', '.111', '....', '....'],
    k: ['1...', '1...', '1..1', '1.1.', '11..', '1.1.', '1..1', '....', '....'],
    e: ['....', '....', '.11.', '1..1', '1111', '1...', '.111', '....', '....'],
  };

  let size, cols, lines, left, top, blocks, last, light, target, lastMove = -1e9, awake = 0;

  function setup() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = canvas.width = Math.round(hero.clientWidth * dpr);
    const h = canvas.height = Math.round(hero.clientHeight * dpr);
    // One face pixel is 8 blocks wide, and the name is drawn on the same grid.
    size = Math.max(2, Math.floor(Math.min(w / 6.4, h * 0.17) / 8));
    cols = Math.ceil(w / size) + 2;
    lines = Math.ceil(h / size);
    const faceX = Math.floor((cols - 64) / 2);
    left = Math.round(w / 2) - (faceX + 32) * size;
    top = h - lines * size;
    const faceY = lines - 24;

    const name = new Set(), shade = new Set();
    let total = -1;
    for (const c of 'gnjake') total += letters[c][0].length + 1;
    let x = faceX + 32 - Math.floor(total / 2);
    const header = Math.ceil(document.querySelector('.top').offsetHeight * dpr / size);
    const y = Math.max(header, Math.round((header + faceY - 9) / 2));
    for (const c of 'gnjake') {
      letters[c].forEach((r, j) => [...r].forEach((v, i) => {
        if (v !== '1') return;
        name.add((y + j) * cols + x + i);
        shade.add((y + j + 1) * cols + x + i + 1);
      }));
      x += letters[c][0].length + 1;
    }

    blocks = [];
    for (let j = 0; j < lines; j++) for (let i = 0; i < cols; i++) {
      const id = j * cols + i, fx = i - faceX, fy = j - faceY;
      const cell = fx >= 0 && fx < 64 && fy >= 0 ? rows[fy >> 3][fx >> 3] : hair;
      const glow = Math.max(0, 1 - Math.min(Math.hypot(fx - 19.5, fy - 11.5), Math.hypot(fx - 43.5, fy - 11.5)) / 13);
      blocks.push({
        i, j, glow, base: cell, grain: Math.random(),
        kind: name.has(id) ? 'name' : shade.has(id) ? 'shade' : cell === eye ? 'eye' : cell ? 'skin' : 'hair',
        lid: fy - 8,
      });
    }
    last = new Array(blocks.length);
    light = light || { x: cols * 0.3, y: lines * 0.55 };
    target = null;
  }

  function colour(b, reach, power, lid) {
    // Light falls off in steps, the way it does in a block game.
    const d = Math.hypot(b.i - light.x, (b.j - light.y) * 1.1) + (b.grain - 0.5) * 5;
    const l = Math.ceil(Math.max(0, 1 - d / reach) * 9) / 9 * power;
    let r, g, bl;
    const open = b.kind === 'eye' && b.lid >= lid;
    if (b.kind === 'name') {
      const v = 0.72 + l * 0.28;
      return `rgb(${230 * v | 0},${236 * v | 0},${229 * v | 0})`;
    }
    if (b.kind === 'shade') return '#000';
    if (open) {
      const v = 0.94 + b.grain * 0.12;
      return `rgb(${192 * v | 0},${26 * v | 0},${34 * v | 0})`;
    }
    if (b.kind === 'hair') {
      r = 5 + l * (12 + b.grain * 16); g = 5 + l * (12 + b.grain * 15); bl = 6 + l * (14 + b.grain * 18);
      r += b.glow * 26;
    } else {
      const s = b.base === eye ? skin[0] : b.base;
      const v = (0.08 + l * 0.6) * (0.93 + b.grain * 0.1);
      r = s[0] * v + b.glow * 34; g = s[1] * v * (0.86 + l * 0.14); bl = s[2] * v * (0.86 + l * 0.14);
    }
    return `rgb(${r | 0},${g | 0},${bl | 0})`;
  }

  function draw(reach, power, lid) {
    for (let n = 0; n < blocks.length; n++) {
      const b = blocks[n], c = colour(b, reach, power, lid);
      if (c === last[n]) continue;
      last[n] = ctx.fillStyle = c;
      ctx.fillRect(left + b.i * size, top + b.j * size, size, size);
    }
  }

  const paint = () => draw(46, 1, 0);

  setup();
  paint();
  hero.classList.add('drawn');
  new ResizeObserver(() => { setup(); paint(); }).observe(hero);
  if (still) return;

  addEventListener('pointermove', (e) => {
    const box = canvas.getBoundingClientRect();
    if (e.clientY > box.bottom) return;
    const scale = canvas.width / box.width;
    target = { x: ((e.clientX - box.left) * scale - left) / size, y: ((e.clientY - box.top) * scale - top) / size };
    lastMove = performance.now();
  }, { passive: true });

  let blinkAt = 3500, before = 0, visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(hero);

  requestAnimationFrame(function frame(now) {
    requestAnimationFrame(frame);
    if (!visible || now - before < 45) return;
    before = now;
    awake = awake || now;
    const t = now / 1000;
    const goal = target && now - lastMove < 4000 ? target
      : { x: cols / 2 + Math.sin(t * 0.32) * Math.min(26, cols * 0.4), y: lines - 17 + Math.cos(t * 0.47) * 9 };
    light.x += (goal.x - light.x) * 0.14;
    light.y += (goal.y - light.y) * 0.14;
    // Eyes shut from the top, one row of blocks at a time, then open again.
    let lid = 0;
    const since = now - awake - blinkAt;
    if (since > 0) {
      lid = Math.max(0, Math.round(8 - Math.abs(since - 130) / 130 * 8));
      if (since > 260) { lid = 0; blinkAt = now - awake + 2800 + Math.random() * 4500; }
    }
    draw(45 + Math.sin(t * 7) * 0.8 + Math.sin(t * 3.1) * 1.2, Math.min(1, 0.25 + (now - awake) / 1100), lid);
  });
})();
