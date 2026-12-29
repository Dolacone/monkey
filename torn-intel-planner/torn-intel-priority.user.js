// ==UserScript==
// @name         Torn Intel planner priority
// @version      1.6.1
// @match        https://torn-intel.com/*
// @downloadURL  https://raw.githubusercontent.com/Dolacone/monkey/refs/heads/master/torn-intel-planner/torn-intel-priority.user.js
// @updateURL    https://raw.githubusercontent.com/Dolacone/monkey/refs/heads/master/torn-intel-planner/torn-intel-priority.user.js
// @run-at       document-start
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        unsafeWindow
// ==/UserScript==

(() => {
  // Turbopack module ids and export names in torn-intel's current build.
  const PLAN_MODULE = 249186; // "X" planDay(args), "T" buildCandidates(sources, opts), "p" checkTrips(trips, args, busy)
  const SOURCE_MODULE = 460344; // "c" buildSources(live, opts) -> { sources, rejections }
  const PREF_MODULE = 396814; // "p" usePref(key, fallback, validate) -> { value, setValue }
  const SHOP_MODULE = 11384; // "w" shopItems({ liveData, code, predictions, includeFees, fallbackAnchorMs }) -> the country's items with restock estimates
  const RESTOCK_MODULE = 771916; // "J" restockAfter(shopItem, atMs) -> the item's first restock at or after atMs, or null

  const ADDED_PREF = "dp_added_trips";
  const PINS_KEY = "uipref_dp_favorites";
  const KEPT_FREE_KEY = "uipref_dp_dial_kept_free";
  const LEAVE_ALERTS_URL = "/api/foreign-stock/flight-alerts";
  const RESTOCK_ALERTS_URL = "/api/foreign-stock/restock-alerts";
  const PLAN_ALERTS_URL = "/api/foreign-stock/plan-alerts";
  const TRAVEL_URL = "/api/foreign-stock/my-travel";
  const CHECKPOINTS_URL = "/api/travel/checkpoints";
  const LIVE_URL = "/api/foreign-stock/live";
  const PREDICTIONS_URL = "/api/foreign-stock/predictions";
  const MARKET_URLS = ["/api/foreign-stock/bazaar-prices", LIVE_URL, "/api/foreign-stock/shops"];
  const TORN_TRAVEL_URL = "https://www.torn.com/page.php?sid=travel";
  const TICKTICK_URL = "https://api.ticktick.com/open/v1";
  const TICKTICK_INBOX_PATH = "/project/inbox/data";
  const TICKTICK_KEY = "tickTickApiKey";
  const XANAX_PRICE_KEY = "xanaxFixedPrice";
  // Values earlier versions kept in this browser.
  const LEGACY_LOCAL_KEYS = ["tiPrioritySelection", "tiPriorityTickTickTasks"];
  const TIMELINE_NOTE = "Site timeline follows within a minute.";
  const TASK_TAG = "tiPriority";
  const DM_KINDS = ["leave", "restock"];
  const XANAX_ID = 206;
  const COUNTRY_ABBR = { mex: "MEX", cay: "CAY", can: "CAN", haw: "HAW", uni: "UK", arg: "ARG", swi: "SWI", jap: "JPN", chi: "CHN", uae: "UAE", sou: "SA" };
  const COUNTRY_NAME = {
    mex: "Mexico", cay: "Cayman Islands", can: "Canada", haw: "Hawaii", uni: "United Kingdom", arg: "Argentina",
    swi: "Switzerland", jap: "Japan", chi: "China", uae: "UAE", sou: "South Africa",
  };
  // One-way flight seconds per ticket, copied from torn-intel's country table; the top of Torn's flight time range.
  const FLIGHT_SEC = {
    mex: { standard: 1500, airstrip: 1020, wlt: 720, bct: 480 },
    haw: { standard: 7620, airstrip: 5340, wlt: 3780, bct: 2280 },
    sou: { standard: 16860, airstrip: 11820, wlt: 8460, bct: 5040 },
    jap: { standard: 12780, airstrip: 9000, wlt: 6420, bct: 3840 },
    chi: { standard: 13740, airstrip: 9600, wlt: 6900, bct: 4080 },
    arg: { standard: 9480, airstrip: 6660, wlt: 4740, bct: 2820 },
    swi: { standard: 9960, airstrip: 7020, wlt: 4980, bct: 3000 },
    can: { standard: 2340, airstrip: 1620, wlt: 1140, bct: 660 },
    uni: { standard: 9060, airstrip: 6300, wlt: 4560, bct: 2700 },
    uae: { standard: 15420, airstrip: 10800, wlt: 7680, bct: 4620 },
    cay: { standard: 1980, airstrip: 1440, wlt: 1020, bct: 600 },
  };

  // Rules

  const pinsFrom = (raw) => JSON.parse(raw ?? "[]").map((f) => ({ country: f.code, itemId: f.itemId }));
  const isPinned = (pins, c) => pins.some((p) => p.country === c.country && p.itemId === c.itemId);
  const byLeaveThenBack = (a, b) => a.departAt - b.departAt || a.returnAt - b.returnAt;
  const isNow = (c) => String(c.id).endsWith(":now");
  const isUkNow = (c) => c.country === "uni" && isNow(c);
  // Same restock cycle: within half a restock interval, or 15 minutes when the interval is unknown.
  const sameCycle = (a, b, intervalMin) => Math.abs(a - b) < (intervalMin > 0 ? 0.5 * intervalMin * 60e3 : 15 * 60e3);
  // A site plan slot list ([country, itemId, restockAt, intervalMin] entries) without the trip's slot, then with it when on.
  const withSlot = (raw, c, on) => {
    const rest = (Array.isArray(raw) ? raw : []).filter(
      (s) => !(s[0] === c.country && s[1] === c.itemId && sameCycle(s[2], c.restockAt, c.intervalMin ?? s[3])),
    );
    return on ? [...rest, [c.country, c.itemId, Math.round(c.restockAt), c.intervalMin ?? null]] : rest;
  };
  const overlaps = (a, b, restMs) => a.departAt < b.returnAt + restMs && b.departAt - restMs < a.returnAt;
  // Trips on the site's added list that the site left out of its plan because they overlap a planned flight, at their current times.
  // A slot whose restock is before the next possible departure is a flight already flown.
  const leftOutTrips = (raw, planned, candidates, departFrom, restMs) => {
    const flights = planned.filter((t) => t.itemId > 0);
    const out = [];
    for (const [country, itemId, restockAt, intervalMin] of Array.isArray(raw) ? raw : []) {
      const gap = (t) => Math.abs((t.restockAt ?? t.buyAt) - restockAt);
      const matches = (t) =>
        t.country === country && t.itemId === itemId && sameCycle(t.restockAt ?? t.buyAt, restockAt, t.intervalMin ?? intervalMin);
      if (restockAt < departFrom || flights.some(matches)) continue;
      const trip = candidates
        .filter(matches)
        .reduce((best, t) => (best === null || gap(t) < gap(best) || (gap(t) === gap(best) && t.profit > best.profit) ? t : best), null);
      if (trip && flights.some((t) => overlaps(trip, t, restMs)) && ![...flights, ...out].some((t) => t.id === trip.id)) out.push(trip);
    }
    return out;
  };
  const conflictPairs = (leftOut, planned, restMs) =>
    leftOut.flatMap((a) => planned.filter((t) => t.itemId > 0 && overlaps(a, t, restMs)).map((t) => (byLeaveThenBack(a, t) <= 0 ? [a, t] : [t, a])));
  // The first row (the UK earliest flight) comes first; the other rows follow LEAVE, then BACK.
  const byListOrder = (a, b) => isUkNow(b) - isUkNow(a) || byLeaveThenBack(a, b);
  const SLEEP_REASONS = new Set(["afk-departure", "afk-purchase"]);
  // A row can fly when the site's check finds no reason against it; the first row ignores the sleep-window reasons.
  const canFly = (c, reason) => !reason || (isUkNow(c) && SLEEP_REASONS.has(reason));
  const perHour = (t) => t.profit / ((t.returnAt - t.departAt) / 3600e3);
  const isProfitable = (t) => t.profit > 0;
  const inPeriod = (t, view) => view.periodEnd === null || t.departAt < view.periodEnd;
  // Profit per round-trip hour of a UK trip that sells a full carry of Xanax and buys nothing.
  const ukXanaxPerHour = (market, flightMs, carry) => {
    const xanax = (market.blackMarket.uni ?? []).find((i) => i.itemId === XANAX_ID);
    const gain = xanax && market.bazaar[XANAX_ID] > 0 ? xanax.cost - market.bazaar[XANAX_ID] : 0;
    return (gain * carry) / ((2 * flightMs) / 3600e3);
  };
  // The Xanax time falls from LEAVE up to, but not including, BUY.
  const xanaxBeforeBuy = (c, xanaxAt) => xanaxAt !== null && c.departAt <= xanaxAt && xanaxAt < c.buyAt;
  // The first row leaves at the earliest departure, or at the Xanax time when it falls from LEAVE up to, but not including, BACK.
  const ukDepartAt = (departFrom, xanaxAt, flightMs) =>
    xanaxAt !== null && departFrom <= xanaxAt && xanaxAt < departFrom + 2 * flightMs ? xanaxAt : departFrom;
  // A first-row check holds for that flight only: until the checked flight would be back in Torn.
  const firstRowChecked = (checked, c) => checked !== null && isUkNow(c) && c.departAt < checked.returnAt;
  // Busy windows the site checks flights against, without the Dial's kept-free windows.
  const withoutKeptFree = (busy, keptFree) =>
    busy.filter((b) => !keptFree.some((k) => k.startAt === b.startAt && k.endAt === b.endAt));
  // Listed rows: flights in the site plan always; others profitable and in period, the first row in any period.
  // With hideBelowNow, rows earning less per hour than view.minPerHour(departAt) drop out unless checked.
  // Rows with the Xanax time between LEAVE and BUY drop out unless checked or first.
  const shownRows = (view, hideBelowNow, xanaxAt) => {
    const now = view.feasible.find(isUkNow) ?? null;
    const checked = (c) => view.chosen.some((t) => t.id === c.id);
    const inPlan = (c) => (view.fixed ?? []).some((t) => t.id === c.id);
    return view.feasible.filter(
      (c) =>
        inPlan(c) ||
        (isProfitable(c) &&
          (c === now || inPeriod(c, view)) &&
          !(hideBelowNow && perHour(c) < view.minPerHour(c.departAt) && !checked(c)) &&
          !(xanaxBeforeBuy(c, xanaxAt) && c !== now && !checked(c))),
    );
  };
  const destOf = (country) => COUNTRY_ABBR[country] ?? country.toUpperCase();
  const hm = (ms) => new Date(ms).toTimeString().slice(0, 5);
  const amount = (v) => (Math.abs(v) >= 1e6 ? `${(v / 1e6).toFixed(1)}m` : `${Math.round(v / 1e3)}k`);
  const money = (v) => `$${amount(v)}`;
  const profitText = (t) => `${money(t.profit)} (${amount(perHour(t))}/h)`;
  // A saved fixed price replaces the Xanax bazaar price in every calculation.
  const withXanaxPrice = (market, price) => (market && price > 0 ? { ...market, bazaar: { ...market.bazaar, [XANAX_ID]: price } } : market);
  const xanaxPriceFrom = (text) => {
    const price = Math.round(Number(String(text).replace(/[$,\s]/g, "")));
    return text.trim() && price > 0 ? price : null;
  };
  const showApiButton = (hasKey, keyBad) => !hasKey || keyBad === true;
  // 401 marks the API key as wrong, a 2xx clears it, any other status keeps the last record.
  const keyBadAfter = (status, before) => (status === 401 ? true : status >= 200 && status < 300 ? false : before);
  const footerText = (count, total, market) => {
    const xanax = market?.bazaar[XANAX_ID];
    return `${count} selected · +${money(total)}${xanax ? ` (with Xanax $${xanax.toLocaleString("en-US")})` : ""}`;
  };
  // The first row shows NOW when it leaves at the plan's window start.
  const leaveText = (c, windowStart) => (isUkNow(c) && c.departAt <= windowStart ? "NOW" : hm(c.departAt));
  const conflictText = ([a, b], windowStart) =>
    `${destOf(a.country)} ${leaveText(a, windowStart)} overlaps ${destOf(b.country)} ${leaveText(b, windowStart)}. Uncheck one.`;
  // The first row with nothing to buy at landing shows N/A.
  const buyText = (c) => (isUkNow(c) && !(c.units > 0) ? "N/A" : hm(c.buyAt));
  // The restock times Quick Purchase reads from the URL: "<country>.<itemId>.<unix seconds>" entries joined by commas.
  // landing: the country being flown to and its first restock after landing by item id; null when not flying out.
  const restockHash = (live, landing) =>
    `#qpRestock=${(live.countries ?? []).flatMap((c) =>
      c.items
        .map((i) => [i.itemId, c.yataCode === landing?.code ? landing.restockAt[i.itemId] : Date.parse(i.restockAt ?? "")])
        .filter(([, at]) => at > 0)
        .map(([itemId, at]) => `${c.yataCode}.${itemId}.${Math.round(at / 1000)}`),
    ).join(",")}`;
  // The site's own estimates of the first restock after landing.
  const landingRestocks = (travel, live, predictions, shopItems, restockAfter) => {
    if (!travel.traveling || travel.returning) return null;
    const code = travel.destination.code;
    const items = shopItems({ liveData: live, code, predictions, includeFees: false, fallbackAnchorMs: Date.now() });
    return { code, restockAt: Object.fromEntries(items.map((i) => [i.itemId, restockAfter(i, travel.arrivalAt)])) };
  };

  // bazaar: Torn bazaar price by item id; shop: per country, every shop item with its price, stock now, drain per minute and restock time; blackMarket: the Black Market part of shop.
  const marketFrom = (bazaarPrices, live, shops) => {
    const black = new Set(shops.blackMarket ?? []);
    const bazaar = {};
    for (const [id, p] of Object.entries(bazaarPrices.prices ?? {})) if (p?.bazaar > 0) bazaar[id] = p.bazaar;
    const shop = {};
    const blackMarket = {};
    for (const country of live.countries ?? []) {
      shop[country.yataCode] = (country.items ?? [])
        .filter((i) => i.cost > 0)
        .map((i) => ({
          itemId: i.itemId,
          itemName: i.itemName,
          cost: i.cost,
          quantity: i.quantity ?? 0,
          drainPerMin: i.currentDrainRatePerMin ?? i.consumptionRatePerMin ?? 0,
          restockAt: Date.parse(i.restockAt ?? "") || null,
          restockQty: i.avgRestockQty ?? 0,
          restockIntervalMin: i.intervalAvgMin ?? null,
        }));
      blackMarket[country.yataCode] = shop[country.yataCode]
        .filter((i) => black.has(`${country.yataCode}:${i.itemId}`))
        .map((i) => ({ itemId: i.itemId, cost: i.cost }));
    }
    return { bazaar, shop, blackMarket };
  };
  // The country's Black Market item with the highest overseas-minus-bazaar gain per item above 0, or null.
  const sellPick = (market, country) =>
    (market.blackMarket[country] ?? [])
      .filter((i) => market.bazaar[i.itemId] > 0)
      .map((i) => ({ itemId: i.itemId, gain: i.cost - market.bazaar[i.itemId] }))
      .reduce((best, i) => (i.gain > 0 && (best === null || i.gain > best.gain) ? i : best), null);
  // Trip profit = buy earning (bazaar minus overseas price per bought unit) + sell earning (best Black Market gain per carried unit).
  // An item without a bazaar price keeps the site's buy profit.
  const withEarnings = (c, market, carry) => {
    if (market === null) return c;
    const bazaar = market.bazaar[c.itemId];
    const buyEach = bazaar > 0 && c.units > 0 ? bazaar - c.cashRequired / c.units : null;
    const sell = (sellPick(market, c.country)?.gain ?? 0) * carry;
    const buy = (units, siteProfit) => (buyEach === null ? siteProfit : buyEach * units);
    const trip = { ...c, profit: buy(c.units, c.profit) + sell };
    if (c.expectedProfit !== undefined) trip.expectedProfit = buy(c.expectedUnits ?? c.units, c.expectedProfit) + sell;
    return trip;
  };
  // The site drops items that lose money at its own prices. Pinned ones are built again with the objective that skips that check.
  const withLossSources = (build, live, opts, pins) => {
    const built = build(live, opts);
    const lost = (r) => r.reason === "unprofitable" && isPinned(pins, r);
    if (!built.rejections.some(lost)) return built;
    const isLost = (country, itemId) => built.rejections.some((r) => lost(r) && r.country === country && r.itemId === itemId);
    const countries = live.countries.map((c) => ({ ...c, items: c.items.filter((i) => isLost(c.yataCode, i.itemId)) }));
    const again = build({ ...live, countries }, { ...opts, objective: "stockUp" });
    return {
      ...built,
      sources: [...built.sources, ...again.sources],
      rejections: [...built.rejections.filter((r) => !lost(r)), ...again.rejections],
    };
  };
  // Shelf stock at arrival: drained at drainPerMin from now; each restock after now and up to arrival (restockAt, then every restockIntervalMin) adds restockQty to what is left.
  const stockAtArrival = (i, now, arriveAt) => {
    let stock = i.quantity;
    let from = now;
    if (i.restockAt > 0 && i.restockQty > 0) {
      const step = i.restockIntervalMin > 0 ? i.restockIntervalMin * 60e3 : Infinity;
      for (let r = i.restockAt; r <= arriveAt; r += step) {
        if (r <= now) continue;
        stock = Math.max(0, stock - (i.drainPerMin * (r - from)) / 60e3) + i.restockQty;
        from = r;
      }
    }
    return Math.floor(stock - (i.drainPerMin * (arriveAt - from)) / 60e3);
  };
  // The UK earliest flight: leaves at departAt and buys the pinned UK item with the highest buy earning among those left on the shelf at arrival.
  const ukNowTrip = (market, departAt, flightMs, carry, ticket, now, pins) => {
    const best = (market.shop.uni ?? [])
      .filter((i) => market.bazaar[i.itemId] > 0 && isPinned(pins, { country: "uni", itemId: i.itemId }))
      .map((i) => ({
        ...i,
        units: Math.max(0, Math.min(carry, stockAtArrival(i, now, departAt + flightMs))),
        each: market.bazaar[i.itemId] - i.cost,
      }))
      .filter((i) => i.each > 0 && i.units > 0)
      .reduce((b, i) => (b === null || i.each * i.units > b.each * b.units ? i : b), null);
    const units = best?.units ?? 0;
    const trip = {
      id: `uni:${best?.itemId ?? 0}:now`, country: "uni", itemId: best?.itemId ?? null, itemName: best?.itemName ?? "", ticket,
      departAt, buyAt: departAt + flightMs, returnAt: departAt + 2 * flightMs,
      units, cashRequired: (best?.cost ?? 0) * units, profit: 0, expectedProfit: 0, expectedUnits: units, cycleOffset: 0, intervalMin: null,
      nextRestockAt: best?.restockAt ?? null,
    };
    return withEarnings(trip, market, carry);
  };
  const statusText = (travel, ticket, now) => {
    if (travel === null) return "";
    if (travel.traveling) return `${travel.name} at ${hm(travel.arrivalAt)}`;
    if (!travel.abroad) return "in Torn";
    const sec = FLIGHT_SEC[travel.code]?.[ticket];
    return sec ? `in ${travel.name} (return at ${hm(now + 1000 * sec)})` : `in ${travel.name}`;
  };
  // A time line goes after the last row whose buy time is at or before it; -1 when there is no time.
  const lineIndex = (rows, at) => {
    if (at === null) return -1;
    let index = 0;
    rows.forEach((c, i) => {
      if (c.buyAt <= at) index = i + 1;
    });
    return index;
  };
  const inFlight = (c, at) => at !== null && c.departAt <= at && at < c.returnAt;
  const dmTone = (armedCount, failed) => (armedCount === DM_KINDS.length ? "dm-on" : armedCount > 0 || failed ? "dm-failed" : "");
  const tickTickTime = (ms) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, "+0000");
  // The restock task time: the trip's restock, or for the first row the bought item's next restock still ahead.
  const taskRestockAt = (c, now) => (isUkNow(c) ? (c.nextRestockAt > now ? c.nextRestockAt : null) : c.restockAt);
  // TickTick task bodies for a trip: one titled and due at LEAVE, one at the restock time when there is one, no reminder.
  // The content carries the trip's key, so any browser can find the tasks again.
  const tickTickTasks = (c, timeZone, restockAt, key) =>
    [["leave", `Torn ${COUNTRY_NAME[c.country] ?? c.country}`, c.departAt], ["restock", "Torn restock", restockAt]]
      .filter(([, , at]) => Number.isFinite(at))
      .map(([kind, name, at]) => ({
        title: `${hm(at)} ${name}`,
        content: `${TASK_TAG} ${JSON.stringify({ kind, ...key })}`,
        startDate: tickTickTime(at),
        dueDate: tickTickTime(at),
        isAllDay: false,
        timeZone,
      }));
  const taskKeyFrom = (content) => {
    const text = String(content ?? "");
    if (!text.startsWith(`${TASK_TAG} `)) return null;
    try {
      return JSON.parse(text.slice(TASK_TAG.length + 1));
    } catch {
      return null;
    }
  };
  // A first-row key matches by its departure at check time; any other flight by its restock cycle.
  const sameTaskKey = (found, key) =>
    found !== null &&
    found.country === key.country &&
    found.itemId === key.itemId &&
    (Number.isFinite(key.departAt)
      ? found.departAt === key.departAt
      : Number.isFinite(found.restockAt) && sameCycle(found.restockAt, key.restockAt, key.intervalMin ?? found.intervalMin));

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      pinsFrom, isPinned, byLeaveThenBack, byListOrder, isProfitable, ukXanaxPerHour, xanaxBeforeBuy, ukDepartAt, withSlot, leftOutTrips, conflictPairs, conflictText, firstRowChecked, withoutKeptFree, shownRows, destOf, money, profitText, footerText, withXanaxPrice, xanaxPriceFrom, showApiButton, keyBadAfter, leaveText, buyText, statusText, lineIndex, inFlight, dmTone,
      tickTickTasks, taskRestockAt, taskKeyFrom, sameTaskKey, restockHash, landingRestocks, marketFrom, sellPick, withEarnings, withLossSources, ukNowTrip, canFly,
    };
    return;
  }

  const page = typeof unsafeWindow === "undefined" ? window : unsafeWindow;
  const state = (page.__tiPriority = {
    patched: [],
    prefs: {},
    replan: null,
    checkTrips: null,
    shopItems: null,
    restockAfter: null,
    carry: 0,
    carryMultiplierAt: () => 1,
    arriveEarlyMin: 0,
    arriveEarlyOverrides: {},
    departFrom: null,
    windowStart: null,
    view: null,
    armed: { leave: [], restock: [] },
    dmFailed: new Set(),
    playerId: null,
    drugReadyAt: null,
    ocAt: null,
    travel: null,
    market: null,
    leadMinutes: 10,
    message: "",
    busy: false,
    collapsed: false,
    keyOpen: false,
    xanaxOpen: false,
    hideBelowNow: true,
    checkedFirst: null,
    tickTickKeyBad: false,
  });

  for (const key of LEGACY_LOCAL_KEYS) {
    try {
      localStorage.removeItem(key);
    } catch {}
  }
  // No GM_* call at startup: Torn PDA can define them after this script runs.
  const savedXanaxPrice = () => GM_getValue(XANAX_PRICE_KEY, null);

  const loadPins = () => {
    try {
      return pinsFrom(localStorage.getItem(PINS_KEY));
    } catch {
      return [];
    }
  };
  const loadKeptFree = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEPT_FREE_KEY) ?? "[]");
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  };
  const wrapPlanDay = (planDay) => (args) => {
    state.replan = () => planWithPriority(planDay, args);
    return planWithPriority(planDay, args);
  };

  const planWithPriority = (planDay, args) => {
    const pins = loadPins();
    const market = withXanaxPrice(state.market, savedXanaxPrice());
    const earn = (c) => withEarnings(c, market, state.carry * state.carryMultiplierAt(c.departAt));
    const candidates = args.candidates.filter((c) => isPinned(pins, c) && !isUkNow(c)).map(earn);
    const ticket = candidates[0]?.ticket;
    const flightSec = FLIGHT_SEC.uni[ticket];
    const ukDepart = flightSec && state.departFrom !== null ? ukDepartAt(state.departFrom, state.drugReadyAt, 1000 * flightSec) : null;
    const ukNow =
      market && ukDepart !== null
        ? ukNowTrip(market, ukDepart, 1000 * flightSec, state.carry * state.carryMultiplierAt(ukDepart), ticket, Date.now(), pins)
        : null;
    const minPerHour = (departAt) =>
      market && flightSec ? ukXanaxPerHour(market, 1000 * flightSec, state.carry * state.carryMultiplierAt(departAt)) : 0;
    const listed = ukNow ? [...candidates, ukNow] : candidates;
    const restMs = Math.max(0, args.restMs ?? 0);
    const fixed = args.pinned ?? [];
    // Flights on the site plan are rows too; overlaps with them lock rows instead of hiding them.
    const leftOut = leftOutTrips(
      state.prefs[ADDED_PREF]?.value, fixed, args.candidates.filter((c) => !isUkNow(c)), state.departFrom ?? args.windowStart, restMs,
    );
    const plan = [...fixed, ...leftOut];
    const added = plan.filter((t) => t.itemId > 0 && !listed.some((c) => c.id === t.id)).map(earn);
    const rows = [...listed, ...added];
    const reasons = state.checkTrips ? state.checkTrips(rows, args, withoutKeptFree(args.busy ?? [], loadKeptFree())) : new Map();
    const inPlan = (c) => plan.some((t) => t.id === c.id);
    const feasible = rows.filter((c) => inPlan(c) || canFly(c, reasons.get(c.id))).sort(byListOrder);
    const overlapsPlan = (c) => plan.some((t) => overlaps(c, t, restMs));
    const firstChecked = feasible.filter((c) => firstRowChecked(state.checkedFirst, c));
    const firstPinned = firstChecked.filter((c) => !overlapsPlan(c));
    // The checked first row conflicts when the flight as checked overlaps a planned flight.
    const firstPairs = firstChecked.flatMap((c) =>
      fixed.filter((t) => t.itemId > 0 && overlaps(state.checkedFirst, t, restMs)).map((t) => (byLeaveThenBack(c, t) <= 0 ? [c, t] : [t, c])),
    );
    const conflicts = [...firstPairs, ...conflictPairs(leftOut, fixed, restMs)];
    const result = planDay({ ...args, objective: "profit", candidates: [], pinned: [...fixed, ...firstPinned] });
    const sleepStarts = (args.afk ?? []).map((a) => a.startAt).filter((at) => at > args.windowStart);
    const periodEnd = sleepStarts.length ? Math.min(...sleepStarts) : null;
    const firstView = state.view === null;
    const chosenIds = new Set([...result.trips, ...leftOut, ...firstPairs.flat()].map((t) => t.id));
    const chosen = feasible.filter((c) => chosenIds.has(c.id));
    state.view = { feasible, chosen, fixed: plan, conflicts, restMs, periodEnd, minPerHour, hidden: candidates.length === 0 && added.length === 0 };
    if (firstView) {
      refreshMarket();
      loadLeadMinutes();
      refreshAlerts();
      refreshDrugCooldown();
      refreshOc();
      refreshTravel();
    }
    scheduleRender();
    return result;
  };

  const wrapBuildSources = (build) => (live, opts) => withLossSources(build, live, opts, loadPins());

  const wrapBuildCandidates = (build) => (sources, opts) => {
    state.carry = opts.carry ?? 0;
    state.carryMultiplierAt = opts.carryMultiplierAt ?? (() => 1);
    state.arriveEarlyMin = opts.arriveEarlyMin ?? 0;
    state.arriveEarlyOverrides = opts.arriveEarlyOverrides ?? {};
    state.windowStart = Number.isFinite(opts.windowStart) ? opts.windowStart : null;
    state.departFrom = Number.isFinite(opts.windowStart) ? Math.max(opts.windowStart, opts.departNotBefore ?? opts.windowStart) : null;
    return build(sources, opts);
  };

  const keepCheckTrips = (check) => {
    state.checkTrips = check;
    return check;
  };

  const keepShopItems = (shopItems) => (state.shopItems = shopItems);
  const keepRestockAfter = (restockAfter) => (state.restockAfter = restockAfter);

  // The site's own setter for the flights added to its plan.
  const keepPlanPrefs = (usePref) =>
    function (key, ...rest) {
      const pref = usePref.call(this, key, ...rest);
      if (key === ADDED_PREF) state.prefs[key] = pref;
      return pref;
    };

  // Selection

  // The first row is checked on this page only; any other flight is added to or removed from the flights added on the site plan.
  const setSelected = (trip, on) => {
    if (isUkNow(trip)) {
      state.checkedFirst = on ? { itemId: trip.itemId, departAt: Math.round(trip.departAt), returnAt: trip.returnAt } : null;
      state.replan?.();
      return;
    }
    state.prefs[ADDED_PREF]?.setValue((raw) => withSlot(raw, trip, on));
  };

  // Checking a trip selects it, then sets both DMs (not for the first row) and TickTick tasks. Unchecking cancels its DMs first and keeps it selected if that fails.
  const toggleTrip = async (id) => {
    const trip = state.view?.feasible.find((c) => c.id === id);
    if (!trip || state.busy) return;
    const selected = state.view.chosen.some((t) => t.id === id);
    state.busy = true;
    state.message = "";
    render();
    if (selected) {
      const armed = armedKindsOf(trip);
      if (armed.length === 0 || (await syncTripDms(trip, armed, false))) {
        await removeTripTasks(trip);
        setSelected(trip, false);
        state.dmFailed.delete(id);
      }
    } else {
      setSelected(trip, true);
      render();
      if (!isUkNow(trip)) {
        if (await syncTripDms(trip, DM_KINDS.filter((kind) => !alertFor(trip, kind)), true)) state.dmFailed.delete(id);
        else state.dmFailed.add(id);
      }
      await addTripTasks(trip);
    }
    state.message ||= TIMELINE_NOTE;
    state.busy = false;
    render();
  };

  // TickTick tasks of selected trips. Each task's content carries the trip's key; unchecking finds the tasks in the inbox by it.

  const taskKeyOf = (trip) =>
    isUkNow(trip)
      ? state.checkedFirst && { country: trip.country, itemId: state.checkedFirst.itemId, departAt: state.checkedFirst.departAt }
      : { country: trip.country, itemId: trip.itemId, restockAt: Math.round(trip.restockAt), intervalMin: trip.intervalMin ?? null };

  const tickTick = async (path, init) => {
    const res = await fetch(`${TICKTICK_URL}${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${GM_getValue(TICKTICK_KEY, "")}`, "Content-Type": "application/json" },
    });
    state.tickTickKeyBad = keyBadAfter(res.status, state.tickTickKeyBad);
    return res;
  };

  const addTripTasks = async (trip) => {
    const key = taskKeyOf(trip);
    if (!GM_getValue(TICKTICK_KEY, "") || !key) return;
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    for (const body of tickTickTasks(trip, timeZone, taskRestockAt(trip, Date.now()), key)) {
      try {
        await tickTick("/task", { method: "POST", body: JSON.stringify(body) });
      } catch {}
    }
  };

  const removeTripTasks = async (trip) => {
    const key = taskKeyOf(trip);
    if (!GM_getValue(TICKTICK_KEY, "") || !key) return;
    try {
      const res = await tickTick(TICKTICK_INBOX_PATH);
      if (!res.ok) return;
      const tasks = (await res.json()).tasks ?? [];
      for (const task of tasks.filter((t) => sameTaskKey(taskKeyFrom(t.content), key))) {
        try {
          await tickTick(`/project/${task.projectId}/task/${task.id}`, { method: "DELETE" });
        } catch {}
      }
    } catch {}
  };

  const saveApiKey = () => {
    GM_setValue(TICKTICK_KEY, root.querySelector('[data-act="key"]').value.trim());
    state.tickTickKeyBad = false;
    state.keyOpen = false;
    render();
  };

  const saveXanaxPrice = () => {
    GM_setValue(XANAX_PRICE_KEY, xanaxPriceFrom(root.querySelector('[data-act="xanax-price"]').value));
    state.xanaxOpen = false;
    state.replan?.();
    render();
  };

  // Discord DMs through torn-intel's plan alerts. Each POST replaces the whole set of plan alerts of one kind.

  const planSlotAlerts = (alerts) => alerts.filter((a) => a.source === "plan" && a.targetAt);
  const alertFor = (c, kind) =>
    Number.isFinite(c.restockAt)
      ? state.armed[kind].find(
        (a) => a.country === c.country && a.itemId === c.itemId && sameCycle(Date.parse(a.targetAt), c.restockAt, c.intervalMin ?? a.intervalAvgMin),
      ) ?? null
      : null;
  const armedKindsOf = (c) => DM_KINDS.filter((kind) => alertFor(c, kind));

  const tripPayload = (t) => {
    const carry = state.carry * state.carryMultiplierAt(t.departAt);
    return {
      country: t.country,
      itemId: t.itemId,
      itemName: t.itemName,
      restockAt: t.restockAt,
      intervalMin: t.intervalMin ?? null,
      unitCost: carry > 0 ? Math.round(t.cashRequired / carry) : 0,
      cycleOffset: t.cycleOffset ?? 0,
    };
  };

  const alertPayload = (a, kind) => {
    const trip = state.view?.chosen.find((t) => alertFor(t, kind) === a);
    return trip
      ? tripPayload(trip)
      : {
        country: a.country,
        itemId: a.itemId,
        itemName: a.itemName,
        restockAt: Date.parse(a.targetAt),
        intervalMin: a.intervalAvgMin ?? null,
        unitCost: 0,
        cycleOffset: 0,
      };
  };

  const alertOptions = (kind) => ({
    kind,
    leadMinutes: state.leadMinutes,
    ticketType: state.view?.feasible[0]?.ticket ?? "airstrip",
    flightBook: false,
    carryingQty: state.carry * state.carryMultiplierAt(Date.now()),
    arriveEarlySec: Math.round(60 * state.arriveEarlyMin),
    arriveEarlyOverrides: state.arriveEarlyOverrides,
  });

  const refreshAlerts = async () => {
    try {
      const [leave, restock] = await Promise.all([fetch(LEAVE_ALERTS_URL), fetch(RESTOCK_ALERTS_URL)]);
      if (leave.ok && restock.ok) {
        state.armed = {
          leave: planSlotAlerts((await leave.json()).alerts ?? []),
          restock: planSlotAlerts((await restock.json()).alerts ?? []),
        };
      }
    } catch {}
    render();
  };

  const loadLeadMinutes = async () => {
    try {
      const prefs = (await (await fetch("/api/ui-prefs")).json()).prefs ?? {};
      const lead = prefs.dp_plan_alert_lead;
      if (Number.isInteger(lead) && lead >= 1 && lead <= 60) state.leadMinutes = lead;
    } catch {}
    render();
  };

  const refreshDrugCooldown = async () => {
    try {
      state.playerId ??= (await (await fetch("/api/shell")).json()).session?.playerId ?? null;
      if (state.playerId !== null) {
        const bars = await (await fetch(`/api/members/${state.playerId}/bars`)).json();
        const sec = bars.cooldowns?.drug;
        state.drugReadyAt = Number.isFinite(sec) ? Date.now() + 1000 * sec : null;
      }
    } catch {}
    state.replan?.();
    render();
  };

  const refreshOc = async () => {
    try {
      const res = await fetch(CHECKPOINTS_URL);
      if (res.ok) {
        const at = (await res.json()).ocReadyAt;
        state.ocAt = Number.isFinite(at) ? at : null;
      }
    } catch {}
    render();
  };

  const refreshMarket = async () => {
    try {
      const [bazaar, live, shops] = await Promise.all(MARKET_URLS.map(async (url) => {
        const res = await fetch(url);
        if (!res.ok) throw new Error(url);
        return res.json();
      }));
      state.market = marketFrom(bazaar, live, shops);
      state.replan?.();
    } catch {}
  };

  const openTorn = async () => {
    try {
      const [live, travel, { predictions }] = await Promise.all([LIVE_URL, TRAVEL_URL, PREDICTIONS_URL].map(async (url) => {
        const res = await fetch(url);
        if (!res.ok) throw new Error(url);
        return res.json();
      }));
      location.assign(TORN_TRAVEL_URL + restockHash(live, landingRestocks(travel, live, predictions, state.shopItems, state.restockAfter)));
    } catch {
      state.message = "Could not read the restock times. Try again.";
      render();
    }
  };

  const refreshTravel = async () => {
    try {
      const res = await fetch(TRAVEL_URL);
      if (res.ok) {
        const travel = await res.json();
        state.travel = {
          traveling: !!travel.traveling,
          abroad: !travel.traveling && !!travel.abroad,
          name: (travel.traveling ? travel.destination?.name : travel.abroadName) ?? "",
          code: travel.abroadCode ?? null,
          arrivalAt: travel.arrivalAt,
        };
      }
    } catch {}
    render();
  };

  // Adds the trip to (on) or removes it from (off) each kind's plan alert set. Returns true when every kind ends in the wanted state.
  const syncTripDms = async (trip, kinds, on) => {
    const failed = [];
    for (const kind of kinds) {
      try {
        const current = alertFor(trip, kind);
        const others = state.armed[kind].filter((a) => a !== current).map((a) => alertPayload(a, kind));
        const res = await fetch(PLAN_ALERTS_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ trips: on ? [...others, tripPayload(trip)] : others, options: alertOptions(kind) }),
        });
        const body = await res.json().catch(() => null);
        if (res.status === 409) {
          state.message = "Discord is not linked on torn-intel.";
          return false;
        }
        if (res.ok && body) {
          state.armed = { leave: planSlotAlerts(body.flightAlerts ?? []), restock: planSlotAlerts(body.restockAlerts ?? []) };
          if (body.skippedOverCap > 0) state.message = "Alert limit reached. Delete a few alerts first.";
          else if (on && body.alreadySent > 0) state.message = `The ${kind} DM for this trip already went out.`;
        }
        if (!alertFor(trip, kind) !== !on) failed.push(kind);
      } catch {
        failed.push(kind);
      }
    }
    if (failed.length && !state.message) {
      state.message = `Could not ${on ? "set" : "cancel"} the ${failed.join(" and ")} DM. ${on ? "Uncheck and check again" : "Uncheck"} to retry.`;
    }
    return failed.length === 0;
  };

  // Panel

  const CSS = `
    :host { all: initial; }
    .panel { width: 350px; max-height: 70vh; display: flex; flex-direction: column; overflow: hidden;
      font: 12px/1.4 system-ui, -apple-system, "Segoe UI", sans-serif; color: #e5e7eb;
      background: #0f172a; border: 1px solid #334155; border-radius: 10px; box-shadow: 0 10px 30px rgba(0,0,0,.45); }
    header { display: flex; align-items: center; gap: 8px; padding: 8px 12px; border-bottom: 1px solid #1e293b; }
    .title { flex: 1; font-weight: 600; }
    .mode { color: #94a3b8; font-size: 11px; }
    button { font: inherit; color: #e2e8f0; background: #1e293b; border: 1px solid #334155; border-radius: 6px; padding: 1px 8px; cursor: pointer; }
    button:disabled { opacity: .4; cursor: default; }
    button.on { color: #f8fafc; background: rgba(37, 99, 235, .25); border-color: #3b82f6; }
    .body { overflow: auto; }
    section { padding: 8px 12px; border-bottom: 1px solid #1e293b; }
    ul { list-style: none; margin: 0; padding: 0; }
    .row { display: grid; grid-template-columns: auto 1fr; align-items: center; gap: 6px; margin: 1px 0; padding: 2px 4px;
      border: 1px solid transparent; border-radius: 6px; color: #94a3b8; }
    .row.on { color: #f8fafc; }
    .row.clash { opacity: .45; }
    .row.dm-on { background: rgba(37, 99, 235, .25); border-color: #3b82f6; }
    .row.dm-failed { background: rgba(220, 38, 38, .22); border-color: #ef4444; }
    .row.first { background: rgba(120, 53, 15, .45); border-color: #92400e; }
    .row.conflict { background: rgba(255, 30, 30, .7); border-color: #ff6b6b; }
    .row.conflict span { color: #fff; }
    label, .cols { display: grid; grid-template-columns: 16px 32px repeat(3, 38px); align-items: center; gap: 6px; font-variant-numeric: tabular-nums; }
    label { cursor: pointer; }
    .dest { color: #cbd5e1; font-weight: 600; }
    .buy { color: #64748b; }
    .head { color: #64748b; font-size: 10px; text-transform: uppercase; letter-spacing: .04em; }
    .head .profit { color: inherit; }
    .xanax { display: flex; align-items: center; gap: 8px; padding: 2px 0 2px 27px; color: #ea580c; font-weight: 600; font-variant-numeric: tabular-nums; }
    .xanax::after { content: ""; flex: 1; border-top: 1px dashed #ea580c; opacity: .6; }
    .xan { color: #ea580c; font-weight: 600; }
    .ocline { display: flex; align-items: center; gap: 8px; padding: 2px 0 2px 27px; color: #a855f7; font-weight: 600; font-variant-numeric: tabular-nums; }
    .ocline::after { content: ""; flex: 1; border-top: 1px dashed #a855f7; opacity: .6; }
    .oc { color: #a855f7; font-weight: 600; }
    .profit { white-space: nowrap; color: #34d399; font-variant-numeric: tabular-nums; }
    .empty { margin: 0; color: #64748b; }
    footer { display: grid; gap: 2px; padding: 8px 12px; }
    .hint { color: #64748b; font-size: 11px; }
    .msg { color: #fbbf24; }
    .key { display: flex; gap: 6px; padding: 6px 12px; border-bottom: 1px solid #1e293b; }
    .key input { flex: 1; min-width: 0; font: inherit; color: #e2e8f0; background: #1e293b; border: 1px solid #334155; border-radius: 6px; padding: 1px 6px; }
    .collapsed .body, .collapsed footer, .collapsed .key { display: none; }
  `;

  let host = null;
  let root = null;
  let frame = 0;

  const conflictOf = (c, view) =>
    [...view.chosen, ...view.fixed].find(
      (t) => t.id !== c.id && overlaps(c, t, view.restMs),
    ) ?? null;

  const rowHtml = (c, view) => {
    const selected = view.chosen.some((t) => t.id === c.id);
    const clash = selected ? null : conflictOf(c, view);
    const inConflict = view.conflicts.some((pair) => pair.some((t) => t.id === c.id));
    const tone = inConflict ? "conflict" : selected ? dmTone(armedKindsOf(c).length, state.dmFailed.has(c.id)) : "";
    const xanaxAt = state.drugReadyAt;
    const leaveTone = xanaxBeforeBuy(c, xanaxAt) ? ' class="xan"' : "";
    const backClasses = [
      xanaxAt !== null && c.buyAt <= xanaxAt && xanaxAt < c.returnAt ? "xan" : "",
      inFlight(c, state.ocAt) ? "oc" : "",
    ].filter(Boolean);
    const backTone = backClasses.length ? ` class="${backClasses.join(" ")}"` : "";
    return `<li class="row${selected ? " on" : ""}${clash ? " clash" : ""}${tone ? ` ${tone}` : ""}${isUkNow(c) ? " first" : ""}">
      <label><input type="checkbox" data-act="trip" data-id="${c.id}"${selected ? " checked" : ""}${clash || state.busy ? " disabled" : ""}>
        <span class="dest">${destOf(c.country)}</span><span${leaveTone}>${leaveText(c, state.windowStart)}</span><span class="buy">${buyText(c)}</span><span${backTone}>${hm(c.returnAt)}</span></label>
      <span class="profit">${profitText(c)}</span>
    </li>`;
  };

  const HEAD_HTML = `<li class="row head"><span class="cols"><span></span><span>Dest</span><span>Leave</span><span>Buy</span><span>Back</span></span>
    <span class="profit">Profit</span></li>`;

  const lineHtml = (cls, at, label) => {
    const now = Date.now();
    return `<li class="${cls}">${at <= now ? `${hm(now)} ${label} ready` : `${hm(at)} ${label}`}</li>`;
  };

  const listHtml = (view) => {
    const rows = shownRows(view, state.hideBelowNow, state.drugReadyAt);
    if (!rows.length) {
      return `<p class="empty">${view.periodEnd === null ? "No flight fits in the next 24h" : `No flight fits before ${hm(view.periodEnd)}`}</p>`;
    }
    const lines = [
      { at: state.drugReadyAt, cls: "xanax", label: "Xanax" },
      { at: state.ocAt, cls: "ocline", label: "OC" },
    ]
      .filter((l) => l.at !== null)
      .map((l) => ({ index: lineIndex(rows, l.at), at: l.at, html: lineHtml(l.cls, l.at, l.label) }))
      .sort((a, b) => a.index - b.index || a.at - b.at);
    const items = [];
    rows.forEach((c, i) => {
      lines.filter((l) => l.index === i).forEach((l) => items.push(l.html));
      items.push(rowHtml(c, view));
    });
    lines.filter((l) => l.index === rows.length).forEach((l) => items.push(l.html));
    return `<ul>${HEAD_HTML}${items.join("")}</ul>`;
  };

  const panelHtml = (view) => {
    const listed = view.chosen.filter((t) => inPeriod(t, view));
    const total = listed.reduce((sum, t) => sum + t.profit, 0);
    const conflictNotes = view.conflicts.map((pair) => conflictText(pair, state.windowStart));
    const notes = [...conflictNotes, ...(state.message && !(conflictNotes.length && state.message === TIMELINE_NOTE) ? [state.message] : [])];
    return `<div class="panel${state.collapsed ? " collapsed" : ""}">
      <header>
        <span class="title">Trips <span class="mode">${statusText(state.travel, view.feasible[0]?.ticket ?? "airstrip", Date.now())}</span></span>
        ${showApiButton(!!GM_getValue(TICKTICK_KEY, ""), state.tickTickKeyBad) ?`<button data-act="api">API</button>` : ""}
        <button data-act="torn">Torn</button>
        <button data-act="xanax">Xanax</button>
        <button data-act="now"${state.hideBelowNow ? ' class="on"' : ""}>&lt;NOW</button>
        <button data-act="collapse">${state.collapsed ? "+" : "-"}</button>
      </header>
      ${state.keyOpen ? `<div class="key"><input type="password" data-act="key" placeholder="TickTick API key"><button data-act="save">Save</button></div>` : ""}
      ${state.xanaxOpen ? `<div class="key"><input type="text" data-act="xanax-price" placeholder="Xanax fixed price, empty for bazaar"><button data-act="save-xanax">Save</button></div>` : ""}
      <div class="body"><section>${listHtml(view)}</section></div>
      <footer>
        <div>${footerText(listed.length, total, withXanaxPrice(state.market, savedXanaxPrice()))}</div>
        <div class="hint">DM = Discord leave DM ${state.leadMinutes}m before leave + restock DM</div>
        ${notes.map((note) => `<div class="msg">${note}</div>`).join("")}
      </footer>
    </div>`;
  };

  const mount = () => {
    host = document.createElement("div");
    host.style.cssText = "position:fixed;right:16px;bottom:16px;z-index:2147483000;";
    root = host.attachShadow({ mode: "open" });
    root.addEventListener("change", (e) => {
      const el = e.target;
      if (el.dataset?.act === "trip") toggleTrip(el.dataset.id);
    });
    root.addEventListener("click", (e) => {
      const el = e.target.closest?.("button");
      if (!el) return;
      if (el.dataset.act === "api") {
        state.keyOpen = true;
        render();
      }
      if (el.dataset.act === "save") saveApiKey();
      if (el.dataset.act === "torn") openTorn();
      if (el.dataset.act === "xanax") {
        state.xanaxOpen = true;
        render();
      }
      if (el.dataset.act === "save-xanax") saveXanaxPrice();
      if (el.dataset.act === "now") {
        state.hideBelowNow = !state.hideBelowNow;
        render();
      }
      if (el.dataset.act === "collapse") {
        state.collapsed = !state.collapsed;
        render();
      }
    });
    document.body.appendChild(host);
  };

  function render() {
    const onPlanner = state.view && !state.view.hidden && location.pathname.startsWith("/dashboard/stocks");
    if (!onPlanner || !document.body) {
      if (host) host.style.display = "none";
      return;
    }
    if (!host) mount();
    host.style.display = "";
    const scroll = root.querySelector(".body")?.scrollTop ?? 0;
    const drafts = [...root.querySelectorAll(".key input")].map((el) => ({ act: el.dataset.act, value: el.value, focused: root.activeElement === el }));
    root.innerHTML = `<style>${CSS}</style>${panelHtml(state.view)}`;
    const body = root.querySelector(".body");
    if (body) body.scrollTop = scroll;
    for (const draft of drafts) {
      const input = root.querySelector(`[data-act="${draft.act}"]`);
      if (!input) continue;
      input.value = draft.value;
      if (draft.focused) input.focus();
    }
  }

  function scheduleRender() {
    if (!frame) {
      frame = requestAnimationFrame(() => {
        frame = 0;
        render();
      });
    }
  }

  setInterval(render, 30e3);
  setInterval(() => {
    if (!state.view) return;
    refreshMarket();
    refreshAlerts();
    refreshDrugCooldown();
    refreshOc();
    refreshTravel();
  }, 120e3);

  // Module patching

  const EXPORT_PATCHES = {
    [PLAN_MODULE]: { X: wrapPlanDay, T: wrapBuildCandidates, p: keepCheckTrips },
    [SOURCE_MODULE]: { c: wrapBuildSources },
    [PREF_MODULE]: { p: keepPlanPrefs },
    [SHOP_MODULE]: { w: keepShopItems },
    [RESTOCK_MODULE]: { J: keepRestockAfter },
  };

  const patchExportList = (list, patches, moduleId) => {
    const out = [...list];
    for (let i = 0; i < out.length; i += 3) {
      const wrap = patches[out[i]];
      if (wrap && out[i + 1] === 0 && typeof out[i + 2] === "function") {
        out[i + 2] = wrap(out[i + 2]);
        state.patched.push(`${moduleId}.${out[i]}`);
      }
    }
    return out;
  };

  const wrapFactory = (factory, ids) =>
    function (ctx) {
      const proxy = new Proxy(ctx, {
        get(target, prop) {
          const value = target[prop];
          if (prop === "s") {
            return (list, id) => {
              const moduleId = id ?? ids[0];
              const patches = EXPORT_PATCHES[moduleId];
              return value.call(target, patches ? patchExportList(list, patches, moduleId) : list, id);
            };
          }
          return typeof value === "function" ? value.bind(target) : value;
        },
      });
      return factory.call(this, proxy);
    };

  // A module list is module ids, each group followed by its factory; a chunk carries it flat or as a nested list.
  const patchModules = (list) => {
    let ids = [];
    return list.map((item) => {
      if (typeof item === "number") {
        ids.push(item);
        return item;
      }
      if (typeof item === "function") {
        const hit = ids.some((id) => EXPORT_PATCHES[id]);
        const factoryIds = ids;
        ids = [];
        return hit ? wrapFactory(item, factoryIds) : item;
      }
      return Array.isArray(item) ? patchModules(item) : item;
    });
  };
  const patchChunk = (entry) => (Array.isArray(entry) ? [entry[0], ...patchModules(entry.slice(1))] : entry);

  const wrapPush = (target) => {
    const push = target.push;
    target.push = (...entries) => push.apply(target, entries.map(patchChunk));
    return target;
  };

  // Before the runtime boots, TURBOPACK must stay an Array; the runtime then replaces it with { push }.
  let current = page.TURBOPACK;
  if (current === undefined) current = [];
  wrapPush(current);
  Object.defineProperty(page, "TURBOPACK", {
    configurable: true,
    get: () => current,
    set: (next) => {
      current = next && typeof next.push === "function" ? wrapPush(next) : next;
    },
  });
})();
