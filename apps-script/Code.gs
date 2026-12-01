/**
 * bakebyquinie: website order form → Google Sheet + email
 *
 * How to set it up (one time):
 *  1. Make a new Google Sheet, then Extensions → Apps Script.
 *  2. Delete what's there, paste this whole file, and click Save.
 *  3. Pick "setup" in the function menu and click Run (allow access when Google asks).
 *  4. Deploy → New deployment → Web app → Execute as: Me, Who has access: Anyone → Deploy.
 *  5. Copy the Web app URL and give it to Claude (it goes into SETTINGS.orderEndpoint in app.js).
 *
 * Daily limits and the email address for alerts live in the "Settings" tab of the sheet.
 */

const TZ = 'America/Chicago';
const CUTOFF_HOUR = 20;            // 8 PM: orders after this start the day after next
const GRACE_MINUTES = 10;          // someone who started ordering at 7:59 PM still gets tomorrow
const BOOKING_DAYS = 14;
const SLOTS = ['3–4 PM', '4–5 PM', '5–6 PM', '6–7 PM', '7–8 PM'];
const CAPS = ['full', 'mini', 'cookies', 'brownies'];
const DEFAULT_LIMITS = { full: 6, mini: 12, cookies: 48, brownies: 18 };
const STATUSES = ['New', 'Confirmed', 'Done', 'Cancelled'];

const ORDERS = 'Orders';
const SETTINGS_TAB = 'Settings';
const HEADERS = [
  'Order #', 'Status', 'Paid', 'Day', 'Time', 'Pickup / delivery',
  'Name', 'Phone', 'Confirm via', 'IG / FB name', 'Email',
  'Address', 'Apt / unit', 'ZIP', 'Check address?',
  'Items', 'Full loaves', 'Mini loaves', 'Cookies', 'Brownies',
  'Subtotal', 'Delivery fee', 'Total', 'Notes', 'Placed at', 'Date (ISO)',
];
const COL = HEADERS.reduce((m, h, i) => { m[h] = i + 1; return m; }, {});

/* ------------------------------------------------------------------ */
/* One-time setup: run this from the Apps Script editor                */
/* ------------------------------------------------------------------ */
function setup() {
  const ss = SpreadsheetApp.getActive();

  let orders = ss.getSheetByName(ORDERS);
  const blank = ss.getSheetByName('Sheet1');
  if (!orders && blank && blank.getLastRow() === 0) { blank.setName(ORDERS); orders = blank; }
  if (!orders) orders = ss.insertSheet(ORDERS);
  orders.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]).setFontWeight('bold').setBackground('#EADBC6');
  orders.setFrozenRows(1);
  orders.autoResizeColumns(1, HEADERS.length);

  let settings = ss.getSheetByName(SETTINGS_TAB);
  if (!settings) settings = ss.insertSheet(SETTINGS_TAB);
  if (settings.getLastRow() < 2) {
    settings.getRange(1, 1, 1, 3).setValues([['Key', 'Value', 'What it means']]).setFontWeight('bold').setBackground('#EADBC6');
    settings.getRange(2, 1, 5, 3).setValues([
      ['full', DEFAULT_LIMITS.full, 'Most full banana bread loaves per day'],
      ['mini', DEFAULT_LIMITS.mini, 'Most mini banana bread loaves per day'],
      ['cookies', DEFAULT_LIMITS.cookies, 'Most cookies per day (chocolate chip + crinkle together)'],
      ['brownies', DEFAULT_LIMITS.brownies, 'Most brownies per day'],
      ['email', Session.getEffectiveUser().getEmail(), 'Where new-order emails go'],
    ]);
    settings.autoResizeColumns(1, 3);
  }
}

/* ------------------------------------------------------------------ */
/* The website asks: which days are filling up?                         */
/* ------------------------------------------------------------------ */
function doGet(e) {
  const action = e && e.parameter ? e.parameter.action : '';
  if (action === 'availability') {
    const { limits } = readSettings_();
    return json_({ ok: true, limits, booked: upcomingBooked_() });
  }
  return json_({ ok: true, message: 'bakebyquinie orders are running.' });
}

