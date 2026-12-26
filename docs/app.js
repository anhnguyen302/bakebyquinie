'use strict';

/* ==========================================================================
   SETTINGS: change prices, limits, links and the delivery area here.
   ========================================================================== */
const SETTINGS = {
  bakeryName: 'bakebyquinie',

  // Google Apps Script web app URL (build step 2).
  // While this is empty, the site runs in PREVIEW MODE and orders go nowhere.
  orderEndpoint: 'https://script.google.com/macros/s/AKfycbyPWbrQx0xKXmYVrgFisoRvWegJv6AG8rAHHBtL5uba4PQ2Pi6mwct1TXhaPshTZRM/exec',

  links: {
    instagram: 'https://www.instagram.com/bakebyquinie/',
    facebook: '',  // e.g. 'https://facebook.com/yourbakery'
    email: '',     // e.g. 'hello@yourbakery.com'
  },

  orderCutoffHour: 20, // 8 PM Chicago time. Orders after this start the day after next.
  bookingDays: 14,     // how many days ahead customers can book
  timeSlots: ['3–4 PM', '4–5 PM', '5–6 PM', '6–7 PM', '7–8 PM'],

  deliveryFee: 4,
  freeDeliveryMin: 40, // free delivery when the subtotal is this much or more

  // Most you'll bake per day. Once the Google Sheet is connected, the Sheet's numbers win.
  // All cookie kinds share the cookie limit.
  dailyLimits: { full: 6, mini: 12, cookies: 48, brownies: 32 },

  // Delivery area: 60607 and nearby, about 2–3 miles max.
  deliveryZips: {
    '60607': 'West Loop, Greektown and UIC',
    '60661': 'the West Loop',
    '60606': 'West Loop Gate and the Loop',
    '60601': 'the Loop',
    '60602': 'the Loop',
    '60603': 'the Loop',
    '60604': 'the Loop',
    '60605': 'the South Loop',
    '60654': 'River North',
  },
  // Only part of these ZIPs is close enough, so the address gets checked when confirming.
  partialZips: {
    '60608': 'the east edge of Pilsen',
    '60616': 'Chinatown and the South Loop',
    '60611': 'Streeterville',
  },
};

/* ==========================================================================
   MENU: prices, ingredients and allergens.
   To add a new cookie type later, add another entry to this list.
   ========================================================================== */
const PRODUCTS = [
  {
    id: 'cookie',
    name: 'Chocolate Chip Cookies',
    blurb: 'Big, with crisp edges, soft middles and a chocolate chip overload.',
    photo: 'images/cookies.jpg',
    art: 'cookie',
    optionLabel: 'How many',
    variants: [
      { id: 'single', label: 'Single', note: '1 cookie', price: 3, cap: 'cookies', units: 1 },
      { id: 'six', label: '6-pack', price: 16, cap: 'cookies', units: 6 },
      { id: 'dozen', label: 'Dozen', price: 30, cap: 'cookies', units: 12 },
    ],
    addons: [],
    ingredients: ['all-purpose flour', 'butter', 'brown sugar', 'sugar', 'eggs', 'semi-sweet chocolate chips', 'vanilla extract', 'baking soda', 'salt'],
    contains: ['Wheat', 'Milk', 'Eggs'],
  },
  {
    id: 'crinkle',
    name: 'Crinkle Cookies',
    blurb: 'Fudgy cookies rolled in powdered sugar until they crackle. Chocolate, red velvet or matcha. Wear dark clothes at your own risk.',
    photo: 'images/crinkle-cookies.jpg',
    art: 'crinkle',
    optionLabel: 'How many',
    variants: [
      { id: 'single', label: 'Single', note: '1 cookie', price: 3, cap: 'cookies', units: 1 },
      { id: 'six', label: '6-pack', price: 15, cap: 'cookies', units: 6 },
      { id: 'dozen', label: 'Dozen', price: 28, cap: 'cookies', units: 12 },
    ],
    addons: [],
    // Flavors: one per pack. Each can have its own photo (shown when the flavor is picked).
    flavors: [
      { id: 'chocolate', label: 'Chocolate' },
      { id: 'redvelvet', label: 'Red velvet', photo: 'images/crinkle-redvelvet.jpg', ingredients: ['all-purpose flour', 'sugar', 'unsweetened cocoa powder', 'eggs', 'vegetable oil', 'red food coloring', 'baking powder', 'vanilla extract', 'salt', 'powdered sugar'] },
      { id: 'matcha', label: 'Matcha', photo: 'images/crinkle-matcha.jpg', ingredients: ['all-purpose flour', 'sugar', 'matcha powder', 'eggs', 'vegetable oil', 'baking powder', 'vanilla extract', 'salt', 'powdered sugar'] },
    ],
    ingredients: ['all-purpose flour', 'sugar', 'unsweetened cocoa powder', 'eggs', 'vegetable oil', 'baking powder', 'vanilla extract', 'salt', 'powdered sugar'],
    contains: ['Wheat', 'Eggs'],
  },
  {
    id: 'brownie',
    name: 'Brownies',
    blurb: 'Fudgy, chewy middles with that shiny crackly top. Corner pieces on request (no promises).',
    photo: 'images/brownies.jpg',
    art: 'brownie',
    optionLabel: 'How many',
    variants: [
      { id: 'single', label: 'Single', note: '1 brownie', price: 2.5, cap: 'brownies', units: 1 },
      { id: 'six', label: '6-pack', price: 13, cap: 'brownies', units: 6 },
      { id: 'pan', label: 'Whole pan', note: '16 squares', price: 30, cap: 'brownies', units: 16 },
    ],
    addons: [],
    ingredients: ['butter', 'sugar', 'eggs', 'semi-sweet chocolate', 'unsweetened cocoa powder', 'all-purpose flour', 'vanilla extract', 'salt'],
    contains: ['Wheat', 'Milk', 'Eggs'],
  },
  {
    id: 'banana',
    name: 'Banana Bread',
    blurb: 'Soft, moist and a little cinnamon-y. The best thing that can happen to a browned banana.',
    photo: 'images/banana-bread.jpg',
    art: 'loaf',
    optionLabel: 'Size',
    variants: [
      { id: 'full', label: 'Full loaf', note: 'about 10 slices', price: 12, cap: 'full', units: 1 },
      { id: 'mini', label: 'Mini loaf', note: 'half loaf, about 5 slices', price: 6, addonPrice: 1, cap: 'mini', units: 1, photo: 'images/banana-bread-mini.jpg' },
    ],
    addons: [
      { id: 'almonds', label: 'Almonds', price: 2, ingredient: 'almonds', nut: 'almonds' },
      { id: 'walnuts', label: 'Walnuts', price: 2, ingredient: 'walnuts', nut: 'walnuts' },
      { id: 'raisins', label: 'Raisins', price: 2, ingredient: 'raisins' },
      { id: 'chips', label: 'Chocolate chips', price: 2, ingredient: 'semi-sweet chocolate chips' },
    ],
    ingredients: ['ripe bananas', 'all-purpose flour', 'sugar', 'brown sugar', 'butter', 'eggs', 'baking soda', 'salt', 'vanilla extract', 'cinnamon'],
    contains: ['Wheat', 'Milk', 'Eggs'],
    kitchenNote: 'Made in a kitchen that also uses almonds and walnuts.',
  },
];

