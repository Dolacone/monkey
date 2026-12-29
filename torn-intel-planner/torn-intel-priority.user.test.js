const assert = require('node:assert/strict');
const test = require('node:test');

const {
  pinsFrom, isPinned, byLeaveThenBack, byListOrder, isProfitable, ukXanaxPerHour, xanaxBeforeBuy, ukDepartAt, withSlot, leftOutTrips, conflictPairs, conflictText, firstRowChecked, withoutKeptFree, shownRows, destOf, money, profitText, footerText, withXanaxPrice, xanaxPriceFrom, showApiButton, keyBadAfter, leaveText, buyText, statusText, lineIndex, inFlight, dmTone,
  tickTickTasks, taskRestockAt, taskKeyFrom, sameTaskKey, restockHash, landingRestocks, marketFrom, sellPick, withEarnings, withLossSources, ukNowTrip, canFly,
} = require('./torn-intel-priority.user.js');

const at = (h, m) => new Date(2026, 10, 18, h, m).getTime();
const trip = (country, itemId, leave, back, profit = 0) => ({ country, itemId, departAt: leave, returnAt: back, profit });

// REQ-001 #1: the pinned rows on torn-intel are the priority pairs.
test('pinsFrom reads the site favorites as country + item pairs', () => {
  const raw = JSON.stringify([
    { code: 'jap', itemId: 206, itemName: 'Xanax' },
    { code: 'haw', itemId: 1485, itemName: 'Shark Fin' },
  ]);
  assert.deepEqual(pinsFrom(raw), [{ country: 'jap', itemId: 206 }, { country: 'haw', itemId: 1485 }]);
  assert.deepEqual(pinsFrom(null), []);
});

// REQ-001 #1: a pair counts only when both the country and the item are pinned.
test('isPinned needs the same country and the same item', () => {
  const pins = [{ country: 'jap', itemId: 206 }, { country: 'haw', itemId: 1485 }];
  assert.equal(isPinned(pins, trip('jap', 206)), true);
  assert.equal(isPinned(pins, trip('haw', 1485)), true);
  assert.equal(isPinned(pins, trip('can', 206)), false);
  assert.equal(isPinned(pins, trip('haw', 1486)), false);
});

// REQ-002 #9: only trips that earn money are listed; a zero or losing trip is hidden.
test('isProfitable keeps trips with profit above zero only', () => {
  assert.equal(isProfitable(trip('can', 206, at(12, 0), at(12, 38), 1.4e6)), true);
  assert.equal(isProfitable(trip('can', 206, at(12, 0), at(12, 38), 0)), false);
  assert.equal(isProfitable(trip('uni', 206, at(12, 0), at(14, 32), -2e5)), false);
});

// REQ-002 #9: one mixed list ordered by LEAVE, then by BACK.
test('byLeaveThenBack orders by leave time and breaks ties by back time', () => {
  const rows = [
    trip('haw', 1485, at(12, 10), at(15, 0)),
    trip('jap', 206, at(11, 37), at(15, 26)),
    trip('haw', 1486, at(12, 10), at(14, 50)),
  ];
  assert.deepEqual(rows.sort(byLeaveThenBack).map((r) => r.itemId), [206, 1486, 1485]);
});

// REQ-002 #7: PROFIT is the trip profit, then the profit per LEAVE-to-BACK hour in brackets.
test('profitText shows the trip profit with the per-hour profit in brackets', () => {
  assert.equal(profitText(trip('haw', 1485, at(12, 0), at(15, 0), 3e6)), '$3.0m (1.0m/h)');
  assert.equal(profitText(trip('jap', 206, at(20, 0), at(22, 0), 1.262e6)), '$1.3m (631k/h)');
});

// REQ-002 #7: amounts use lower-case k and m, the footer total included.
test('money writes thousands as k and millions as m', () => {
  assert.equal(money(631e3), '$631k');
  assert.equal(money(4.6e6), '$4.6m');
});

// REQ-009 #4: the footer names the Xanax bazaar price the profits use, in full dollars; other items' prices are not shown.
test('footerText adds the Xanax bazaar price after the total profit', () => {
  const prices = (p) => marketFrom({ prices: p }, { countries: [] }, { blackMarket: [] });
  assert.equal(footerText(1, 2.5e6, prices({ 206: { bazaar: 825000 }, 267: { bazaar: 31000 } })), '1 selected · +$2.5m (with Xanax $825,000)');
  assert.equal(footerText(2, 2.5e6, prices({ 267: { bazaar: 31000 } })), '2 selected · +$2.5m');
  assert.equal(footerText(0, 0, null), '0 selected · +$0k');
});

// REQ-002 #5: DEST is the country abbreviation only.
test('destOf shows the country abbreviation', () => {
  assert.equal(destOf('jap'), 'JPN');
  assert.equal(destOf('haw'), 'HAW');
});

// REQ-002 #16: the header shows the flight arrival, the latest return when abroad, or in Torn.
test('statusText shows the flight arrival, the latest return when abroad, or in Torn', () => {
  assert.equal(statusText({ traveling: true, name: 'Torn', arrivalAt: at(11, 12) }, 'wlt', at(10, 0)), 'Torn at 11:12');
  assert.equal(statusText({ traveling: true, name: 'Hawaii', arrivalAt: at(12, 30) }, 'wlt', at(11, 30)), 'Hawaii at 12:30');
  assert.equal(statusText({ traveling: false, abroad: true, name: 'Hawaii', code: 'haw' }, 'wlt', at(14, 25)), 'in Hawaii (return at 15:28)');
  assert.equal(statusText({ traveling: false, abroad: true, name: 'Japan', code: 'jap' }, 'airstrip', at(14, 25)), 'in Japan (return at 16:55)');
  assert.equal(statusText({ traveling: false, abroad: false, name: '' }, 'wlt', at(14, 25)), 'in Torn');
  assert.equal(statusText(null, 'wlt', at(14, 25)), '');
});

// REQ-007 #3, #4 (and REQ-005 #3, #4): the line goes after the last row whose BUY is not later than the time.
test('lineIndex places the line by BUY time, before every row when no BUY is earlier', () => {
  const rows = [
    { buyAt: at(14, 16) },
    { buyAt: at(15, 29) },
    { buyAt: at(16, 42) },
    { buyAt: at(17, 51) },
  ];
  assert.equal(lineIndex(rows, at(16, 45)), 3);
  assert.equal(lineIndex(rows, at(16, 42)), 3);
  assert.equal(lineIndex(rows, at(13, 0)), 0);
  assert.equal(lineIndex(rows, null), -1);
});

