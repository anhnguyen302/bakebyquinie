/**
 * bakebyquinie: "Spending" tab for what you spend on ingredients, packaging and tools.
 *
 * How to add it (one time):
 *  1. In Apps Script, click + next to "Files" → Script, and name it Spending.
 *  2. Delete what's there, paste this whole file, and click Save.
 *  3. Pick "setupSpending" in the function menu at the top and click Run.
 * A "Spending" tab appears in your sheet. Running it again changes nothing.
 * This file does not touch your orders or the website.
 */

const SPENDING_TAB = 'Spending';
const SPENDING_HEADERS = ['Date', 'Store', 'Item', 'Category', 'Cost', 'Notes'];
const SPENDING_CATEGORIES = ['Ingredient', 'Packaging', 'Equipment'];

function setupSpending() {
  const ss = SpreadsheetApp.getActive();
  if (ss.getSheetByName(SPENDING_TAB)) {
    throw new Error('There is already a "Spending" tab, so nothing was changed.');
  }
  const sh = ss.insertSheet(SPENDING_TAB);
  const n = sh.getMaxRows() - 1; // every row under the header
  const rule = () => SpreadsheetApp.newDataValidation().setAllowInvalid(false);

  /* ---- Purchase list: columns A–F ---- */
  sh.getRange(1, 1, 1, SPENDING_HEADERS.length)
    .setValues([SPENDING_HEADERS])
    .setFontWeight('bold').setBackground('#8B5A2B').setFontColor('#FFFFFF');
  sh.setFrozenRows(1);
  sh.getRange(2, 1, n, 1)
    .setNumberFormat('mmm d, yyyy')
    .setDataValidation(rule().requireDate().setHelpText('Type a date, like 12/15/2026').build());
  sh.getRange(2, 4, n, 1)
    .setDataValidation(rule().requireValueInList(SPENDING_CATEGORIES, true).build());
  sh.getRange(2, 5, n, 1)
    .setNumberFormat('$#,##0.00')
    .setDataValidation(rule().requireNumberGreaterThanOrEqualTo(0).setHelpText('What you paid, like 6.29').build());
  [110, 110, 220, 110, 90, 240].forEach((w, i) => sh.setColumnWidth(i + 1, w));
  sh.setColumnWidth(7, 24); // gap before the summary

  /* ---- Summary: columns H–I ---- */
  const orders = ss.getSheetByName('Orders');
  const head = orders ? orders.getRange(1, 1, 1, orders.getLastColumn()).getValues()[0].map(String) : [];
  const paid = spendingCol_(head.indexOf('Paid') + 1);
  const total = spendingCol_(head.indexOf('Total') + 1);
  const moneyIn = paid && total ? `=SUMIFS(Orders!${total}2:${total}, Orders!${paid}2:${paid}, TRUE)` : '=0';
  const month = 'DATE(YEAR(TODAY()), MONTH(TODAY()), 1)';

  const summary = [
    ['Summary', ''],                                                                    // row 1
    ['Spent so far', '=SUM(E2:E)'],                                                     // row 2
    ['   Ingredients', '=SUMIF(D2:D, "Ingredient", E2:E)'],                             // row 3
    ['   Packaging', '=SUMIF(D2:D, "Packaging", E2:E)'],                                // row 4
    ['   Equipment', '=SUMIF(D2:D, "Equipment", E2:E)'],                                // row 5
    ['Spent this month', `=SUMIFS(E2:E, A2:A, ">="&${month}, A2:A, "<"&EDATE(${month}, 1))`], // row 6
    ['', ''],                                                                           // row 7
    ['Money in (orders with Paid ticked)', moneyIn],                                    // row 8
    ['Profit so far', '=I8-I2'],                                                        // row 9
  ];
  sh.getRange(1, 8, summary.length, 1).setValues(summary.map((r) => [r[0]]));
  sh.getRange(2, 9, summary.length - 1, 1).setFormulas(summary.slice(1).map((r) => [r[1]]));
  sh.getRange(1, 8, 1, 2).setFontWeight('bold').setBackground('#8B5A2B').setFontColor('#FFFFFF');
  sh.getRange(2, 9, summary.length - 1, 1).setNumberFormat('$#,##0.00');
  sh.getRange('H2:I2').setFontWeight('bold');
  sh.getRange('H9:I9').setFontWeight('bold').setBackground('#F3E9DC');
  sh.setColumnWidth(8, 230);
  sh.setColumnWidth(9, 110);
  sh.getRange('H11').setValue('Add one row for each thing you buy. Money in counts orders with Paid ticked in the Orders tab.')
    .setFontStyle('italic').setFontColor('#6E5544').setWrap(true);
  sh.getRange('H11:I11').merge();
  sh.setRowHeight(11, 48);

  // Profit turns green when it's positive and red when it's negative.
  const profit = sh.getRange('I9');
  sh.setConditionalFormatRules([
    SpreadsheetApp.newConditionalFormatRule().whenNumberGreaterThan(0).setFontColor('#1E7B34').setRanges([profit]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenNumberLessThan(0).setFontColor('#B3261E').setRanges([profit]).build(),
  ]);

  sh.activate();
}

/** 1 → A, 23 → W. Returns '' for 0 (column not found). */
function spendingCol_(n) {
  let s = '';
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}