const CAP_NAMES = { full: 'full loaves', mini: 'mini loaves', cookies: 'cookies', brownies: 'brownies' };
const MAX_QTY = 12;

/* ==========================================================================
   State
   ========================================================================== */
const state = {
  cart: [],          // { key, productId, flavorId, variantId, addonIds: [], qty }
  limits: { ...SETTINGS.dailyLimits },
  booked: {},        // { '2026-11-29': { full: 2, mini: 0, cookies: 12 } }
  dates: [],         // ISO dates customers can pick
};

/* ==========================================================================
   Helpers
   ========================================================================== */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const money = (n) => `$${n.toFixed(2)}`;
const price = (n) => (Number.isInteger(n) ? `$${n}` : money(n));
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cap1 = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const hourLabel = (h) => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;

const fmtWeek = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'UTC' });
const fmtMonth = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' });
const fmtShort = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
const fmtLong = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });
const isoToDate = (iso) => new Date(`${iso}T00:00:00Z`);

/** Current date and hour in Chicago, whatever time zone the customer is in. */
function chicagoNow() {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23',
    }).formatToParts(new Date()).map((p) => [p.type, p.value]),
  );
  return { y: +parts.year, m: +parts.month, d: +parts.day, hour: +parts.hour % 24 };
}

/** The days customers can choose, starting with the earliest allowed. */
function bookableDates() {
  const now = chicagoNow();
  const first = now.hour < SETTINGS.orderCutoffHour ? 1 : 2;
  const out = [];
  for (let i = 0; i < SETTINGS.bookingDays; i++) {
    out.push(new Date(Date.UTC(now.y, now.m - 1, now.d + first + i)).toISOString().slice(0, 10));
  }
  return { dates: out, afterCutoff: first === 2 };
}

function findProduct(id) { return PRODUCTS.find((p) => p.id === id); }

/** Add-ins can cost less on a smaller size (e.g. +$1 on a mini loaf instead of +$2). */
const addonPrice = (v, a) => (v.addonPrice ?? a.price);

const findFlavor = (p, id) => (p.flavors || []).find((f) => f.id === id);

function lineInfo(line) {
  const p = findProduct(line.productId);
  const f = findFlavor(p, line.flavorId);
  const v = p.variants.find((x) => x.id === line.variantId);
  const addons = p.addons.filter((a) => line.addonIds.includes(a.id));
  const unit = v.price + addons.reduce((sum, a) => sum + addonPrice(v, a), 0);
  const size = [v.label, ...addons.map((a) => a.label.toLowerCase())].join(' + ');
  const detail = f ? `${f.label}, ${size}` : size;
  return { p, v, addons, unit, detail, label: `${p.name} (${detail})`, total: unit * line.qty };
}

function totals() {
  const subtotal = state.cart.reduce((sum, l) => sum + lineInfo(l).total, 0);
  const delivery = selected('fulfillment') === 'delivery';
  const fee = delivery && subtotal > 0 && subtotal < SETTINGS.freeDeliveryMin ? SETTINGS.deliveryFee : 0;
  return { subtotal, fee, total: subtotal + fee, delivery };
}

/** How many full loaves, mini loaves and cookies the cart needs. */
function cartNeeds() {
  const need = Object.fromEntries(Object.keys(state.limits).map((k) => [k, 0]));
  for (const line of state.cart) {
    const { v } = lineInfo(line);
    need[v.cap] = (need[v.cap] || 0) + v.units * line.qty;
  }
  return need;
}

