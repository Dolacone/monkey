const assert = require('node:assert/strict');
const test = require('node:test');

const { pinsFrom, isPinned, byLeaveThenBack, isProfitable, destOf, money, profitText, statusText, lineIndex, inFlight, dmTone, tickTickTasks } = require('./torn-intel-priority.user.js');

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
  const [leave, restock] = tickTickTasks(t, 'Asia/Taipei');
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
  assert.equal(tickTickTasks({ ...t, country: 'uni' }, 'UTC')[0].title, '12:34 Torn United Kingdom');
});
