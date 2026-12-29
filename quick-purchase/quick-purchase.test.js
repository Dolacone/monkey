const assert = require('node:assert/strict');
const test = require('node:test');

const { COUNTRY_ITEMS, itemsFor, barCountry, COUNTRY_CODES, ITEM_IDS, restockFromHash, restockText, buyOptionText, parseStock, isRestock, checkRestock, packStep, abroadStep, buyPlan, pickOwned, isLowCash, lowCashStep, messageText, isTriggerKey } = require('./quick-purchase.js');

const CFG = { target: 'Xanax', sell: 'Vicodin', hosp: 'Blood Bag : A+', med: 'Blood Bag : O+' };

// REQ-002 #2-4: the self-hosp pair and the chosen sell and buy items are what the actions use.
test('itemsFor maps Blood Bag A+ & O+ to the A+ self-hosp and O+ med-out items', () => {
  assert.deepEqual(itemsFor({ hosp: 'Blood Bag A+ & O+', sell: 'Vicodin', buy: 'Xanax' }), CFG);
});

// REQ-002 #2-3: a blank self-hosp or sell select leaves no self-hosp, med-out, or sell item.
test('itemsFor turns a blank self-hosp or sell into no item', () => {
  assert.deepEqual(itemsFor({ hosp: '', sell: '', buy: 'Heather' }), { hosp: null, med: null, sell: null, target: 'Heather' });
});

// REQ-002 #6: a country never chosen has blank selects, so no action has an item to use.
test('itemsFor of a country never chosen has no items', () => {
  assert.deepEqual(itemsFor({}), { hosp: null, med: null, sell: null, target: null });
  assert.deepEqual(itemsFor({ hosp: '', sell: '', buy: '' }), { hosp: null, med: null, sell: null, target: null });
});

// REQ-002 #1: in flight the destination, abroad the country you are in; a flight home names Torn, which has no settings.
test('barCountry reads the destination in flight and the country abroad', () => {
  assert.equal(barCountry('Torn to United Kingdom.Remaining Flight Time 00:42:10'), 'United Kingdom');
  assert.equal(barCountry('Japan to Torn.Remaining Flight Time 03:10:00'), 'Torn');
  assert.equal(barCountry('You are in Cayman Islands and have $784,680. You are carrying 0 / 29 items'), 'Cayman Islands');
  assert.equal(barCountry(''), null);
  assert.equal(COUNTRY_ITEMS.Torn, undefined);
});

// REQ-002 #1, #3-4: the lists are keyed by the country names Torn's travel agency uses.
test('COUNTRY_ITEMS has a sell and buy list for every travel agency destination', () => {
  const agency = ['Mexico', 'Cayman Islands', 'Canada', 'Hawaii', 'United Kingdom', 'Argentina', 'Switzerland', 'Japan', 'China', 'UAE', 'South Africa'];
  assert.deepEqual(Object.keys(COUNTRY_ITEMS).sort(), [...agency].sort());
  assert.ok(COUNTRY_ITEMS['United Kingdom'].sell.includes('Xanax'));
  assert.ok(COUNTRY_ITEMS['United Kingdom'].buy.includes('Heather'));
  assert.ok(!COUNTRY_ITEMS['United Kingdom'].sell.includes('Heather'));
});

// REQ-007 #1: the format torn-intel-priority.user.js puts in the URL; any other URL keeps the stored times.
test('restockFromHash reads the restock times torn-intel puts in the URL', () => {
  assert.deepEqual(restockFromHash('#qpRestock=uni.268.1798481520,jap.206.1798491840'), { 'uni.268': 1798481520, 'jap.206': 1798491840 });
  assert.equal(restockFromHash(''), null);
  assert.equal(restockFromHash('#/shop'), null);
  assert.equal(restockFromHash('#qpRestock='), null);
});

// REQ-007 #2: every country with settings also has restock times.
test('COUNTRY_CODES covers every country', () => {
  assert.deepEqual(Object.keys(COUNTRY_CODES).sort(), Object.keys(COUNTRY_ITEMS).sort());
});

// REQ-007 #2: minutes:seconds left, then the local time; minutes keep counting past 60.
test('restockText shows the countdown and the expected local time', () => {
  const at = new Date(2026, 11, 28, 18, 21).getTime() / 1000;
  assert.equal(restockText(at, (at - 13) * 1000), '00:13 (18:21)');
  assert.equal(restockText(at, (at - 190 * 60) * 1000), '190:00 (18:21)');
  assert.equal(restockText(at, at * 1000), '');
  assert.equal(restockText(at, (at + 60) * 1000), '');
  assert.equal(restockText(undefined, at * 1000), '');
});

// REQ-007 #3: an item without an id would never show its time.
test('ITEM_IDS has a distinct id for every buy choice', () => {
  const names = [...new Set(Object.values(COUNTRY_ITEMS).flatMap((c) => c.buy))].sort();
  assert.deepEqual(Object.keys(ITEM_IDS).sort(), names);
  assert.equal(new Set(Object.values(ITEM_IDS)).size, names.length);
  assert.equal(ITEM_IDS.Heather, 267);
});