function remainingFor(iso) {
  const booked = state.booked[iso] || {};
  const left = {};
  for (const k of Object.keys(state.limits)) left[k] = Math.max(0, state.limits[k] - (booked[k] || 0));
  return left;
}

function shortfalls(iso) {
  const need = cartNeeds();
  const left = remainingFor(iso);
  return Object.keys(need).filter((k) => need[k] > left[k]).map((k) => ({ k, need: need[k], left: left[k] }));
}

const isSoldOut = (iso) => Object.values(remainingFor(iso)).every((n) => n === 0);
const tooBigForAnyDay = () => Object.entries(cartNeeds()).some(([k, n]) => n > state.limits[k]);

function selected(name) {
  const el = $(`#orderForm [name="${name}"]:checked`);
  return el ? el.value : '';
}

let toastTimer;
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('is-on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-on'), 2400);
}

/* ==========================================================================
   Photos: use your photo if the file exists, otherwise keep the drawing.
   ========================================================================== */
function loadPhoto(box, src) {
  if (!box || !src) return;
  box.dataset.want = src;
  const img = new Image();
  img.className = 'photo-img';
  img.alt = box.dataset.alt || '';
  img.decoding = 'async';
  img.onload = () => {
    if (box.dataset.want !== src) return;
    $('.photo-img', box)?.remove();
    box.prepend(img);
    box.classList.add('has-photo');
  };
  img.onerror = () => {
    const fallback = box.dataset.fallback;
    if (box.dataset.want === src && fallback && fallback !== src) loadPhoto(box, fallback);
  };
  img.src = src;
}

/* ==========================================================================
   Top polaroid: shows each product photo in turn, switching every 5 seconds.
   ========================================================================== */
const HERO_SLIDE_MS = 5000;

function setupHeroSlides() {
  const box = $('#heroSlides');
  if (!box) return;
  for (const p of PRODUCTS) {
    const img = new Image();
    img.className = 'photo-img slide';
    img.alt = '';
    img.decoding = 'async';
    img.onload = () => {
      box.classList.add('has-photo');
      if (!$('.slide.is-on', box)) img.classList.add('is-on');
    };
    img.onerror = () => img.remove(); // no photo for this product yet: skip it
    img.src = p.photo;
    box.append(img);
  }
  // People who turn on "reduce motion" on their phone get one still photo.
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  setInterval(() => {
    const ready = $$('.slide', box).filter((i) => i.complete && i.naturalWidth > 0);
    if (ready.length < 2) return;
    const now = ready.findIndex((i) => i.classList.contains('is-on'));
    ready.forEach((i) => i.classList.remove('is-on'));
    ready[(now + 1) % ready.length].classList.add('is-on');
  }, HERO_SLIDE_MS);
}

/* ==========================================================================
   Menu: swipeable cards. "Add to order" and "Ingredients" open the panel.
   To add a new cookie type, add an entry to PRODUCTS (it gets its own card).
   ========================================================================== */
function variantNote(v) {
  if (v.note) return v.note;
  return v.units > 1 ? `${money(v.price / v.units)} each` : '';
}

function renderMenu() {
  const track = $('#menuGrid');
  track.innerHTML = PRODUCTS.map((p) => {
    const from = Math.min(...p.variants.map((v) => v.price));
    return `
    <article class="product" data-product="${p.id}">
      <div class="photo" data-photo="${p.photo}" data-alt="${esc(p.name)}">
        <svg class="photo-art" aria-hidden="true"><use href="#art-${p.art}"/></svg>
        <span class="photo-tag">real photo coming soon</span>
      </div>
      <div class="product-body">
        <h3>${esc(p.name)}</h3>
        <p class="product-blurb">${esc(p.blurb)}</p>
        <p class="product-price">${p.variants.length > 1 ? 'from ' : ''}${price(from)}</p>
        <div class="product-actions">
          <button type="button" class="btn" data-open="add">Add to order</button>
          <button type="button" class="btn btn--ghost" data-open="ingredients">Ingredients</button>
        </div>
      </div>
    </article>`;
  }).join('');

  $$('.product .photo', track).forEach((box) => loadPhoto(box, box.dataset.photo));
  track.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-open]');
    if (btn) openSheet(findProduct(btn.closest('.product').dataset.product), btn.dataset.open === 'ingredients');
  });
}

/** Arrow buttons on wide screens, only when the cards don't all fit. */
function setupCarousel() {
  const track = $('#menuGrid');
  const prev = $('[data-carousel="prev"]');
  const next = $('[data-carousel="next"]');
  const step = () => ($('.product', track)?.offsetWidth || 300) + 24;
  const update = () => {
    const overflow = track.scrollWidth > track.clientWidth + 2;
    prev.hidden = !overflow;
    next.hidden = !overflow;
    prev.disabled = track.scrollLeft <= 2;
    next.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 2;
  };
  prev.addEventListener('click', () => track.scrollBy({ left: -step(), behavior: 'smooth' }));
  next.addEventListener('click', () => track.scrollBy({ left: step(), behavior: 'smooth' }));
  track.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  update();
}

const clampQty = (n) => Math.min(MAX_QTY, Math.max(1, Math.round(n) || 1));

/* ==========================================================================
   Pop-up panel: size, add-ins, quantity, ingredients
   ========================================================================== */
let sheetProduct = null;