// REQ-007 #6: BACK turns purple when OC is ready from LEAVE (included) until BACK (excluded).
test('inFlight is true from LEAVE up to, but not including, BACK', () => {
  const t = trip('jap', 206, at(14, 40), at(18, 29));
  assert.equal(inFlight(t, at(16, 45)), true);
  assert.equal(inFlight(t, at(14, 40)), true);
  assert.equal(inFlight(t, at(18, 29)), false);
  assert.equal(inFlight(t, at(14, 39)), false);
  assert.equal(inFlight(t, null), false);
});

// REQ-004 #7, #8, #9: a selected trip turns blue with both DMs, red after a failed set or with one DM only, plain otherwise.
test('dmTone colours the row by the DM state of a selected trip', () => {
  assert.equal(dmTone(2, false), 'dm-on');
  assert.equal(dmTone(2, true), 'dm-on');
  assert.equal(dmTone(1, false), 'dm-failed');
  assert.equal(dmTone(0, true), 'dm-failed');
  assert.equal(dmTone(0, false), '');
});

// REQ-008 #1, #2, #3: each task title starts with its own clock time, only the leave task names the country, the task is due at the trip's LEAVE or restock time, and it sets no reminder.
test('tickTickTasks titles the leave task with time and country, the restock task with time, and pins them to LEAVE and restock', () => {
  const leaveAt = new Date(2026, 11, 4, 12, 34, 12, 500).getTime() + 0.9;
  const restockAt = new Date(2026, 11, 4, 14, 30).getTime();
  const t = { country: 'jap', departAt: leaveAt, restockAt };
  const [leave, restock] = tickTickTasks(t, 'Asia/Taipei', restockAt, { country: 'jap', itemId: 206, restockAt, intervalMin: 147.2 });
  const instant = (s) => {
    assert.match(s, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\+0000$/);
    return Date.parse(s.replace('+0000', 'Z'));
  };
  assert.equal(leave.title, '12:34 Torn Japan');
  assert.equal(restock.title, '14:30 Torn restock');
  assert.equal(instant(leave.dueDate), new Date(2026, 11, 4, 12, 34, 12).getTime());
  assert.equal(leave.startDate, leave.dueDate);
  assert.equal(instant(restock.dueDate), restockAt);
  assert.equal('reminders' in leave, false);
  assert.equal('reminders' in restock, false);
  assert.equal(leave.isAllDay, false);
  assert.equal(leave.timeZone, 'Asia/Taipei');
  assert.equal(tickTickTasks({ ...t, country: 'uni' }, 'UTC', restockAt, {})[0].title, '12:34 Torn United Kingdom');
});

// REQ-008 #1, #4: each task carries the trip's key in its content, not its title, so another browser can find it to delete it.
test('tickTickTasks puts the trip key in the content and taskKeyFrom reads it back', () => {
  const key = { country: 'jap', itemId: 206, restockAt: at(21, 39), intervalMin: 147.2 };
  const [leave, restock] = tickTickTasks({ country: 'jap', departAt: at(19, 37) }, 'UTC', at(21, 39), key);
  assert.deepEqual(taskKeyFrom(leave.content), { kind: 'leave', ...key });
  assert.deepEqual(taskKeyFrom(restock.content), { kind: 'restock', ...key });
  assert.doesNotMatch(leave.title, /206/);
  assert.equal(taskKeyFrom('家庭吃飯'), null);
  assert.equal(taskKeyFrom(null), null);
  assert.equal(taskKeyFrom('tiPriority {broken'), null);
});

// REQ-008 #1, #3: the first row with nothing to buy, or without a restock ahead, gets the leave task only; with an item restocking later, the restock task is at that time.
test('tickTickTasks leaves out the restock task without a restock time', () => {
  const first = { id: 'uni:0:now', country: 'uni', itemId: null, units: 0, departAt: at(13, 0), nextRestockAt: null };
  const tasks = tickTickTasks(first, 'UTC', taskRestockAt(first, at(13, 0)), { country: 'uni', itemId: null, departAt: at(13, 0) });
  assert.deepEqual(tasks.map((x) => x.title), ['13:00 Torn United Kingdom']);
  const heather = { ...first, id: 'uni:267:now', itemId: 267, units: 28, nextRestockAt: at(17, 9) };
  assert.equal(taskRestockAt(heather, at(13, 0)), at(17, 9));
  assert.equal(taskRestockAt({ ...heather, nextRestockAt: at(12, 50) }, at(13, 0)), null);
  assert.equal(taskRestockAt({ id: 'jap:206:3', country: 'jap', restockAt: at(21, 39) }, at(13, 0)), at(21, 39));
});

// REQ-008 #4: unchecking deletes the tasks of the same flight only: a first row by its departure at check time, any other flight by its restock cycle.
test('sameTaskKey matches the first row by departure and other flights by restock cycle', () => {
  const firstKey = { country: 'uni', itemId: 267, departAt: at(13, 0) };
  assert.equal(sameTaskKey({ kind: 'leave', ...firstKey }, firstKey), true);
  assert.equal(sameTaskKey({ kind: 'leave', ...firstKey, departAt: at(17, 40) }, firstKey), false);
  const jpnKey = { country: 'jap', itemId: 206, restockAt: at(21, 39), intervalMin: 147.2 };
  assert.equal(sameTaskKey({ kind: 'restock', ...jpnKey, restockAt: at(21, 45) }, jpnKey), true);
  assert.equal(sameTaskKey({ kind: 'restock', ...jpnKey, restockAt: at(23, 52) }, jpnKey), false);
  assert.equal(sameTaskKey({ kind: 'restock', ...jpnKey, itemId: 205 }, jpnKey), false);
  assert.equal(sameTaskKey(null, jpnKey), false);
});

