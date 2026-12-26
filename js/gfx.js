// 渲染基础：画布缩放、调色板、字符网格烘焙精灵、3x5 像素字体、像素直线
(function () {
  const G = (window.G = {});
  G.W = 320;
  G.H = 180;

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  G.canvas = canvas;
  G.ctx = ctx;
  G.scale = 1;

  function resize() {
    const s = Math.max(1, Math.floor(Math.min(window.innerWidth / G.W, (window.innerHeight - 52) / G.H)));
    canvas.style.width = G.W * s + 'px';
    canvas.style.height = G.H * s + 'px';
    G.scale = s;
  }
  window.addEventListener('resize', resize);
  resize();

  const PAL = {
    k: '#181425', w: '#ffffff', l: '#ead4aa', s: '#c0cbdc', S: '#8b9bb4',
    b: '#3b5dc9', B: '#29366f', r: '#b13e53', R: '#73172d', y: '#ffcd75',
    o: '#ef7d57', g: '#38b764', G: '#257179', n: '#a7f070', p: '#5d275d',
    P: '#3b1f47', m: '#b55088', e: '#94b0c2', E: '#566c86', d: '#333c57',
    t: '#c28569', T: '#8a5a3c'
  };
  G.PAL = PAL;

  // 把字符网格烘焙成离屏画布；'.' 为透明。white=true 时生成全白剪影（受击闪白用）
  function bake(rows, white) {
    const h = rows.length, w = rows[0].length;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const x = c.getContext('2d');
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const ch = rows[j][i];
        if (ch === '.') continue;
        x.fillStyle = white ? '#ffffff' : PAL[ch];
        x.fillRect(i, j, 1, 1);
      }
    }
    return c;
  }
  G.bake = bake;

  G.draw = function (img, x, y, flip) {
    x = Math.round(x);
    y = Math.round(y);
    if (flip) {
      ctx.save();
      ctx.translate(x + img.width, y);
      ctx.scale(-1, 1);
      ctx.drawImage(img, 0, 0);
      ctx.restore();
    } else {
      ctx.drawImage(img, x, y);
    }
  };

  G.px = function (x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  };

  // 3x5 字体：每个字形 5 行，每行 3 bit（高位在左）
  const FONT = {
    0: '75557', 1: '26227', 2: '71747', 3: '71717', 4: '55711', 5: '74717',
    6: '74757', 7: '71122', 8: '75757', 9: '75717',
    A: '25755', B: '65656', C: '34443', D: '65556', E: '77647', F: '77644',
    G: '34553', H: '55755', I: '72227', J: '11152', K: '55655', L: '44447',
    M: '57755', N: '65555', O: '25552', P: '65644', Q: '25573', R: '65655',
    S: '34216', T: '72222', U: '55557', V: '55552', W: '55775', X: '55255',
    Y: '55222', Z: '71247', ' ': '00000', '!': '22202', ':': '02020',
    '-': '00700', '.': '00002', '/': '11244', '+': '02720', '>': '42124'
  };

  // 9×9 像素中文字（只收录画布上会用到的「怪物碎片」）：'#' 为笔画，字符宽 10（9 + 1 格间距）
  const CJK9 = {
    '怪': [
      '.#.#####.',
      '##.....#.',
      '.#....#..',
      '.#...#...',
      '.#..#.#..',
      '.#.#...#.',
      '.#...#...',
      '.#...#...',
      '.#.#####.'
    ],
    '物': [
      '..#.#..#.',
      '.##..#...',
      '#########',
      '..#..#.#.',
      '..#..#.#.',
      '..#.#..#.',
      '..#.#..#.',
      '..#.#..#.',
      '#.#...##.'
    ],
    '碎': [
      '####.#...',
      '..#..###.',
      '.#...#.#.',
      '####.#.#.',
      '#..#.#.#.',
      '#..#.#.#.',
      '#..#.#.#.',
      '####.#.#.',
      '....#..#.'
    ],
    '片': [
      '..#...#..',
      '..#...#..',
      '..#...#..',
      '..#####..',
      '..#......',
      '..#......',
      '..#......',
      '..#......',
      '..#......'
    ]
  };
  function hasCJK9(str) { for (const ch of String(str)) if (CJK9[ch]) return true; return false; }

  function glyphs(str, x, y, sc, color) {
    ctx.fillStyle = color;
    let cx = x;
    const s = String(str).toUpperCase();
    const yo = hasCJK9(s) ? 2 * sc : 0;   // 同一行里有 9 行高的中文时，5 行高的英文数字下移 2 格对齐中线
    for (const ch of s) {
      if (CJK9[ch]) {
        const g = CJK9[ch];
        for (let j = 0; j < 9; j++) {
          for (let i = 0; i < 9; i++) {
            if (g[j][i] === '#') ctx.fillRect(cx + i * sc, y + j * sc, sc, sc);
          }
        }
        cx += 10 * sc;
        continue;
      }
      const g = FONT[ch];
      if (g) {
        for (let j = 0; j < 5; j++) {
          const bits = +g[j];
          for (let i = 0; i < 3; i++) {
            if (bits & (4 >> i)) ctx.fillRect(cx + i * sc, y + j * sc + yo, sc, sc);
          }
        }
      }
      cx += 4 * sc;
    }
  }

  G.textWidth = function (str, sc) {
    let w = 0;
    for (const ch of String(str)) w += CJK9[ch] ? 10 : 4;
    return (w - 1) * (sc || 1);
  };

  G.text = function (str, x, y, color, opts) {
    const sc = (opts && opts.scale) || 1;
    const shadow = opts && opts.shadow;
    x = Math.round(x);
    y = Math.round(y);
    if (shadow) glyphs(str, x + sc, y + sc, sc, shadow);
    glyphs(str, x, y, sc, color);
  };

  G.textCenter = function (str, y, color, opts) {
    const sc = (opts && opts.scale) || 1;
    G.text(str, (G.W - G.textWidth(str, sc)) / 2, y, color, opts);
  };
})();