/* ------------------------------------------------------------------ */
/* The website sends an order                                           */
/* ------------------------------------------------------------------ */
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
  } catch (err) {
    return json_({ ok: false, message: 'Lots of orders at once! Please try again in a minute.' });
  }

  try {
    const o = JSON.parse(e.postData.contents);
    const problem = validate_(o);
    if (problem) return json_({ ok: false, message: problem });

    const { limits, email } = readSettings_();
    const booked = bookedByDate_();
    const day = booked[o.date] || {};
    const tooMuch = CAPS.filter((k) => num_(o.counts[k]) > 0 && (day[k] || 0) + num_(o.counts[k]) > limits[k]);
    if (tooMuch.length) {
      return json_({
        ok: false,
        message: 'Sorry, that day just filled up. Please pick another day.',
        limits,
        booked: upcomingBooked_(booked),
      });
    }

    const orderNumber = nextOrderNumber_(o.date);
    const items = o.items.map((i) => `${num_(i.qty)} × ${clean_(i.item, 120)}`).join('\n');
    const delivery = o.fulfillment === 'delivery';
    const via = { text: 'Text message', instagram: 'Instagram DM', facebook: 'Facebook Messenger' }[o.contactVia] || 'Text message';

    const row = new Array(HEADERS.length).fill('');
    const set = (h, v) => { row[COL[h] - 1] = v; };
    set('Order #', orderNumber);
    set('Status', 'New');
    set('Paid', false);
    set('Day', text_(o.dateLabel));
    set('Time', text_(o.slot));
    set('Pickup / delivery', delivery ? 'Delivery' : 'Pickup');
    set('Name', text_(o.name));
    set('Phone', text_(o.phone));
    set('Confirm via', via);
    set('IG / FB name', text_(o.contactHandle));
    set('Email', text_(o.email));
    set('Address', delivery ? text_(o.address) : '');
    set('Apt / unit', delivery ? text_(o.unit) : '');
    set('ZIP', delivery ? text_(o.zip) : '');
    set('Check address?', delivery && o.checkAddress ? 'Yes' : '');
    set('Items', text_(items, 2000));
    set('Full loaves', num_(o.counts.full));
    set('Mini loaves', num_(o.counts.mini));
    set('Cookies', num_(o.counts.cookies));
    set('Brownies', num_(o.counts.brownies));
    set('Subtotal', num_(o.subtotal));
    set('Delivery fee', num_(o.deliveryFee));
    set('Total', num_(o.total));
    set('Notes', text_(o.notes, 1000));
    set('Placed at', "'" + Utilities.formatDate(new Date(), TZ, 'MMM d, h:mm a'));
    set('Date (ISO)', "'" + o.date);

    const sheet = SpreadsheetApp.getActive().getSheetByName(ORDERS);
    sheet.appendRow(row);
    const r = sheet.getLastRow();
    sheet.getRange(r, COL['Paid']).insertCheckboxes();
    sheet.getRange(r, COL['Status']).setDataValidation(
      SpreadsheetApp.newDataValidation().requireValueInList(STATUSES, true).build(),
    );

    try {
      sendEmail_(email, orderNumber, o, items, via);
    } catch (err) {
      console.error('Email failed', err); // the order is still saved
    }

    return json_({ ok: true, orderNumber });
  } catch (err) {
    console.error(err);
    return json_({ ok: false, message: 'Something went wrong on my end. Please try again or message me.' });
  } finally {
    lock.releaseLock();
  }
}

/* ------------------------------------------------------------------ */
/* Helpers                                                              */
/* ------------------------------------------------------------------ */
function validate_(o) {
  if (!o || typeof o !== 'object') return 'That order looks broken. Please try again.';
  if (!Array.isArray(o.items) || !o.items.length || o.items.length > 30) return 'Your order is empty.';
  if (!o.counts || typeof o.counts !== 'object') return 'That order looks broken. Please try again.';
  if (allowedDates_().indexOf(o.date) === -1) return 'That day is no longer available. Please pick another day.';
  if (SLOTS.indexOf(o.slot) === -1) return 'Please pick a time.';
  if (o.fulfillment !== 'pickup' && o.fulfillment !== 'delivery') return 'Please choose pickup or delivery.';
  if (!clean_(o.name)) return 'Please enter your name.';
  if (String(o.phone || '').replace(/\D/g, '').length < 10) return 'Please enter your phone number.';
  if (o.fulfillment === 'delivery' && !clean_(o.address)) return 'Please enter your delivery address.';
  return '';
}

function readSettings_() {
  const limits = Object.assign({}, DEFAULT_LIMITS);
  let email = Session.getEffectiveUser().getEmail();
  const sh = SpreadsheetApp.getActive().getSheetByName(SETTINGS_TAB);
  if (sh && sh.getLastRow() > 1) {
    sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues().forEach(([key, value]) => {
      const k = String(key).trim();
      if (CAPS.indexOf(k) !== -1 && value !== '' && !isNaN(value)) limits[k] = Math.max(0, Math.floor(Number(value)));
      if (k === 'email' && value) email = String(value).trim();
    });
  }
  return { limits, email };
}