// Prices seen on torn-intel: UK and Japan shop prices, Torn bazaar prices.
const market = {
  bazaar: { 206: 815000, 205: 1781, 196: 10000, 1246: 11000, 267: 35000, 268: 31300, 221: 12500 },
  shop: {
    uni: [
      { itemId: 268, itemName: 'Red Fox Plushie', cost: 1000, quantity: 0, drainPerMin: 76.7 },
      { itemId: 267, itemName: 'Heather', cost: 5000, quantity: 7653, drainPerMin: 24.8 },
      { itemId: 1246, itemName: 'Inkwell', cost: 380, quantity: 82, drainPerMin: 0.53 },
      { itemId: 221, itemName: 'Stick Grenade', cost: 8000, quantity: 44, drainPerMin: 0.13 },
    ],
  },
  blackMarket: {
    uni: [{ itemId: 206, cost: 858986 }, { itemId: 196, cost: 10396 }],
    jap: [{ itemId: 206, cost: 700302 }, { itemId: 205, cost: 5550 }],
    arg: [{ itemId: 196, cost: 9000 }],
  },
};
const ukPins = [267, 268, 1246].map((itemId) => ({ country: 'uni', itemId }));
const flight = (country, itemId, unitCost, units, extra = {}) => ({
  id: `${country}:${itemId}:0`, country, itemId, units, cashRequired: unitCost * units, profit: 1, expectedProfit: 1, expectedUnits: units, ...extra,
});

// REQ-009 #1, #2, #3: Japan Xanax earns bazaar minus shop price per bought unit, plus Vicodin, Japan's best Black Market sale, per carried unit.
test('withEarnings adds the buy earning at bazaar price and the best Black Market sell earning', () => {
  const t = withEarnings(flight('jap', 206, 700302, 28), market, 28);
  assert.equal(t.profit, (815000 - 700302) * 28 + (5550 - 1781) * 28);
  assert.equal(t.profit, 3211544 + 105532);
  assert.equal(t.expectedProfit, t.profit);
});

// REQ-009 #3: a UK trip carries Xanax out, whatever it buys there.
test('withEarnings adds the Xanax sale to a UK trip that buys another item', () => {
  const t = withEarnings(flight('uni', 1246, 380, 28, { id: 'uni:1246:now' }), market, 28);
  assert.equal(t.profit, (11000 - 380) * 28 + 1231608);
});

// REQ-009 #3: the sell earning follows the trip's carry, the bought units only drive the buy earning.
test('withEarnings sells the carried amount even when fewer units are bought', () => {
  const t = withEarnings(flight('uni', 1246, 380, 10, { expectedUnits: 6 }), market, 56);
  assert.equal(t.profit, (11000 - 380) * 10 + (858986 - 815000) * 56);
  assert.equal(t.expectedProfit, (11000 - 380) * 6 + (858986 - 815000) * 56);
});

// REQ-009 #3: with no Black Market item above its bazaar price, the trip carries nothing out.
test('withEarnings leaves out the sell earning when no Black Market item pays more than bazaar', () => {
  const t = withEarnings(flight('arg', 1246, 380, 28), market, 28);
  assert.equal(t.profit, (11000 - 380) * 28);
  assert.equal(withEarnings(flight('haw', 1246, 380, 28), market, 28).profit, (11000 - 380) * 28);
});

// REQ-009 #1: the site's own price setting is not used once the bazaar price is known.
test('withEarnings replaces the site profit with the bazaar-based profit', () => {
  const t = withEarnings(flight('arg', 1246, 380, 28, { profit: 999, expectedProfit: 999 }), market, 28);
  assert.equal(t.profit, (11000 - 380) * 28);
  assert.equal(t.expectedProfit, (11000 - 380) * 28);
});

// REQ-009 #5: a fixed Xanax price replaces the bazaar price on the buy side, the sell side and the footer; without one, bazaar stays.
test('withXanaxPrice makes every calculation use the fixed Xanax price', () => {
  const fixed = withXanaxPrice(market, 810000);
  assert.equal(withEarnings(flight('jap', 206, 700302, 28), fixed, 28).profit, 3071544 + (5550 - 1781) * 28);
  assert.equal(withEarnings(flight('uni', 1246, 380, 28), fixed, 28).profit, (11000 - 380) * 28 + 1371608);
  assert.equal(footerText(1, 2.5e6, fixed), '1 selected · +$2.5m (with Xanax $810,000)');
  assert.equal(market.bazaar[206], 815000);
  assert.equal(withXanaxPrice(market, null), market);
  assert.equal(withXanaxPrice(null, 810000), null);
});

// REQ-009 #1: with the site price at 830,000, CAN Xanax at 842,181 loses money for the site; pinned, it still reaches the panel, which decides by its own profit.
test('withLossSources keeps pinned items the site drops as unprofitable', () => {
  // Same drop rules as the site: no price first, then profit unless the objective is stockUp.
  const build = (live, { objective }) => {
    const sources = [];
    const rejections = [];
    for (const { yataCode: country, items } of live.countries) {
      for (const { itemId, profitPerItem } of items) {
        if (profitPerItem === null) rejections.push({ country, itemId, reason: 'no-price' });
        else if (objective !== 'stockUp' && profitPerItem <= 0) rejections.push({ country, itemId, reason: 'unprofitable' });
        else sources.push({ country, itemId, profitPerItem });
      }
    }
    return { sources, rejections };
  };
  const live = {
    countries: [
      { yataCode: 'can', items: [{ itemId: 206, profitPerItem: -12181 }, { itemId: 261, profitPerItem: 6964 }, { itemId: 198, profitPerItem: -4571 }] },
      { yataCode: 'uni', items: [{ itemId: 206, profitPerItem: -79780 }, { itemId: 268, profitPerItem: null }] },
    ],
  };
  const pins = [{ country: 'can', itemId: 206 }, { country: 'can', itemId: 261 }, { country: 'uni', itemId: 268 }];
  const built = withLossSources(build, live, { objective: 'profit' }, pins);
  assert.deepEqual(built.sources, [
    { country: 'can', itemId: 261, profitPerItem: 6964 },
    { country: 'can', itemId: 206, profitPerItem: -12181 },
  ]);
  assert.deepEqual(built.rejections, [
    { country: 'can', itemId: 198, reason: 'unprofitable' },
    { country: 'uni', itemId: 206, reason: 'unprofitable' },
    { country: 'uni', itemId: 268, reason: 'no-price' },
  ]);
});

// REQ-009 #5: the typed price is saved as a number; an empty input clears the fixed price.
test('xanaxPriceFrom reads the typed price and clears on empty input', () => {
  assert.equal(xanaxPriceFrom('810000'), 810000);
  assert.equal(xanaxPriceFrom('$810,000'), 810000);
  assert.equal(xanaxPriceFrom(''), null);
  assert.equal(xanaxPriceFrom('  '), null);
});

// REQ-008 #5: with a key saved, only a wrong-key failure shows the API button; with no key, it shows so a key can be entered.
test('showApiButton shows the button only for a wrong key or no key', () => {
  assert.equal(showApiButton(true, true), true);
  assert.equal(showApiButton(true, false), false);
  assert.equal(showApiButton(false, false), true);
});

