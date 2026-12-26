'use strict';

/* ==========================================================================
   Receipt picture (PNG), drawn on a canvas.
   Used by the order page ("Download receipt") and by the private receipt maker.
   Everything is drawn as plain text (fillText), so nothing a customer types can
   ever run as code. Shows first name only: no phone, email or address.

   Receipt.make(data) -> Promise<canvas>
     data = {
       orderNumber: '#1225-03' or '',
       name: 'Linh',
       placed: 'Dec 25, 2026',
       whenLabel: 'Pickup' | 'Delivery',  when: 'Saturday, December 26, 3–4 PM',
       items: [{ qty: 2, item: 'Crinkle Cookies (Matcha, 6-pack)', total: 30 }],
       subtotal: 30, deliveryFee: 0, total: 30,
       paid: false  or  { method: 'Zelle', date: 'Dec 26, 2026' },
     }
   ========================================================================== */
(function () {
  const C = {
    bg: '#F3E9DC', card: '#FFFBF5', ink: '#3E2A1E', soft: '#6E5544',
    brown: '#8B5A2B', line: '#D9C4A8', tan: '#EADBC6', ok: '#3D6B35', okBg: '#EAF1E5',
  };
  const BRAND = '"Gochi Hand", "Caveat", cursive';
  const BODY = 'Nunito, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  const W = 1080;
  const MARGIN = 48;            // beige border around the card
  const PAD = 64;               // inside the card
  const LEFT = MARGIN + PAD;
  const RIGHT = W - MARGIN - PAD;
  const CONTENT = RIGHT - LEFT;
  const money = (n) => `$${Number(n || 0).toFixed(2)}`;

  function fontsReady() {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    return Promise.all([
      document.fonts.load(`96px ${BRAND}`),
      document.fonts.load(`400 30px ${BODY}`),
      document.fonts.load(`600 30px ${BODY}`),
      document.fonts.load(`700 30px ${BODY}`),
      document.fonts.load(`800 30px ${BODY}`),
    ]).catch(() => {});
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function wrap(ctx, text, maxW) {
    const words = String(text || '').split(/\s+/).filter(Boolean);
    const lines = [];
    let line = '';
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (!line || ctx.measureText(test).width <= maxW) line = test;
      else { lines.push(line); line = word; }
    }
    if (line) lines.push(line);
    return lines.length ? lines : [''];
  }

  /** Lays out the receipt. With draw=false it only measures; returns the total height. */
  function layout(ctx, d, draw) {
    const text = (s, x, y, font, color, align = 'left') => {
      ctx.font = font;
      if (!draw) return;
      ctx.fillStyle = color;
      ctx.textAlign = align;
      ctx.fillText(s, x, y);
    };
    const dashed = (y) => {
      if (!draw) return;
      ctx.save();
      ctx.strokeStyle = C.line;
      ctx.lineWidth = 3;
      ctx.setLineDash([14, 12]);
      ctx.beginPath();
      ctx.moveTo(LEFT, y);
      ctx.lineTo(RIGHT, y);
      ctx.stroke();
      ctx.restore();
    };
    ctx.textBaseline = 'alphabetic';
    let y = MARGIN + PAD;

    // Header
    text('bakebyquinie', W / 2, y + 78, `96px ${BRAND}`, C.ink, 'center');
    y += 112;
    if ('letterSpacing' in ctx) ctx.letterSpacing = '6px';
    text(d.paid ? 'RECEIPT' : 'ORDER RECEIPT', W / 2, y + 26, `800 26px ${BODY}`, C.soft, 'center');
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    y += 52;

    if (d.orderNumber) {
      ctx.font = `800 40px ${BODY}`;
      const w = ctx.measureText(d.orderNumber).width + 64;
      if (draw) {
        ctx.fillStyle = C.tan;
        roundRect(ctx, (W - w) / 2, y, w, 66, 33);
        ctx.fill();
      }
      text(d.orderNumber, W / 2, y + 47, `800 40px ${BODY}`, C.ink, 'center');
      y += 66 + 26;
    }
    y += 10;
    dashed(y);
    y += 46;

    // Name / dates
    const rows = [['Name', d.name], ['Ordered', d.placed], [d.whenLabel || 'Pickup', d.when]].filter((r) => r[1]);
    for (const [label, value] of rows) {
      text(label, LEFT, y + 30, `700 30px ${BODY}`, C.soft);
      ctx.font = `700 32px ${BODY}`;
      const lines = wrap(ctx, value, CONTENT - 230);
      lines.forEach((ln, i) => text(ln, RIGHT, y + 30 + i * 44, `700 32px ${BODY}`, C.ink, 'right'));
      y += lines.length * 44 + 14;
    }
    y += 10;
    dashed(y);
    y += 46;

    // Items
    for (const it of d.items || []) {
      ctx.font = `600 32px ${BODY}`;
      const lines = wrap(ctx, `${it.qty} × ${it.item}`, CONTENT - 190);
      lines.forEach((ln, i) => text(ln, LEFT, y + 30 + i * 44, `600 32px ${BODY}`, C.ink));
      text(money(it.total), RIGHT, y + 30, `700 32px ${BODY}`, C.ink, 'right');
      y += lines.length * 44 + 16;
    }
    y += 6;
    dashed(y);
    y += 46;

    // Totals
    if (d.deliveryFee) {
      text('Subtotal', LEFT, y + 30, `600 30px ${BODY}`, C.soft);
      text(money(d.subtotal), RIGHT, y + 30, `700 30px ${BODY}`, C.ink, 'right');
      y += 48;
      text('Delivery', LEFT, y + 30, `600 30px ${BODY}`, C.soft);
      text(money(d.deliveryFee), RIGHT, y + 30, `700 30px ${BODY}`, C.ink, 'right');
      y += 52;
    }
    text('Total', LEFT, y + 40, `800 42px ${BODY}`, C.ink);
    text(money(d.total), RIGHT, y + 40, `800 42px ${BODY}`, C.ink, 'right');
    y += 76;

    // Payment status
    const boxH = 132;
    if (draw) {
      ctx.save();
      roundRect(ctx, LEFT, y, CONTENT, boxH, 22);
      if (d.paid) {
        ctx.fillStyle = C.okBg;
        ctx.fill();
      } else {
        ctx.strokeStyle = C.line;
        ctx.lineWidth = 3;
        ctx.setLineDash([12, 10]);
        ctx.stroke();
      }
      ctx.restore();
    }
    if (d.paid) {
      const detail = ['Paid', d.paid.method ? `by ${d.paid.method}` : '', d.paid.date ? `· ${d.paid.date}` : ''].filter(Boolean).join(' ');
      if (draw) {
        ctx.save();
        ctx.translate(LEFT + 120, y + boxH / 2);
        ctx.rotate(-0.12);
        ctx.strokeStyle = C.ok;
        ctx.lineWidth = 5;
        roundRect(ctx, -86, -38, 172, 76, 14);
        ctx.stroke();
        ctx.restore();
        ctx.save();
        ctx.translate(LEFT + 120, y + boxH / 2);
        ctx.rotate(-0.12);
        text('PAID', 0, 19, `800 52px ${BODY}`, C.ok, 'center');
        ctx.restore();
      }
      text(money(d.total), RIGHT - 32, y + 58, `800 38px ${BODY}`, C.ok, 'right');
      text(detail, RIGHT - 32, y + 100, `600 28px ${BODY}`, C.ok, 'right');
    } else {
      text('Pay when you get it', W / 2, y + 56, `800 34px ${BODY}`, C.ink, 'center');
      text('Cash, Zelle or Venmo', W / 2, y + 100, `600 28px ${BODY}`, C.soft, 'center');
    }
    y += boxH + 50;

    // Footer
    text('Thank you for supporting a student baker!', W / 2, y + 28, `600 28px ${BODY}`, C.soft, 'center');
    y += 62;
    text('@bakebyquinie', W / 2, y + 40, `48px ${BRAND}`, C.brown, 'center');
    y += 56 + PAD;
    return y + MARGIN;
  }

  async function make(d) {
    await fontsReady();
    const measure = document.createElement('canvas').getContext('2d');
    const h = Math.ceil(layout(measure, d, false));
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, W, h);
    ctx.fillStyle = C.card;
    roundRect(ctx, MARGIN, MARGIN, W - MARGIN * 2, h - MARGIN * 2, 28);
    ctx.fill();
    layout(ctx, d, true);
    return canvas;
  }

  const toBlob = (canvas) => new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));

  const fileName = (orderNumber) => {
    const id = String(orderNumber || '').replace(/[^0-9A-Za-z-]/g, '');
    return `bakebyquinie-receipt${id ? `-${id}` : ''}.png`;
  };

  /** Phones: open the share sheet (so "Save Image" puts it in Photos). Computers: download the file. */
  async function save(blob, name) {
    const touch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    if (touch && typeof File === 'function' && navigator.canShare) {
      const file = new File([blob], name, { type: 'image/png' });
      if (navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file] });
          return 'shared';
        } catch (e) {
          if (e && e.name === 'AbortError') return 'cancelled';
          /* share failed: fall through to a normal download */
        }
      }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    return 'downloaded';
  }

  window.Receipt = { make, toBlob, fileName, save };
})();