// REQ-007 #3: the item and its expected local time; only the item when the time is missing or past.
test('buyOptionText adds the expected local time to the item', () => {
  const at = new Date(2026, 11, 28, 18, 21).getTime() / 1000;
  assert.equal(buyOptionText('Heather', at, (at - 13) * 1000), 'Heather (18:21)');
  assert.equal(buyOptionText('Heather', at, at * 1000), 'Heather');
  assert.equal(buyOptionText('Heather', undefined, at * 1000), 'Heather');
});

test('parseStock reads the stock cell text including the screen-reader label', () => {
  assert.equal(parseStock('9stock'), 9);
  assert.equal(parseStock('1,770stock'), 1770);
  assert.equal(parseStock('0stock'), 0);
  assert.equal(parseStock('stock'), null);
});

// REQ-006 #1: a non-zero first reading and any increase alert; drops from other buyers do not.
test('isRestock fires on a non-zero first reading and on any increase', () => {
  assert.equal(isRestock(undefined, 38), true);
  assert.equal(isRestock(undefined, 0), false);
  assert.equal(isRestock(0, 855), true);
  assert.equal(isRestock(5, 9), true);
  assert.equal(isRestock(1770, 1745), false);
  assert.equal(isRestock(5, 5), false);
});

// REQ-006 #1: the target is compared with its own last reading.
test('checkRestock alerts on the first non-zero reading and on increases', () => {
  assert.deepEqual(checkRestock(undefined, 0), { restocked: false, next: 0 });
  assert.deepEqual(checkRestock(0, 5), { restocked: true, next: 5 });
  assert.deepEqual(checkRestock(undefined, 38), { restocked: true, next: 38 });
  assert.deepEqual(checkRestock(9, 3), { restocked: false, next: 3 });
});

// REQ-006 #1: a target missing from this shop does not reset its reading or alert.
test('checkRestock keeps the last reading when the target has no stock row', () => {
  assert.deepEqual(checkRestock(4, null), { restocked: false, next: 4 });
});

// REQ-003 #1: one item per click, self-hosp, then med-out, then fill.
test('packStep packs self-hosp, then med-out, then fills the free slots', () => {
  assert.deepEqual(packStep([], 38, CFG), { act: 'pack', name: 'Blood Bag : A+' });
  assert.deepEqual(packStep(['Blood Bag : A+'], 37, CFG), { act: 'pack', name: 'Blood Bag : O+' });
  assert.deepEqual(packStep(['Blood Bag : A+', 'Blood Bag : O+'], 36, CFG), { act: 'fill', name: 'Vicodin' });
  assert.deepEqual(packStep(['Blood Bag : A+', 'Blood Bag : O+', 'Vicodin'], 0, CFG), { act: null });
});

// REQ-003 #1: a blank self-hosp packs no blood bags; a blank sell leaves the free slots empty.
test('packStep skips the parts left blank', () => {
  const noHosp = { ...CFG, hosp: null, med: null };
  assert.deepEqual(packStep([], 38, noHosp), { act: 'fill', name: 'Vicodin' });
  const noSell = { ...CFG, sell: null };
  assert.deepEqual(packStep(['Blood Bag : A+', 'Blood Bag : O+'], 36, noSell), { act: null });
});

// REQ-005 #1: in hospital, med out only after the target is in stock.
test('abroadStep meds out in hospital when the target is in stock', () => {
  assert.equal(abroadStep({ hospital: true, hasMed: true, sellCount: 36, inStock: true }), 'med');
  assert.equal(abroadStep({ hospital: true, hasMed: true, sellCount: 36, inStock: false }), null);
  assert.equal(abroadStep({ hospital: true, hasMed: false, sellCount: 36, inStock: true }), null);
});

// REQ-005 #1: out of hospital, sell everything first, then buy while the target is in stock.
test('abroadStep sells before buying out of hospital', () => {
  assert.equal(abroadStep({ hospital: false, hasMed: false, sellCount: 36, inStock: false }), 'sell');
  assert.equal(abroadStep({ hospital: false, hasMed: false, sellCount: 0, inStock: true }), 'buy');
  assert.equal(abroadStep({ hospital: false, hasMed: true, sellCount: 0, inStock: true }), 'buy');
  assert.equal(abroadStep({ hospital: false, hasMed: false, sellCount: 0, inStock: false }), null);
});

// REQ-005 #1: buy the target up to the smaller of free slots and stock.
test('buyPlan buys the target in stock, capped by free slots and stock', () => {
  assert.deepEqual(buyPlan({ name: 'Xanax', stock: 10 }, 29), { name: 'Xanax', stock: 10, amount: 10 });
  assert.deepEqual(buyPlan({ name: 'Xanax', stock: 855 }, 29), { name: 'Xanax', stock: 855, amount: 29 });
  assert.equal(buyPlan({ name: 'Xanax', stock: 0 }, 29), null);
  assert.equal(buyPlan({ name: 'Xanax', stock: null }, 29), null);
  assert.equal(buyPlan(null, 29), null);
});