// REQ-008 #5: TickTick's 401 invalid_token marks the key wrong, a success clears it, a 5xx keeps what was there.
test('keyBadAfter records a wrong key only on 401', () => {
  assert.equal(keyBadAfter(401, false), true);
  assert.equal(keyBadAfter(200, true), false);
  assert.equal(keyBadAfter(500, false), false);
  assert.equal(keyBadAfter(503, true), true);
});

test('withEarnings keeps the site buy profit for an item without a bazaar price, and the trip as is before prices load', () => {
  const c = flight('uni', 999, 500, 28, { profit: 50000, expectedProfit: 40000 });
  assert.equal(withEarnings(c, market, 28).profit, 50000 + 1231608);
  assert.equal(withEarnings(c, market, 28).expectedProfit, 40000 + 1231608);
  assert.equal(withEarnings(c, null, 28), c);
});

// REQ-009 #3: the pick is the highest positive gain among Black Market items with a bazaar price.
test('sellPick takes the Black Market item paying most above bazaar, or none', () => {
  assert.deepEqual(sellPick(market, 'uni'), { itemId: 206, gain: 43986 });
  assert.deepEqual(sellPick(market, 'jap'), { itemId: 205, gain: 3769 });
  assert.equal(sellPick(market, 'arg'), null);
  assert.equal(sellPick(market, 'haw'), null);
});

// REQ-009 #3: only Black Market items count as sellable; prices come from torn-intel's bazaar, live and shops responses.
test('marketFrom keeps bazaar prices and the Black Market shop prices per country', () => {
  const m = marketFrom(
    { prices: { 206: { market: 830504, bazaar: 815000 }, 384: { market: 73265, bazaar: null } } },
    {
      countries: [
        {
          yataCode: 'uni',
          items: [
            { itemId: 206, itemName: 'Xanax', cost: 858986, quantity: 3819, currentDrainRatePerMin: 2.1, consumptionRatePerMin: 3.4 },
            { itemId: 266, itemName: 'Nessie Plushie', cost: 200, quantity: 0, currentDrainRatePerMin: null, consumptionRatePerMin: 58.8, restockAt: '2026-12-22T05:52:49.500Z', avgRestockQty: 2473, intervalAvgMin: 58.01571 },
          ],
        },
      ],
    },
    { blackMarket: ['uni:206', 'jap:206'] },
  );
  assert.deepEqual(m.bazaar, { 206: 815000 });
  assert.deepEqual(m.blackMarket, { uni: [{ itemId: 206, cost: 858986 }] });
  assert.deepEqual(m.shop.uni.map((i) => [i.itemName, i.quantity, i.drainPerMin, i.restockAt]), [['Xanax', 3819, 2.1, null], ['Nessie Plushie', 0, 58.8, Date.parse('2026-12-22T05:52:49.500Z')]]);
  assert.deepEqual(m.shop.uni.map((i) => [i.restockQty, i.restockIntervalMin]), [[0, null], [2473, 58.01571]]);
});

// REQ-002 #9, #19: the first row comes first; every other row, whatever the site calls it, follows LEAVE, then BACK.
test('byListOrder puts the first row first and orders the rest by LEAVE, then BACK', () => {
  const rows = [
    { ...trip('jap', 206, at(11, 0), at(14, 30)), id: 'jap:206:now' },
    { ...trip('uni', 1246, at(11, 59), at(14, 31)), id: 'uni:1246:now' },
    { ...trip('haw', 1485, at(11, 0), at(13, 10)), id: 'haw:1485:2' },
    { ...trip('uni', 1246, at(9, 0), at(11, 30)), id: 'uni:1246:0' },
  ];
  assert.deepEqual(rows.sort(byListOrder).map((r) => r.id), ['uni:1246:now', 'uni:1246:0', 'haw:1485:2', 'jap:206:now']);
});

// REQ-002 #19: only the first row shows NOW in LEAVE, and only once its departure time has come.
test('leaveText shows NOW for the first row leaving now and the clock time otherwise', () => {
  assert.equal(leaveText({ id: 'uni:1246:now', country: 'uni', departAt: at(11, 59) }, at(11, 59)), 'NOW');
  assert.equal(leaveText({ id: 'jap:1333:now', country: 'jap', departAt: at(11, 59) }, at(11, 59)), '11:59');
  assert.equal(leaveText({ id: 'uni:1246:1', country: 'uni', departAt: at(18, 13) }, at(11, 59)), '18:13');
});

// REQ-002 #8: the first row shows its landing time in BUY, or N/A with nothing to buy; other rows show their BUY time.
test('buyText shows N/A only for the first row with nothing to buy', () => {
  assert.equal(buyText({ id: 'uni:267:now', country: 'uni', units: 28, buyAt: at(13, 50) }), '13:50');
  assert.equal(buyText({ id: 'uni:0:now', country: 'uni', units: 0, buyAt: at(13, 50) }), 'N/A');
  assert.equal(buyText({ id: 'jap:206:3', country: 'jap', units: 28, buyAt: at(21, 39) }), '21:39');
});

// REQ-002 #19: in flight to the UK at 15:49, the earliest departure back in Torn is 18:05, so LEAVE shows 18:05 instead of NOW.
test('leaveText shows the earliest departure time while the first row cannot leave yet', () => {
  assert.equal(leaveText({ id: 'uni:267:now', country: 'uni', departAt: at(18, 5) }, at(15, 49)), '18:05');
});

// REQ-002 #19: at 04:05 inside a 01:00-06:00 sleep window the site rejects leaving now as afk-departure; the first row still shows, other rows do not.
test('canFly lets only the first row through the sleep-window reasons', () => {
  const first = { ...trip('uni', 267, at(4, 5), at(6, 37)), id: 'uni:267:now' };
  const other = { ...trip('uni', 268, at(4, 5), at(6, 42)), id: 'uni:268:0' };
  const siteNow = { ...trip('jap', 206, at(4, 5), at(7, 40)), id: 'jap:206:now' };
  assert.equal(canFly(first, 'afk-departure'), true);
  assert.equal(canFly(first, 'afk-purchase'), true);
  assert.equal(canFly(first, 'cash-cap'), false);
  assert.equal(canFly(first, undefined), true);
  assert.equal(canFly(other, 'afk-departure'), false);
  assert.equal(canFly(siteNow, 'afk-departure'), false);
  assert.equal(canFly(other, undefined), true);
});