function openSheet(p, showIngredients = false) {
  sheetProduct = p;
  const sheet = $('#productSheet');
  $('#sheetTitle').textContent = p.name;
  $('#sheetArt').setAttribute('href', `#art-${p.art}`);
  const thumb = $('.sheet-thumb', sheet);
  thumb.classList.remove('has-photo');
  $('.photo-img', thumb)?.remove();
  loadPhoto(thumb, p.photo);

  $('#sheetBody').innerHTML = `
    ${p.flavors ? `
    <fieldset class="opt">
      <legend>Flavor</legend>
      <div class="segmented">
        ${p.flavors.map((f, i) => `
          <label>
            <input type="radio" name="sheet-flavor" value="${f.id}"${i === 0 ? ' checked' : ''}>
            <span><b>${esc(f.label)}</b></span>
          </label>`).join('')}
      </div>
      <p class="opt-hint">One flavor per pack. Want a mix? Add another pack, or ask in the notes.</p>
    </fieldset>` : ''}
    <fieldset class="opt">
      <legend>${esc(p.optionLabel)}</legend>
      <div class="segmented">
        ${p.variants.map((v, i) => `
          <label>
            <input type="radio" name="sheet-variant" value="${v.id}"${i === 0 ? ' checked' : ''}>
            <span><b>${esc(v.label)}</b><small>${price(v.price)}${variantNote(v) ? ` · ${esc(variantNote(v))}` : ''}</small></span>
          </label>`).join('')}
      </div>
    </fieldset>
    ${p.addons.length ? `
    <fieldset class="opt">
      <legend>Add-ins <span class="legend-note" data-addon-note>+${price(p.addons[0].price)} each</span></legend>
      <div class="checks">
        ${p.addons.map((a) => `
          <label class="check"><input type="checkbox" name="sheet-addon" value="${a.id}"><span>${esc(a.label)}</span></label>`).join('')}
      </div>
    </fieldset>` : ''}
    <div>
      <p class="contains"><span class="contains-label">Contains</span><span data-contains></span></p>
      ${p.kitchenNote ? `<p class="kitchen-note">${esc(p.kitchenNote)}</p>` : ''}
    </div>
    <details class="ingredients"${showIngredients ? ' open' : ''}>
      <summary>Ingredients</summary>
      <p data-ingredients></p>
    </details>`;

  $('[data-qty]', sheet).value = 1;
  updateSheet();
  document.documentElement.classList.add('sheet-open');
  if (typeof sheet.showModal === 'function') sheet.showModal();
  else sheet.setAttribute('open', '');
  if (showIngredients) $('.ingredients', sheet).scrollIntoView({ block: 'nearest' });
}

function closeSheet() {
  const sheet = $('#productSheet');
  if (sheet.open) {
    if (typeof sheet.close === 'function') sheet.close();
    else sheet.removeAttribute('open');
  }
  document.documentElement.classList.remove('sheet-open');
}

function readSheet() {
  const sheet = $('#productSheet');
  return {
    flavorId: $('[name="sheet-flavor"]:checked', sheet)?.value || '',
    variantId: $('[name="sheet-variant"]:checked', sheet).value,
    addonIds: $$('[name="sheet-addon"]:checked', sheet).map((i) => i.value),
    qty: clampQty(+$('[data-qty]', sheet).value),
  };
}

function updateSheet() {
  const p = sheetProduct;
  if (!p) return;
  const sheet = $('#productSheet');
  const { flavorId, variantId, addonIds, qty } = readSheet();
  const f = findFlavor(p, flavorId);
  const v = p.variants.find((x) => x.id === variantId);
  const addons = p.addons.filter((a) => addonIds.includes(a.id));
  const unit = v.price + addons.reduce((sum, a) => sum + addonPrice(v, a), 0);
  $('[data-add-price]', sheet).textContent = money(unit * qty);
  const thumb = $('.sheet-thumb', sheet);
  const photo = f?.photo || p.photo;
  if (thumb.dataset.want !== photo) { thumb.dataset.fallback = p.photo; loadPhoto(thumb, photo); }
  const note = $('[data-addon-note]', sheet);
  if (note) note.textContent = `+${price(addonPrice(v, p.addons[0]))} each`;

  const contains = [...(f?.contains || p.contains), ...addons.map((a) => a.contains).filter(Boolean)];
  const nuts = addons.map((a) => a.nut).filter(Boolean);
  if (nuts.length) contains.push(`Tree nuts (${nuts.join(', ')})`);
  $('[data-contains]', sheet).textContent = [...new Set(contains)].join(', ');
  const base = f?.ingredients || p.ingredients;
  const ingredients = [...base, ...addons.map((a) => a.ingredient).filter((i) => !base.includes(i))];
  $('[data-ingredients]', sheet).textContent = `${cap1(ingredients.join(', '))}.`;
}

function addFromSheet() {
  const p = sheetProduct;
  const { flavorId, variantId, addonIds, qty } = readSheet();
  const f = findFlavor(p, flavorId);
  const key = [p.id, ...(f ? [f.id] : []), variantId, ...[...addonIds].sort()].join('|');
  const existing = state.cart.find((l) => l.key === key);
  if (existing) existing.qty = Math.min(99, existing.qty + qty);
  else state.cart.push({ key, productId: p.id, flavorId: f ? f.id : '', variantId, addonIds, qty });
  closeSheet();
  toast(`✓ Added ${qty} × ${f ? `${f.label} ` : ''}${p.name}`);
  refresh();
}