// REQ-003 #2: the faction copy is packed when both exist.
test('pickOwned prefers the faction copy', () => {
  const list = [
    { id: 738, name: 'Blood Bag : O+', faction: false, disabled: false },
    { id: 738, name: 'Blood Bag : O+', faction: true, disabled: false },
    { id: 204, name: 'Speed', faction: false, disabled: false },
  ];
  assert.equal(pickOwned(list, 'Blood Bag : O+').faction, true);
  assert.equal(pickOwned(list, 'Speed').faction, false);
  assert.equal(pickOwned(list, 'Blood Bag : A+'), null);
});

// REQ-003 #1, #4: packing needs at least $1,000,000 in hand; exactly $1,000,000 still packs.
test('isLowCash blocks packing below $1,000,000 only', () => {
  assert.equal(isLowCash(1390), true);
  assert.equal(isLowCash(999999), true);
  assert.equal(isLowCash(1000000), false);
  assert.equal(isLowCash(25000000), false);
  assert.equal(isLowCash(NaN), false);
});

// REQ-003 #5: entering the agency with low cash alerts; blocked triggers after that do not alert again.
test('lowCashStep alerts once on entering the agency with low cash', () => {
  assert.deepEqual(lowCashStep({ wasAgency: false, here: true, cash: 1390, alerted: false }), { step: 'alert', wasAgency: true });
  assert.deepEqual(lowCashStep({ wasAgency: true, here: true, cash: 1390, alerted: true }), { step: null, wasAgency: true });
  assert.deepEqual(lowCashStep({ wasAgency: false, here: false, cash: 1390, alerted: false }), { step: null, wasAgency: false });
  assert.deepEqual(lowCashStep({ wasAgency: false, here: true, cash: 1000000, alerted: false }), { step: null, wasAgency: true });
});

// REQ-003 #5: on page load the agency panel can render before the sidebar cash; the entry still alerts once cash shows.
test('lowCashStep holds the agency entry until cash is readable', () => {
  const loading = lowCashStep({ wasAgency: false, here: true, cash: NaN, alerted: false });
  assert.deepEqual(loading, { step: null, wasAgency: false });
  assert.deepEqual(lowCashStep({ wasAgency: loading.wasAgency, here: true, cash: 130865, alerted: false }), { step: 'alert', wasAgency: true });
});

// REQ-003 #6: the red background clears once cash is back to $1,000,000 or more.
test('lowCashStep clears the alert when cash reaches $1,000,000', () => {
  assert.equal(lowCashStep({ wasAgency: true, here: true, cash: 1000000, alerted: true }).step, 'clear');
  assert.equal(lowCashStep({ wasAgency: true, here: true, cash: 999999, alerted: true }).step, null);
  assert.equal(lowCashStep({ wasAgency: true, here: true, cash: NaN, alerted: true }).step, null);
  assert.equal(lowCashStep({ wasAgency: true, here: true, cash: 1000000, alerted: false }).step, null);
});

// REQ-001 #11: Torn's HTML reply is shown as plain text, with the cooldown counter filled in.
test('messageText turns the useItem reply into plain text', () => {
  const html = 'You begin administering a blood transfusion, but quickly realize you\'re not compatible with this blood type.<br>You now have a medical cooldown of <span class="counter-wrap" data-time="13714"></span>.';
  assert.equal(messageText(html), "You begin administering a blood transfusion, but quickly realize you're not compatible with this blood type. You now have a medical cooldown of 3h 48m.");
});

const BODY = { tagName: 'BODY' };
const key = (k, extra = {}) => ({ key: k, repeat: false, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, target: BODY, ...extra });

// REQ-001 #5: q and space act like a bar click; other keys do nothing.
test('isTriggerKey accepts q and space only', () => {
  assert.equal(isTriggerKey(key('q')), true);
  assert.equal(isTriggerKey(key(' ')), true);
  assert.equal(isTriggerKey(key('Q')), true);
  assert.equal(isTriggerKey(key('w')), false);
  assert.equal(isTriggerKey(key('Enter')), false);
});

// REQ-001 #6: typing in an input or chat keeps its normal behaviour.
test('isTriggerKey ignores keys typed into editable fields', () => {
  assert.equal(isTriggerKey(key('q', { target: { tagName: 'INPUT', type: 'text' } })), false);
  assert.equal(isTriggerKey(key(' ', { target: { tagName: 'TEXTAREA' } })), false);
  assert.equal(isTriggerKey(key('q', { target: { tagName: 'DIV', isContentEditable: true } })), false);
  assert.equal(isTriggerKey(key(' ', { target: { tagName: 'BUTTON' } })), true);
  assert.equal(isTriggerKey(key(' ', { target: { tagName: 'INPUT', type: 'button' } })), true);
});

// REQ-001 #7: modifier combinations (for example Cmd+Q) never trigger.
test('isTriggerKey ignores modifier combinations', () => {
  for (const mod of ['ctrlKey', 'metaKey', 'altKey', 'shiftKey']) {
    assert.equal(isTriggerKey(key('q', { [mod]: true })), false, mod);
  }
});

// REQ-001 #8: holding the key down counts once.
test('isTriggerKey ignores auto-repeat', () => {
  assert.equal(isTriggerKey(key(' ', { repeat: true })), false);
});