// REQ-002 #19: the UK NOW trip exists without any site immediate flight; it buys the pinned UK item with the best buy earning.
test('ukNowTrip buys the best UK item and adds the Xanax sale', () => {
  const t = ukNowTrip(market, at(12, 34), 4560e3, 28, 'wlt', at(12, 34), ukPins);
  assert.equal(t.id, 'uni:267:now');
  assert.equal(t.itemName, 'Heather');
  assert.equal(t.units, 28);
  assert.equal(t.profit, (35000 - 5000) * 28 + (858986 - 815000) * 28);
  assert.equal([t.departAt, t.buyAt, t.returnAt].map((ms) => new Date(ms).toTimeString().slice(0, 5)).join(' '), '12:34 13:50 15:06');
  assert.equal(leaveText(t, at(12, 34)), 'NOW');
});

// REQ-008 #3: the first row's restock task uses the bought item's next restock time from torn-intel's live stock.
test('ukNowTrip carries the bought item restock time', () => {
  const restocking = { ...market, shop: { uni: market.shop.uni.map((i) => (i.itemId === 267 ? { ...i, restockAt: at(17, 9) } : i)) } };
  assert.equal(ukNowTrip(restocking, at(12, 34), 4560e3, 28, 'wlt', at(12, 34), ukPins).nextRestockAt, at(17, 9));
  assert.equal(ukNowTrip(market, at(12, 34), 4560e3, 28, 'wlt', at(12, 34), ukPins).nextRestockAt, null);
});

// REQ-002 #19: only items still on the shelf at arrival count; Heather in stock now but drained within the 76-minute flight loses to Inkwell.
test('ukNowTrip skips an item that sells out before arrival and buys only what is left', () => {
  const drained = {
    ...market,
    shop: {
      uni: [
        { itemId: 267, itemName: 'Heather', cost: 5000, quantity: 1500, drainPerMin: 41.5 },
        { itemId: 1246, itemName: 'Inkwell', cost: 380, quantity: 40, drainPerMin: 0.5 },
      ],
    },
  };
  const t = ukNowTrip(drained, at(12, 0), 4560e3, 28, 'wlt', at(12, 0), ukPins);
  assert.equal(t.itemName, 'Inkwell');
  assert.equal(t.units, 2);
  assert.equal(t.profit, (11000 - 380) * 2 + (858986 - 815000) * 28);
});

// REQ-002 #19: leaving later, the shelf keeps draining until arrival; Heather lasts a 76-minute flight from now but not a 2h16m wait plus the flight.
test('ukNowTrip counts the drain from now until arrival when the flight leaves later', () => {
  const slow = {
    ...market,
    shop: {
      uni: [
        { itemId: 267, itemName: 'Heather', cost: 5000, quantity: 5000, drainPerMin: 30 },
        { itemId: 1246, itemName: 'Inkwell', cost: 380, quantity: 400, drainPerMin: 0.5 },
      ],
    },
  };
  assert.equal(ukNowTrip(slow, at(15, 49), 4560e3, 28, 'wlt', at(15, 49), ukPins).itemName, 'Heather');
  const later = ukNowTrip(slow, at(18, 5), 4560e3, 28, 'wlt', at(15, 49), ukPins);
  assert.equal(later.itemName, 'Inkwell');
  assert.equal(later.departAt, at(18, 5));
});

// REQ-002 #19: with nothing left to buy at arrival, the NOW row still exists and carries Xanax out.
test('ukNowTrip keeps the NOW row with the sell earning only when nothing is left to buy', () => {
  const empty = { ...market, shop: { uni: [{ itemId: 268, itemName: 'Red Fox Plushie', cost: 1000, quantity: 0, drainPerMin: 76.7 }] } };
  const t = ukNowTrip(empty, at(12, 0), 4560e3, 28, 'wlt', at(12, 0), ukPins);
  assert.equal(t.units, 0);
  assert.equal(t.profit, (858986 - 815000) * 28);
  assert.equal(leaveText(t, at(12, 0)), 'NOW');
});

// Rows seen on torn-intel: UK NOW 846k/h, a UK Heather restock trip at the same rate, JPN 839k/h, HAW 645k/h.
const nowRow = { ...trip('uni', 267, at(12, 0), at(14, 30), 2115000), id: 'uni:267:now' };
const ukHeather = { ...trip('uni', 267, at(15, 16), at(17, 46), 2115000), id: 'uni:267:1' };
const jpn = { ...trip('jap', 206, at(13, 32), at(17, 21), 3202000), id: 'jap:206:0' };
const haw = { ...trip('haw', 1485, at(13, 31), at(15, 37), 1354500), id: 'haw:1485:0' };
const ids = (rows) => rows.map((c) => c.id);

// REQ-002 #20: the hide standard is a full carry of Xanax sold in the UK over the UK round trip, at the price in use; no buy earning counts.
test('ukXanaxPerHour is the Xanax sell earning per UK round-trip hour', () => {
  const hours = (2 * 4560) / 3600;
  assert.equal(ukXanaxPerHour(market, 4560e3, 28), ((858986 - 815000) * 28) / hours);
  assert.equal(ukXanaxPerHour(withXanaxPrice(market, 810000), 4560e3, 28), ((858986 - 810000) * 28) / hours);
  assert.equal(ukXanaxPerHour({ ...market, blackMarket: {} }, 4560e3, 28), 0);
});

// REQ-002 #20: with hiding on, only rows under the standard drop out; HAW at 645k/h stays although it earns less than the first row.
const can = { ...trip('can', 206, at(13, 0), at(13, 38), 298000), id: 'can:206:1' };
const minPerHour = () => 521000;
test('shownRows hides rows earning less per hour than selling only Xanax in the UK', () => {
  const view = { feasible: [nowRow, can, haw, jpn, ukHeather], chosen: [], periodEnd: null, minPerHour };
  assert.deepEqual(ids(shownRows(view, true)), ['uni:267:now', 'haw:1485:0', 'jap:206:0', 'uni:267:1']);
});

// REQ-002 #20: a UK trip that only sells Xanax earns exactly the standard, so it stays listed.
test('shownRows keeps a UK trip that only sells Xanax', () => {
  const sellOnly = ukNowTrip({ ...market, shop: { uni: [] } }, at(12, 0), 4560e3, 28, 'wlt', at(12, 0), ukPins);
  const view = { feasible: [sellOnly], chosen: [], periodEnd: null, minPerHour: () => ukXanaxPerHour(market, 4560e3, 28) };
  assert.deepEqual(ids(shownRows(view, true)), [sellOnly.id]);
});