/** Totals per day from the Orders tab, skipping cancelled orders. */
function bookedByDate_() {
  const out = {};
  const sh = SpreadsheetApp.getActive().getSheetByName(ORDERS);
  if (!sh || sh.getLastRow() < 2) return out;
  sh.getRange(2, 1, sh.getLastRow() - 1, HEADERS.length).getValues().forEach((r) => {
    const iso = isoOf_(r[COL['Date (ISO)'] - 1]);
    if (!iso || String(r[COL['Status'] - 1]) === 'Cancelled') return;
    const b = out[iso] || (out[iso] = { full: 0, mini: 0, cookies: 0, brownies: 0 });
    b.full += num_(r[COL['Full loaves'] - 1]);
    b.mini += num_(r[COL['Mini loaves'] - 1]);
    b.cookies += num_(r[COL['Cookies'] - 1]);
    b.brownies += num_(r[COL['Brownies'] - 1]);
  });
  return out;
}

function upcomingBooked_(booked) {
  const all = booked || bookedByDate_();
  const out = {};
  allowedDates_().forEach((d) => { if (all[d]) out[d] = all[d]; });
  return out;
}

/** #MMDD-NN, numbered per pickup/delivery day. */
function nextOrderNumber_(iso) {
  const prefix = '#' + iso.slice(5, 7) + iso.slice(8, 10) + '-';
  const sh = SpreadsheetApp.getActive().getSheetByName(ORDERS);
  let max = 0;
  if (sh.getLastRow() > 1) {
    sh.getRange(2, 1, sh.getLastRow() - 1, HEADERS.length).getValues().forEach((r) => {
      const id = String(r[COL['Order #'] - 1]);
      if (isoOf_(r[COL['Date (ISO)'] - 1]) === iso && id.indexOf(prefix) === 0) max = Math.max(max, num_(id.slice(prefix.length)));
    });
  }
  return prefix + String(max + 1).padStart(2, '0');
}

function allowedDates_() {
  const now = new Date(Date.now() - GRACE_MINUTES * 60 * 1000);
  const today = Utilities.formatDate(now, TZ, 'yyyy-MM-dd');
  const hour = Number(Utilities.formatDate(now, TZ, 'H'));
  const first = hour < CUTOFF_HOUR ? 1 : 2;
  const out = [];
  for (let i = 0; i < BOOKING_DAYS; i++) out.push(addDays_(today, first + i));
  return out;
}

function addDays_(iso, n) {
  const p = iso.split('-').map(Number);
  return new Date(Date.UTC(p[0], p[1] - 1, p[2] + n)).toISOString().slice(0, 10);
}

function isoOf_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, TZ, 'yyyy-MM-dd');
  return String(v || '').trim();
}

function sendEmail_(to, orderNumber, o, items, via) {
  const delivery = o.fulfillment === 'delivery';
  const where = delivery
    ? `Delivery to ${clean_(o.address)}${o.unit ? ', ' + clean_(o.unit) : ''}, ${clean_(o.zip)}${o.checkAddress ? '  (check this address: only part of this ZIP is in your area)' : ''}`
    : 'Pickup in 60607 (send them the exact spot)';
  const lines = [
    `New order ${orderNumber}`,
    '',
    `When: ${clean_(o.dateLabel)}, ${clean_(o.slot)}`,
    `Where: ${where}`,
    '',
    `Name: ${clean_(o.name)}`,
    `Phone: ${clean_(o.phone)}`,
    `Confirm via: ${via}${o.contactHandle ? ' (' + clean_(o.contactHandle) + ')' : ''}`,
    o.email ? `Email: ${clean_(o.email)}` : null,
    '',
    'Items:',
    items,
    '',
    `Subtotal: ${money_(o.subtotal)}`,
    `Delivery: ${num_(o.deliveryFee) ? money_(o.deliveryFee) : (delivery ? 'Free' : 'Pickup')}`,
    `Total: ${money_(o.total)} (they pay when they get it)`,
    o.notes ? '' : null,
    o.notes ? 'Notes: ' + clean_(o.notes, 1000) : null,
    '',
    'Next: message them to confirm, then change Status to "Confirmed" in your sheet.',
  ].filter((l) => l !== null);
  MailApp.sendEmail({
    to,
    subject: `New order ${orderNumber} · ${clean_(o.dateLabel)}, ${clean_(o.slot)}`,
    body: lines.join('\n'),
  });
}

function clean_(v, max) { return String(v == null ? '' : v).trim().slice(0, max || 300); }
/** Text for a cell. The leading ' keeps Sheets from treating it as a number, date or formula. */
function text_(v, max) { const s = clean_(v, max); return s ? "'" + s : ''; }
function num_(v) { const n = Number(v); return isFinite(n) && n > 0 ? n : 0; }
function money_(n) { return '$' + num_(n).toFixed(2); }
function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