function setupSheet() {
  const sheet = $('#productSheet');
  sheet.addEventListener('change', updateSheet);
  sheet.addEventListener('input', (e) => { if (e.target.matches('[data-qty]')) updateSheet(); });
  sheet.addEventListener('click', (e) => {
    // a click on the dark background outside the panel closes it
    if (e.target === sheet || e.target.closest('[data-close]')) { closeSheet(); return; }
    const step = e.target.closest('[data-step]');
    if (step) {
      const q = $('[data-qty]', sheet);
      q.value = clampQty(+q.value + +step.dataset.step);
      updateSheet();
    }
    if (e.target.closest('[data-add]')) addFromSheet();
  });
  sheet.addEventListener('close', () => document.documentElement.classList.remove('sheet-open'));
  $('[data-qty]', sheet).addEventListener('blur', (e) => { e.target.value = clampQty(+e.target.value); updateSheet(); });
}

/* ==========================================================================
   Order summary
   ========================================================================== */
function renderSummary() {
  const list = $('#summaryItems');
  list.innerHTML = state.cart.map((line) => {
    const info = lineInfo(line);
    return `
      <li class="summary-item">
        <div class="si-main">
          <span class="si-name">${esc(info.p.name)}</span>
          <span class="si-meta">${esc(info.detail)} · ${money(info.unit)} each</span>
        </div>
        <span class="si-price">${money(info.total)}</span>
        <div class="stepper stepper--sm">
          <button type="button" data-line-step="-1" data-key="${esc(line.key)}" aria-label="One less ${esc(info.label)}">−</button>
          <output>${line.qty}</output>
          <button type="button" data-line-step="1" data-key="${esc(line.key)}" aria-label="One more ${esc(info.label)}">+</button>
        </div>
        <button type="button" class="si-remove" data-remove="${esc(line.key)}" aria-label="Remove ${esc(info.label)}">Remove</button>
      </li>`;
  }).join('');
  $('#summaryEmpty').hidden = state.cart.length > 0;

  const t = totals();
  $$('[data-subtotal]').forEach((el) => { el.textContent = money(t.subtotal); });
  $$('[data-total]').forEach((el) => { el.textContent = money(t.total); });

  const fulfillment = selected('fulfillment');
  $('#deliveryRow').hidden = !fulfillment;
  $('[data-fee-label]').textContent = t.delivery ? 'Delivery' : 'Pickup';
  $('[data-fee]').textContent = t.fee ? money(t.fee) : 'Free';

  const hint = $('#freeHint');
  const short = SETTINGS.freeDeliveryMin - t.subtotal;
  hint.hidden = !(t.delivery && t.subtotal > 0 && short > 0);
  if (!hint.hidden) hint.textContent = `Add ${money(short)} more for free delivery.`;

  const count = state.cart.reduce((s, l) => s + l.qty, 0);
  $$('[data-cart-count]').forEach((el) => { el.textContent = count; el.hidden = count === 0; });
  $$('[data-cart-items]').forEach((el) => { el.textContent = `${count} item${count === 1 ? '' : 's'}`; });
}

function onSummaryClick(e) {
  const step = e.target.closest('[data-line-step]');
  const remove = e.target.closest('[data-remove]');
  if (!step && !remove) return;
  const key = step ? step.dataset.key : remove.dataset.remove;
  const line = state.cart.find((l) => l.key === key);
  if (!line) return;
  if (remove) line.qty = 0;
  else line.qty = Math.min(99, line.qty + +step.dataset.lineStep);
  state.cart = state.cart.filter((l) => l.qty > 0);
  refresh();
}

/* ==========================================================================
   Day and time
   ========================================================================== */
function renderDates() {
  const { dates, afterCutoff } = bookableDates();
  const previous = selected('date');
  state.dates = dates;

  $('#dateOptions').innerHTML = dates.map((iso, i) => {
    const d = isoToDate(iso);
    const tag = i === 0 && !afterCutoff ? 'Tomorrow' : '';
    return `
      <label class="date-opt" data-date="${iso}">
        <input type="radio" name="date" value="${iso}"${iso === previous ? ' checked' : ''} aria-label="${fmtLong.format(d)}">
        <span>
          <span class="d-week">${fmtWeek.format(d)}</span>
          <span class="d-day">${d.getUTCDate()}</span>
          <span class="d-month">${fmtMonth.format(d)}</span>
          <span class="d-tag" data-tag>${tag}</span>
        </span>
      </label>`;
  }).join('');

  const cutoff = hourLabel(SETTINGS.orderCutoffHour);
  const first = fmtShort.format(isoToDate(dates[0]));
  $('#leadHint').textContent = afterCutoff
    ? `It's after ${cutoff}, so the earliest day is ${first}.`
    : `Order by ${cutoff} tonight for tomorrow, ${first}.`;
}

function renderSlots() {
  $('#slotOptions').innerHTML = SETTINGS.timeSlots.map((slot) => `
    <label class="slot-opt"><input type="radio" name="slot" value="${esc(slot)}"><span>${esc(slot)}</span></label>`).join('');
}