// REQ-002 #20: a checked row stays listed even under the standard, so it can still be unchecked and its DMs cancelled.
test('shownRows keeps a checked row under the hide standard', () => {
  const view = { feasible: [nowRow, can, haw], chosen: [can], periodEnd: null, minPerHour };
  assert.deepEqual(ids(shownRows(view, true)), ['uni:267:now', 'can:206:1', 'haw:1485:0']);
});

// REQ-002 #21 and #9, #13: with hiding off every profitable row in the period is listed; loss-making and out-of-period rows never are.
test('shownRows lists every profitable in-period row when hiding is off', () => {
  const loss = { ...trip('can', 206, at(13, 0), at(14, 0), -5000), id: 'can:206:0' };
  const late = { ...trip('jap', 206, at(23, 30), at(3, 0), 3202000), id: 'jap:206:3' };
  const view = { feasible: [nowRow, haw, jpn, loss, late], chosen: [], periodEnd: at(23, 0) };
  assert.deepEqual(ids(shownRows(view, false)), ['uni:267:now', 'haw:1485:0', 'jap:206:0']);
});

// REQ-002 #19: the first row buys only UK pinned items; an unpinned item still in stock (Ketamine) is not bought when every pinned item sells out before arrival.
test('ukNowTrip buys only pinned UK items', () => {
  const ketamine = {
    ...market,
    bazaar: { ...market.bazaar, 266: 29300, 198: 55000 },
    shop: {
      uni: [
        { itemId: 266, itemName: 'Nessie Plushie', cost: 200, quantity: 1990, drainPerMin: 44.5 },
        { itemId: 267, itemName: 'Heather', cost: 5000, quantity: 3741, drainPerMin: 22.5 },
        { itemId: 268, itemName: 'Red Fox Plushie', cost: 1000, quantity: 1337, drainPerMin: 53.3 },
        { itemId: 198, itemName: 'Ketamine', cost: 53168, quantity: 959, drainPerMin: 2.4 },
      ],
    },
  };
  const pinned = [266, 267, 268].map((itemId) => ({ country: 'uni', itemId }));
  const t = ukNowTrip(ketamine, at(16, 35), 4560e3, 28, 'wlt', at(14, 13), pinned);
  assert.equal(t.units, 0);
  assert.equal(t.itemId, null);
  assert.equal(buyText(t), 'N/A');
  assert.equal(t.profit, (858986 - 815000) * 28);
  assert.equal(ukNowTrip(ketamine, at(16, 35), 4560e3, 28, 'wlt', at(14, 13), [...pinned, { country: 'uni', itemId: 198 }]).itemName, 'Ketamine');
  assert.equal(ukNowTrip(ketamine, at(16, 35), 4560e3, 28, 'wlt', at(14, 13), [{ country: 'jap', itemId: 198 }]).units, 0);
});

// REQ-002 #19: restocks before arrival refill the shelf; at 14:28, leaving 16:35 and landing 17:51, every pinned item is drained now but restocked before landing.
test('ukNowTrip counts restocks before arrival', () => {
  const live = {
    ...market,
    bazaar: { ...market.bazaar, 266: 29300 },
    shop: {
      uni: [
        { itemId: 266, itemName: 'Nessie Plushie', cost: 200, quantity: 1583, drainPerMin: 44.9, restockAt: at(15, 19), restockQty: 2473, restockIntervalMin: 58 },
        { itemId: 267, itemName: 'Heather', cost: 5000, quantity: 3617, drainPerMin: 22.8, restockAt: at(17, 9), restockQty: 9984, restockIntervalMin: 396 },
        { itemId: 268, itemName: 'Red Fox Plushie', cost: 1000, quantity: 816, drainPerMin: 52.7, restockAt: at(15, 6), restockQty: 2403, restockIntervalMin: 60.9 },
      ],
    },
  };
  const pinned = [266, 267, 268].map((itemId) => ({ country: 'uni', itemId }));
  const t = ukNowTrip(live, at(16, 35), 4560e3, 28, 'wlt', at(14, 28), pinned);
  assert.equal(t.itemName, 'Red Fox Plushie');
  assert.equal(t.units, 28);
  const noRestock = { ...live, shop: { uni: live.shop.uni.map((i) => ({ ...i, restockQty: 0 })) } };
  assert.equal(ukNowTrip(noRestock, at(16, 35), 4560e3, 28, 'wlt', at(14, 28), pinned).units, 0);
});

// REQ-002 #19: a restock adds to what is left and repeats every interval; only restocks after now and up to arrival count.
test('ukNowTrip adds each restock after now and up to arrival', () => {
  const one = (restockAt) => ({ ...market, shop: { uni: [{ itemId: 267, itemName: 'Heather', cost: 5000, quantity: 100, drainPerMin: 1, restockAt, restockQty: 500, restockIntervalMin: 60 }] } });
  const pinned = [{ country: 'uni', itemId: 267 }];
  const units = (restockAt, departAt) => ukNowTrip(one(restockAt), departAt, 4560e3, 5000, 'wlt', at(12, 0), pinned).units;
  // restocks at 13:00 and 14:00, landing 14:30: 100 - 60 + 500 - 60 + 500 - 30
  assert.equal(units(at(13, 0), at(13, 14)), 950);
  // a restock time already past at 11:50 is skipped; the next ones at 12:50 and 13:50 count
  assert.equal(units(at(11, 50), at(13, 14)), 100 - 50 + 500 - 60 + 500 - 40);
  // the first restock after landing adds nothing: 100 units drain out in 150 minutes
  assert.equal(units(at(14, 31), at(13, 14)), 0);
});

// REQ-002 #19: leaving at 13:00 with a 76-minute flight comes back at 15:32; the first row waits only for a Xanax time from LEAVE up to BACK.
test('ukDepartAt waits for the Xanax time only when it falls inside the trip', () => {
  const flight = 4560e3;
  assert.equal(ukDepartAt(at(13, 0), at(13, 40), flight), at(13, 40));
  assert.equal(ukDepartAt(at(13, 0), at(15, 31), flight), at(15, 31));
  assert.equal(ukDepartAt(at(13, 0), at(15, 32), flight), at(13, 0));
  assert.equal(ukDepartAt(at(13, 0), at(18, 0), flight), at(13, 0));
  assert.equal(ukDepartAt(at(18, 5), at(17, 30), flight), at(18, 5));
  assert.equal(ukDepartAt(at(13, 0), null, flight), at(13, 0));
  const wait = ukNowTrip(market, ukDepartAt(at(13, 0), at(13, 40), flight), flight, 28, 'wlt', at(13, 0), ukPins);
  assert.equal(leaveText(wait, at(13, 0)), '13:40');
  const go = ukNowTrip(market, ukDepartAt(at(13, 0), at(18, 0), flight), flight, 28, 'wlt', at(13, 0), ukPins);
  assert.equal(leaveText(go, at(13, 0)), 'NOW');
});

// REQ-002 #9: a flight in the site plan is listed even when it loses money, fails a site limit check, or leaves after the period; once unchecked, the same rules as any row apply.
test('shownRows always lists flights in the site plan', () => {
  const loss = { ...trip('can', 206, at(13, 0), at(14, 0), -5000), id: 'can:206:0' };
  const late = { ...trip('jap', 206, at(23, 30), at(3, 0), 3202000), id: 'jap:206:3' };
  const planned = { feasible: [nowRow, loss, late], chosen: [loss, late], fixed: [loss, late], periodEnd: at(23, 0) };
  assert.deepEqual(ids(shownRows(planned, false)), ['uni:267:now', 'can:206:0', 'jap:206:3']);
  const unchecked = { feasible: [nowRow, loss, late], chosen: [], fixed: [], periodEnd: at(23, 0) };
  assert.deepEqual(ids(shownRows(unchecked, false)), ['uni:267:now']);
});

// REQ-005 #7: the Xanax time counts from LEAVE (included) up to BUY (excluded).
test('xanaxBeforeBuy covers LEAVE up to, but not including, BUY', () => {
  const c = { departAt: at(13, 32), buyAt: at(15, 26) };
  assert.equal(xanaxBeforeBuy(c, at(13, 32)), true);
  assert.equal(xanaxBeforeBuy(c, at(15, 0)), true);
  assert.equal(xanaxBeforeBuy(c, at(15, 26)), false);
  assert.equal(xanaxBeforeBuy(c, at(13, 31)), false);
  assert.equal(xanaxBeforeBuy(c, null), false);
});

// Xanax at 13:40: the first row waits for it, JPN leaves 13:32 and buys 15:26, HAW buys at 13:40.
const firstX = { id: 'uni:267:now', country: 'uni', itemId: 267, departAt: at(13, 40), buyAt: at(14, 56), returnAt: at(16, 12), profit: 2115000 };
const jpnX = { id: 'jap:206:0', country: 'jap', itemId: 206, departAt: at(13, 32), buyAt: at(15, 26), returnAt: at(17, 21), profit: 3202000 };
const hawX = { id: 'haw:1485:0', country: 'haw', itemId: 1485, departAt: at(11, 34), buyAt: at(13, 40), returnAt: at(15, 46), profit: 1354500 };

// REQ-005 #7: an unchecked row with the Xanax time between LEAVE and BUY drops out; the first row and a row whose BUY is the Xanax time stay.
test('shownRows hides an unchecked row with the Xanax time between LEAVE and BUY', () => {
  const view = { feasible: [firstX, hawX, jpnX], chosen: [], periodEnd: null };
  assert.deepEqual(ids(shownRows(view, false, at(13, 40))), ['uni:267:now', 'haw:1485:0']);
  assert.deepEqual(ids(shownRows(view, false, null)), ['uni:267:now', 'haw:1485:0', 'jap:206:0']);
});

// REQ-005 #7: a checked row stays listed with the Xanax time between LEAVE and BUY, so it can still be unchecked.
test('shownRows keeps a checked row with the Xanax time between LEAVE and BUY', () => {
  const view = { feasible: [firstX, hawX, jpnX], chosen: [jpnX], periodEnd: null };
  assert.deepEqual(ids(shownRows(view, false, at(13, 40))), ['uni:267:now', 'haw:1485:0', 'jap:206:0']);
});

// REQ-002 #19: the first row is not bound by the sleep window; waiting for Xanax at 23:30 past a 23:00 sleep start, it still shows.
test('shownRows keeps the first row after the period end', () => {
  const late = { ...firstX, departAt: at(23, 30), buyAt: at(23, 59), returnAt: at(23, 59) + 4560e3 };
  const other = { ...jpnX, id: 'jap:206:3', departAt: at(23, 10), buyAt: at(23, 50), returnAt: at(23, 59) };
  const view = { feasible: [late, other], chosen: [], periodEnd: at(23, 0) };
  assert.deepEqual(ids(shownRows(view, false, null)), ['uni:267:now']);
});

// The site stores plan slots as [country, itemId, restockAt, intervalMin], as seen in dp_added_trips on torn-intel.
const sharkSlot = ['haw', 1485, at(13, 47), 96.963722];
const sharkTrip = { id: 'haw:1485:1', country: 'haw', itemId: 1485, restockAt: at(13, 50), intervalMin: 96.963722 };

// REQ-003 #3: checking adds the trip's slot once; the same restock cycle within half the interval counts as the same slot.
test('withSlot adds the trip slot once, replacing the same restock cycle', () => {
  const added = withSlot([['jap', 206, at(17, 11), 147.2]], sharkTrip, true);
  assert.deepEqual(added, [['jap', 206, at(17, 11), 147.2], ['haw', 1485, at(13, 50), 96.963722]]);
  assert.deepEqual(withSlot([sharkSlot], sharkTrip, true), [['haw', 1485, at(13, 50), 96.963722]]);
  assert.deepEqual(withSlot(null, sharkTrip, true), [['haw', 1485, at(13, 50), 96.963722]]);
});

// REQ-003 #4: unchecking drops the trip's slot only; another cycle of the same item and other items stay.
test('withSlot removes only the slot of the same restock cycle', () => {
  const nextCycle = ['haw', 1485, at(15, 24), 96.963722];
  const jap = ['jap', 206, at(17, 11), 147.2];
  assert.deepEqual(withSlot([sharkSlot, nextCycle, jap], sharkTrip, false), [nextCycle, jap]);
});