/** Mark sold-out days and days that can't fit the current order. */
function updateDates() {
  const { afterCutoff } = bookableDates();
  for (const label of $$('.date-opt')) {
    const iso = label.dataset.date;
    const input = $('input', label);
    const soldOut = isSoldOut(iso);
    const tight = !soldOut && shortfalls(iso).length > 0;
    input.disabled = soldOut;
    if (soldOut && input.checked) input.checked = false;
    label.classList.toggle('is-tight', tight);
    const isFirst = iso === state.dates[0] && !afterCutoff;
    $('[data-tag]', label).textContent = soldOut ? 'Sold out' : tight ? 'Limited' : isFirst ? 'Tomorrow' : '';
  }
  updateCapacityMsg();
}

function capacityProblem() {
  if (!state.cart.length) return '';
  if (tooBigForAnyDay()) {
    return "That's more than I can bake in one day! For a big order, message me on Instagram or Facebook and we'll figure it out.";
  }
  const iso = selected('date');
  if (!iso) return '';
  const short = shortfalls(iso);
  if (!short.length) return '';
  const day = fmtShort.format(isoToDate(iso));
  const parts = short.map(({ k, left }) => (left === 0 ? `${CAP_NAMES[k]} are sold out` : `only ${left} ${CAP_NAMES[k]} are left`));
  return `For ${day}, ${parts.join(' and ')}. Lower the amount or pick another day.`;
}

function updateCapacityMsg() { $('#capacityMsg').textContent = capacityProblem(); }

/* ==========================================================================
   Delivery ZIP check
   ========================================================================== */
function zipStatus(zip) {
  if (!/^\d{5}$/.test(zip)) return { ok: false, kind: '', msg: '' };
  if (SETTINGS.deliveryZips[zip]) return { ok: true, kind: 'ok', msg: `I deliver to ${SETTINGS.deliveryZips[zip]}.` };
  if (SETTINGS.partialZips[zip]) {
    return { ok: true, partial: true, kind: 'warn', msg: `I deliver to part of ${zip} (${SETTINGS.partialZips[zip]}). I'll check your address when I confirm.` };
  }
  return { ok: false, kind: 'bad', msg: `Sorry, I don't deliver to ${zip}. Pickup in 60607 is free.` };
}

function updateZipMsg() {
  const s = zipStatus($('[name="zip"]').value.trim());
  const el = $('#zipMsg');
  el.textContent = s.msg;
  el.className = `zip-msg${s.kind ? ` is-${s.kind}` : ''}`;
}

/* ==========================================================================
   Form behavior
   ========================================================================== */
function onFormChange(e) {
  const name = e.target.name;
  if (name === 'fulfillment') {
    $('#deliveryFields').hidden = selected('fulfillment') !== 'delivery';
    refresh();
  }
  if (name === 'zip') updateZipMsg();
  if (name === 'date') updateCapacityMsg();
  if (name === 'contactVia') {
    const via = e.target.value;
    $('#handleField').hidden = via === 'text';
    $('#handleLabel').textContent = via === 'instagram' ? 'Your Instagram username' : 'Your name on Facebook';
  }
  if (e.target.getAttribute('aria-invalid') === 'true') clearError(name);
}

function clearError(name) {
  const box = $(`[data-error="${name}"]`);
  if (box) box.textContent = '';
  $$(`#orderForm [name="${name}"]`).forEach((el) => el.removeAttribute('aria-invalid'));
}

function clearErrors() {
  $$('[data-error]').forEach((el) => { el.textContent = ''; });
  $$('#orderForm [aria-invalid]').forEach((el) => el.removeAttribute('aria-invalid'));
}

function validate(data) {
  const errors = [];
  const add = (field, msg) => errors.push({ field, msg });

  if (!state.cart.length) add('form', 'Your order is empty. Add something from the menu first.');
  if (!data.fulfillment) add('fulfillment', 'Choose pickup or delivery.');
  if (data.fulfillment === 'delivery') {
    if (!data.address) add('address', 'Enter the street address for delivery.');
    const z = zipStatus(data.zip);
    if (!/^\d{5}$/.test(data.zip)) add('zip', 'Enter a 5-digit ZIP code.');
    else if (!z.ok) add('zip', z.msg);
  }
  if (!data.date) add('date', 'Pick a day.');
  else if (!state.dates.includes(data.date)) add('date', 'That day is no longer available. Please pick another day.');
  if (!data.slot) add('slot', 'Pick a time.');
  if (capacityProblem()) add('date', null); // the note under the times explains it
  if (!data.name) add('name', 'Enter your name.');
  const digits = data.phone.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
  if (digits.length !== 10) add('phone', 'Enter a 10-digit phone number so I can confirm your order.');
  if (data.contactVia !== 'text' && !data.contactHandle) {
    add('contactHandle', data.contactVia === 'instagram' ? 'Enter your Instagram username.' : 'Enter your name on Facebook.');
  }
  return errors;
}

function showErrors(errors) {
  for (const { field, msg } of errors) {
    const box = $(`[data-error="${field}"]`);
    if (box && msg && !box.textContent) box.textContent = msg;
    $$(`#orderForm [name="${field}"]`).forEach((el) => el.setAttribute('aria-invalid', 'true'));
  }
  const fieldErrors = errors.filter((e) => e.field !== 'form');
  if (fieldErrors.length && !errors.some((e) => e.field === 'form')) {
    $('[data-error="form"]').textContent = `Almost there! Please fix ${fieldErrors.length === 1 ? 'the item' : `the ${fieldErrors.length} items`} marked in red.`;
  }
  const first = errors[0];
  if (first.field === 'form') { $('#menu').scrollIntoView({ behavior: 'smooth' }); return; }
  const target = $(`#orderForm [name="${first.field}"]`) || $(`[data-error="${first.field}"]`);
  target?.closest('.form-step')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  if (target?.focus) setTimeout(() => target.focus({ preventScroll: true }), 300);
}