// REQ-003 #5: a first-row check holds for that flight only, until it would be back; the next first row after that is unchecked.
// Only the first row is checked on the page; every other row goes to the site plan, whatever the site calls it.
test('firstRowChecked keeps a first-row check until the checked flight would be back', () => {
  const checked = { itemId: 267, departAt: at(13, 0), returnAt: at(15, 32) };
  const first = (leave) => ({ id: 'uni:267:now', country: 'uni', itemId: 267, departAt: leave });
  assert.equal(firstRowChecked(checked, first(at(13, 0))), true);
  assert.equal(firstRowChecked(checked, first(at(13, 40))), true);
  assert.equal(firstRowChecked(checked, { ...first(at(14, 0)), id: 'uni:1246:now', itemId: 1246 }), true);
  assert.equal(firstRowChecked(checked, first(at(15, 32))), false);
  assert.equal(firstRowChecked(checked, first(at(17, 40))), false);
  assert.equal(firstRowChecked(null, first(at(13, 0))), false);
  assert.equal(firstRowChecked(checked, { id: 'haw:1485:now', country: 'haw', itemId: 1485, departAt: at(13, 0) }), false);
});

// REQ-002 #9: the Dial's kept-free windows are not a site limit, so they do not hide flights; other busy windows stay.
test('withoutKeptFree drops only the kept-free windows', () => {
  const keptFree = { startAt: at(15, 9), endAt: at(18, 58) };
  const away = { startAt: at(9, 0), endAt: at(10, 0) };
  assert.deepEqual(withoutKeptFree([away, { ...keptFree }], [keptFree]), [away]);
  assert.deepEqual(withoutKeptFree([away], []), [away]);
  assert.deepEqual(withoutKeptFree([{ startAt: at(15, 9), endAt: at(19, 0) }], [keptFree]), [{ startAt: at(15, 9), endAt: at(19, 0) }]);
});

// REQ-003 #10: HAW was checked for the 18:00 restock, which moved to 18:40; the site then keeps only the overlapping JPN trip.
const hawSlot = ['haw', 1485, at(18, 0), 96];
const japSlot = ['jap', 206, at(21, 0), 300];
const restockTrip = (id, country, itemId, leave, restock, back) => ({ ...trip(country, itemId, leave, back, 1e6), id, buyAt: restock, restockAt: restock });
const hawMoved = restockTrip('haw:1485:0', 'haw', 1485, at(17, 37), at(18, 40), at(19, 43));
const hawNext = restockTrip('haw:1485:1', 'haw', 1485, at(19, 13), at(20, 16), at(21, 19));
const japTrip = restockTrip('jap:206:0', 'jap', 206, at(19, 13), at(21, 0), at(22, 47));
const left = (planned, candidates, departFrom = at(15, 0), rest = 0) =>
  leftOutTrips([hawSlot, japSlot], planned, candidates, departFrom, rest).map((t) => t.id);

test('leftOutTrips finds the added trip the site dropped for an overlap, at its new time', () => {
  assert.deepEqual(left([japTrip], [hawMoved, hawNext, japTrip]), ['haw:1485:0']);
  assert.deepEqual(leftOutTrips(undefined, [japTrip], [hawMoved], at(15, 0), 0), []);
});

test('leftOutTrips ignores trips that are planned, do not overlap, or were already flown', () => {
  assert.deepEqual(left([hawMoved, japTrip], [hawMoved, japTrip]), []);
  const hawOnTime = restockTrip('haw:1485:0', 'haw', 1485, at(16, 57), at(18, 0), at(19, 3));
  assert.deepEqual(left([japTrip], [hawOnTime, japTrip]), []);
  assert.deepEqual(left([japTrip], [hawOnTime, japTrip], at(15, 0), 15 * 60e3), ['haw:1485:0']);
  assert.deepEqual(left([japTrip], [hawMoved, japTrip], at(18, 30)), []);
  assert.deepEqual(left([{ ...japTrip, itemId: 0 }], [hawMoved]), []);
});

test('conflictPairs and conflictText name both trips, the earlier LEAVE first', () => {
  const [pair] = conflictPairs([hawMoved], [japTrip], 0);
  assert.equal(conflictText(pair, at(15, 0)), 'HAW 17:37 overlaps JPN 19:13. Uncheck one.');
  assert.deepEqual(conflictPairs([japTrip], [hawMoved], 0), [pair]);
});

// REQ-010 #2: the Torn button carries every country's restock times; Quick Purchase reads this format.
test('restockHash lists country, item and restock time, leaving out items without one', () => {
  const live = { countries: [
    { yataCode: 'uni', items: [{ itemId: 268, restockAt: '2026-12-28T18:12:00.400Z' }, { itemId: 206, restockAt: null }] },
    { yataCode: 'jap', items: [{ itemId: 206, restockAt: '2026-12-28T21:04:00Z' }] },
  ] };
  assert.equal(restockHash(live, null), '#qpRestock=uni.268.1798481520,jap.206.1798491840');
});

// REQ-010 #2: flying out, the destination's items carry the site's first restock after landing; other countries keep the next one.
test('restockHash carries the first restock after landing for the country being flown to', () => {
  const live = { countries: [
    { yataCode: 'uni', items: [{ itemId: 268, restockAt: '2026-12-28T18:12:00Z' }] },
    { yataCode: 'jap', items: [{ itemId: 429, restockAt: '2026-12-28T18:12:00Z' }, { itemId: 294, restockAt: '2026-12-28T18:12:00Z' }] },
  ] };
  const arrivalAt = Date.parse('2026-12-28T20:00:00Z');
  const shopItems = ({ liveData, code }) => liveData.countries.find((c) => c.yataCode === code).items.map((i) => ({ itemId: i.itemId }));
  const restockAfter = (item, at) => (item.itemId === 429 ? at + 3840e3 : null);
  const flying = { traveling: true, returning: false, destination: { code: 'jap' }, arrivalAt };
  assert.equal(restockHash(live, landingRestocks(flying, live, [], shopItems, restockAfter)), '#qpRestock=uni.268.1798481520,jap.429.1798491840');
  assert.equal(landingRestocks({ ...flying, returning: true }, live, [], shopItems, restockAfter), null);
  assert.equal(landingRestocks({ traveling: false }, live, [], shopItems, restockAfter), null);
});

// REQ-006 #1: after its browser is closed and reopened, Torn PDA runs this script before it defines GM_*.
test('startup patches the site even when GM_* and unsafeWindow do not exist yet', () => {
  const vm = require('node:vm');
  const page = { setInterval() {}, localStorage: { removeItem() {} } };
  page.window = page;
  vm.createContext(page);
  vm.runInContext(require('node:fs').readFileSync(require.resolve('./torn-intel-priority.user.js'), 'utf8'), page);
  page.TURBOPACK.push(['chunk', 249186, (ctx) => ctx.s(['X', 0, () => null], 249186)]);
  page.TURBOPACK[0][2]({ s() {} });
  assert.deepEqual([...page.__tiPriority.patched], ['249186.X']);
});