function readForm() {
  const f = new FormData($('#orderForm'));
  const get = (k) => String(f.get(k) || '').trim();
  return {
    fulfillment: get('fulfillment'),
    address: get('address'),
    unit: get('unit'),
    zip: get('zip'),
    date: get('date'),
    slot: get('slot'),
    name: get('name'),
    phone: get('phone'),
    email: get('email'),
    contactVia: get('contactVia') || 'text',
    contactHandle: get('contactHandle'),
    notes: get('notes'),
  };
}

function buildOrder(data) {
  const t = totals();
  const delivery = data.fulfillment === 'delivery';
  return {
    ...data,
    address: delivery ? data.address : '',
    unit: delivery ? data.unit : '',
    zip: delivery ? data.zip : '',
    checkAddress: delivery && !!zipStatus(data.zip).partial,
    dateLabel: fmtLong.format(isoToDate(data.date)),
    items: state.cart.map((l) => {
      const info = lineInfo(l);
      return { item: info.label, qty: l.qty, unitPrice: info.unit, lineTotal: info.total };
    }),
    counts: cartNeeds(),
    subtotal: t.subtotal,
    deliveryFee: t.fee,
    total: t.total,
    submittedAt: new Date().toISOString(),
  };
}

async function sendOrder(order) {
  const res = await fetch(SETTINGS.orderEndpoint, { method: 'POST', body: JSON.stringify(order) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

/** Preview mode: make an order number locally so the flow can be tried out. */
function previewOrder(order) {
  let n = 1;
  try {
    const key = `preview-count-${order.date}`;
    n = (+localStorage.getItem(key) || 0) + 1;
    localStorage.setItem(key, n);
  } catch { /* storage blocked: fine */ }
  return { ok: true, orderNumber: `#${order.date.slice(5, 7)}${order.date.slice(8, 10)}-${String(n).padStart(2, '0')}` };
}

async function onSubmit(e) {
  e.preventDefault();
  clearErrors();
  const data = readForm();
  const errors = validate(data);
  if (errors.length) { showErrors(errors); return; }

  const order = buildOrder(data);
  const btn = $('#submitBtn');
  const label = btn.innerHTML;
  btn.disabled = true;
  btn.textContent = 'Placing your order…';
  try {
    const result = SETTINGS.orderEndpoint ? await sendOrder(order) : previewOrder(order);
    if (!result.ok) {
      if (result.booked) state.booked = result.booked;
      if (result.limits) state.limits = result.limits;
      updateDates();
      $('[data-error="form"]').textContent = result.message || 'Something went wrong. Please try again.';
      return;
    }
    showConfirmation(result.orderNumber, order);
  } catch (err) {
    console.error(err);
    $('[data-error="form"]').textContent = "Your order didn't go through. Please check your connection and try again, or message me on Instagram or Facebook.";
  } finally {
    btn.disabled = false;
    btn.innerHTML = label;
    refresh();
  }
}

/* ==========================================================================
   Confirmation
   ========================================================================== */
function showConfirmation(orderNumber, order) {
  const firstName = order.name.split(/\s+/)[0];
  const via = {
    text: `text you at ${order.phone}`,
    instagram: `message you on Instagram (${order.contactHandle})`,
    facebook: `message you on Facebook (${order.contactHandle})`,
  }[order.contactVia];
  const where = order.fulfillment === 'delivery'
    ? `Delivery to ${order.address}${order.unit ? `, ${order.unit}` : ''}, ${order.zip}`
    : "Pickup in 60607 (I'll send the exact spot)";

  const box = $('#confirmation');
  box.innerHTML = `
    <div class="confirm-icon"><svg aria-hidden="true"><use href="#i-check"/></svg></div>
    <h3>got it, thank you!</h3>
    <p class="confirm-number">${esc(orderNumber)}</p>
    <p class="confirm-lead">Thanks, ${esc(firstName)}! I'll ${esc(via)} to confirm. <strong>I start baking after you reply.</strong></p>
    <dl class="confirm-details">
      <div><dt>When</dt><dd>${esc(order.dateLabel)}, ${esc(order.slot)}</dd></div>
      <div><dt>Where</dt><dd>${esc(where)}</dd></div>
      <div><dt>Items</dt><dd><ul>${order.items.map((i) => `<li>${i.qty} × ${esc(i.item)}</li>`).join('')}</ul></dd></div>
      ${order.deliveryFee ? `<div><dt>Delivery</dt><dd>${money(order.deliveryFee)}</dd></div>` : ''}
      <div><dt>Total</dt><dd>${money(order.total)}, pay when you get it</dd></div>
    </dl>
    <p class="confirm-pay">
      Paying with Zelle or Venmo? Put <code>${esc(orderNumber)} ${esc(firstName)}</code> in the note.<br>
      Paying cash? Have <strong>${money(order.total)}</strong> ready.
    </p>
    <div class="confirm-actions">
      <button type="button" class="btn" id="receiptBtn">Download receipt</button>
      <button type="button" class="btn btn--ghost" id="newOrderBtn">Place another order</button>
    </div>`;

  $('#orderGrid').hidden = true;
  box.hidden = false;
  box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  box.focus({ preventScroll: true });
  state.cart = [];
  $('#newOrderBtn').addEventListener('click', resetOrder);
  setupReceipt(orderNumber, order, firstName);
}

/** "Download receipt": a picture of the order (first name only, no contact details). */
function setupReceipt(orderNumber, order, firstName) {
  const btn = $('#receiptBtn');
  if (!window.Receipt) { btn.hidden = true; return; }
  const placed = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'America/Chicago' }).format(new Date());
  const data = {
    orderNumber,
    name: firstName,
    placed,
    whenLabel: order.fulfillment === 'delivery' ? 'Delivery' : 'Pickup',
    when: `${order.dateLabel}, ${order.slot}`,
    items: order.items.map((i) => ({ qty: i.qty, item: i.item, total: i.lineTotal })),
    subtotal: order.subtotal,
    deliveryFee: order.deliveryFee,
    total: order.total,
    paid: false,
  };
  // Made ahead of time, so tapping the button can open the phone's share sheet right away.
  let blob = null;
  const ready = window.Receipt.make(data).then(window.Receipt.toBlob).then((b) => { blob = b; });
  btn.addEventListener('click', async () => {
    try {
      if (!blob) await ready;
      await window.Receipt.save(blob, window.Receipt.fileName(orderNumber));
    } catch (err) {
      console.error(err);
      toast("Couldn't make the receipt. A screenshot of this page works too!");
    }
  });
}

function resetOrder() {
  $('#orderForm').reset();
  clearErrors();
  $('#deliveryFields').hidden = true;
  $('#handleField').hidden = true;
  $('#zipMsg').textContent = '';
  $('#confirmation').hidden = true;
  $('#orderGrid').hidden = false;
  state.cart = [];
  renderDates();
  refresh();
  $('#menu').scrollIntoView({ behavior: 'smooth' });
}

/* ==========================================================================
   Phone cart bar: shows when there's an order and the order form is off screen
   ========================================================================== */
let orderInView = false;
function updateCartBar() {
  $('#cartBar').hidden = !state.cart.length || orderInView;
}

/* ==========================================================================
   Availability from the Google Sheet (after build step 2)
   ========================================================================== */
async function loadAvailability() {
  if (!SETTINGS.orderEndpoint) return;
  try {
    const res = await fetch(`${SETTINGS.orderEndpoint}?action=availability`);
    const data = await res.json();
    if (data.limits) state.limits = data.limits;
    if (data.booked) state.booked = data.booked;
    updateDates();
  } catch (err) {
    console.warn('Could not load availability; using the limits in app.js.', err);
  }
}

/* ==========================================================================
   Fill in settings, links and the bakery name
   ========================================================================== */
function applySettings() {
  const text = {
    cutoff: hourLabel(SETTINGS.orderCutoffHour),
    deliveryFee: price(SETTINGS.deliveryFee),
    freeDeliveryMin: price(SETTINGS.freeDeliveryMin),
  };
  $$('[data-setting]').forEach((el) => { el.textContent = text[el.dataset.setting] ?? el.textContent; });
  $$('[data-brand]').forEach((el) => { el.textContent = SETTINGS.bakeryName; });
  $$('[data-year]').forEach((el) => { el.textContent = new Date().getFullYear(); });
  document.title = `${SETTINGS.bakeryName} · Home-Baked Cookies`;

  const { instagram, facebook, email } = SETTINGS.links;
  const hrefs = { instagram, facebook, email: email ? `mailto:${email}` : '' };
  const names = { instagram: 'Instagram', facebook: 'Facebook', email: 'Email' };
  $$('[data-link]').forEach((a) => {
    const kind = a.dataset.link;
    if (hrefs[kind]) {
      a.href = hrefs[kind];
      if (kind !== 'email') { a.target = '_blank'; a.rel = 'noopener'; }
    } else {
      a.href = '#';
      a.addEventListener('click', (e) => { e.preventDefault(); toast(`${names[kind]} link coming soon`); });
    }
  });
  $$('[data-email]').forEach((el) => { el.textContent = email || '[email]'; });
  $('#previewBanner').hidden = !!SETTINGS.orderEndpoint;
}

/* ==========================================================================
   Start
   ========================================================================== */
function refresh() {
  renderSummary();
  updateDates();
  updateCartBar();
}

function init() {
  applySettings();
  renderMenu();
  setupCarousel();
  setupSheet();
  renderDates();
  renderSlots();

  const form = $('#orderForm');
  form.addEventListener('change', onFormChange);
  form.addEventListener('input', (e) => {
    if (e.target.name === 'zip') updateZipMsg();
    if (e.target.getAttribute('aria-invalid') === 'true') clearError(e.target.name);
  });
  form.addEventListener('submit', onSubmit);
  $('.summary').addEventListener('click', onSummaryClick);

  const checkOrderInView = () => {
    const r = $('#order').getBoundingClientRect();
    orderInView = r.top < window.innerHeight * 0.85 && r.bottom > 120;
    updateCartBar();
  };
  window.addEventListener('scroll', checkOrderInView, { passive: true });
  window.addEventListener('resize', checkOrderInView);

  setupHeroSlides();

  // Days move forward at 8 PM and midnight; refresh the choices every few minutes.
  setInterval(() => { renderDates(); updateDates(); }, 5 * 60 * 1000);

  refresh();
  loadAvailability();
}

init();
