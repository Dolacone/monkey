// ==UserScript==
// @name         Torn: Quick Purchase
// @namespace    quick-purchase
// @version      1.7.2
// @description  Per-country self-hosp, sell and buy choices; alert when the target abroad item restocks; each click on the travel message bar (or q / space) packs at the travel agency, self-hosps in flight, and abroad meds out, sells the packed item, and buys the target
// @author       Dolacone
// @match        https://www.torn.com/page.php?sid=travel*
// @downloadURL  https://raw.githubusercontent.com/Dolacone/monkey/refs/heads/master/quick-purchase/quick-purchase.js
// @updateURL    https://raw.githubusercontent.com/Dolacone/monkey/refs/heads/master/quick-purchase/quick-purchase.js
// @grant        none
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';

  // ---- Settings (REQ-002) ----

  const STORAGE_KEY = 'quickPurchase.countries';
  const SOUND_URL = 'https://cdn.pixabay.com/download/audio/2024/05/23/audio_336d55dfa8.mp3?filename=servant-bell-ring-2-211683.mp3';
  const FIELDS = [['hosp', 'Self-hosp'], ['sell', 'Sell'], ['buy', 'Buy']];
  const BLOOD_BAGS = 'Blood Bag A+ & O+';

  // REQ-002 #3-4: black market items to sell and shop items to buy, keyed by Torn's country name.
  const COUNTRY_ITEMS = {
    Mexico: {
      sell: ['Obsidian Point', 'Opium', 'Shrooms', 'Speed', 'Vicodin'],
      buy: ['9mm Uzi', 'AK-47', 'ArmaLite M-15A4', 'Axe', 'Bolt Cutters', 'Bottle of Tequila', 'Card Skimmer', 'Claymore Mine', 'Cobra Derringer', 'Crazy Straw', 'Dahlia', 'Desert Eagle', 'Flak Jacket', 'Flare Gun', 'Heckler & Koch SL8', 'Jaguar Plushie', 'Kevlar Gloves', 'Leather Bullwhip', 'M249 SAW', 'Mayan Statue', 'Minigun', 'Ninja Claws', 'Obsidian Point', 'Opium', 'Outer Tactical Vest', 'Samurai Sword', 'Shrooms', 'Speed', 'Springfield 1911', 'Taser', 'Trench Coat', 'Vicodin', 'Yucca Plant', 'Zip Ties'],
    },
    'Cayman Islands': {
      sell: ['Bearer Bond', 'Cannabis', 'Speed'],
      buy: ['Banana Orchid', 'Bearer Bond', 'Bikini', 'Cannabis', 'Diamond Bladed Knife', 'Diving Gloves', 'Flippers', 'Harpoon', 'Naval Cutlass', 'Nodding Turtle', 'Snorkel', 'Speed', 'Speedo', 'Steel Drum', 'Stingray Plushie', 'Tavor TAR-21', 'Trout', 'Wetsuit'],
    },
    Canada: {
      sell: ['Bear Gall', 'Cannabis', 'Ecstasy', 'Insulin', 'Ketamine', 'Opium', 'PCP', 'Quartz Point', 'Xanax'],
      buy: ['Aluminum Plate', 'Bear Gall', 'Cannabis', 'Crocus', 'Dog Treats', 'Ecstasy', 'Fire Hydrant', 'Hockey Stick', 'Ice Pick', 'Insulin', 'Ithaca 37', 'Ketamine', 'Lorcin 380', 'Mountie Hat', 'Opium', 'PCP', 'PVC Cards', 'Quartz Point', 'Safety Boots', 'Wolverine Plushie', 'Xanax'],
    },
    Hawaii: {
      sell: ['Basalt Point', 'Cannabis', 'LSD', 'PCP', 'Shark Fin', 'Speed', 'Turtle Shell'],
      buy: ['Basalt Point', 'Bushmaster Carbon 15', 'Cannabis', 'Coconut Bra', 'HEG', 'Large Suitcase', 'LSD', 'Medium Suitcase', 'Orchid', 'PCP', 'Pele Charm', 'Shark Fin', 'Small Suitcase', 'Speed', 'Taurus', 'Turtle Shell', 'Type 98 Anti Tank'],
    },
    'United Kingdom': {
      sell: ['Cannabis', 'Chert Point', 'Ecstasy', 'Ketamine', 'Opium', 'Xanax'],
      buy: ['Cannabis', 'Chert Point', 'Claymore Sword', 'Cricket Bat', 'Crossbow', 'Dart Board', 'Ecstasy', 'Enfield SA-80', 'Flail', 'Frying Pan', 'Grenade', 'Heather', 'Inkwell', 'Ketamine', 'Model Space Ship', 'Nessie Plushie', 'Opium', 'Paper Weight', 'Red Fox Plushie', 'Sextant', 'Ship in a Bottle', 'Stick Grenade', "Tailor's Dummy", 'WWII Helmet', 'Xanax'],
    },
    Argentina: {
      sell: ['Cannabis', 'Chalcedony Point', 'Meteorite Fragment', 'Patagonian Fossil', 'Shrooms'],
      buy: ['Cannabis', 'Ceibo Flower', 'Chalcedony Point', 'Compass', 'Flamethrower', 'Lighter', 'Liquid Body Armor', 'Macana', 'Meteorite Fragment', 'Monkey Plushie', 'Patagonian Fossil', 'Shrooms', 'Soccer Ball', 'Tear Gas', 'Throwing Knife'],
    },
    Switzerland: {
      sell: ['Ephedrine Powder', 'Ergotamine Ampoule', 'LSD', 'Safrole Oil', 'Shrooms'],
      buy: ['Chamois Plushie', 'Dozen White Roses', 'Edelweiss', 'Ephedrine Powder', 'Ergotamine Ampoule', 'Flash Grenade', 'Jackhammer', 'LSD', 'Neumune Tablet', 'Safrole Oil', 'Shrooms', 'SIG 552', 'Snowboard', 'Swiss Army Knife'],
    },
    Japan: {
      sell: ['Cannabis', 'Counterfeit Manga', 'Ecstasy', 'Speed', 'Vicodin', 'Whale Meat', 'Xanax'],
      buy: ['Bonded Latex', 'Bottle of Sake', 'BT MP9', 'Cannabis', 'Chain Whip', 'Cherry Blossom', 'Chopsticks', 'Counterfeit Manga', 'Ecstasy', 'Flexible Body Armor', 'Glow Stick', 'Hydrochloric Acid', 'Kabuki Mask', 'Kama', 'Kodachi', 'Maneki Neko', 'Metal Nunchaku', 'Ninja Star', 'Sai', 'Sensu', 'Speed', 'Sumo Doll', 'Vicodin', 'Whale Meat', 'Wooden Nunchaku', 'Xanax', 'Yakitori Lantern'],
    },
    China: {
      sell: ['Blank Casino Chips', 'Ketamine', 'Opium', 'Pangolin Scales', 'Speed', 'Tiger Bone Powder'],
      buy: ['Blank Casino Chips', 'Blowgun', 'Bo Staff', 'Construction Helmet', 'Fireworks', 'Guandao', 'Jade Buddha', 'Katana', 'Ketamine', 'Magnesium Shavings', 'Opium', 'Panda Plushie', 'Pangolin Scales', 'Peony', 'Printing Paper', 'Qsz-92', 'SKS Carbine', 'Speed', 'Stick of Dynamite', 'Tiger Bone Powder', 'Twin Tiger Hooks', 'Wushu Double Axes'],
    },
    UAE: {
      sell: ['Ambergris Lump', 'Natural Pearls', 'Opium', 'Speed', 'Vicodin'],
      buy: ['Ambergris Lump', 'Camel Plushie', 'Gold Laptop', 'Gold Plated AK-47', 'Handbag', 'Natural Pearls', 'Opium', 'Pink Mac-10', 'Potassium Nitrate', 'Proda Sunglasses', 'Speed', 'Sports Shades', 'Sports Sneakers', 'Tribulus Omanense', 'Vicodin'],
    },
    'South Africa': {
      sell: ['Cannabis', 'Ketamine', 'Opium', 'Quartzite Point', 'Raw Ivory', 'Speed', 'Uncut Diamonds', 'Xanax'],
      buy: ['African Violet', 'Afro Comb', 'Cannabis', 'Combat Boots', 'Combat Gloves', 'Combat Helmet', 'Combat Pants', 'Combat Vest', 'Elephant Statue', 'Ketamine', 'Knuckle Dusters', 'Lion Plushie', 'Mag 7', 'Opium', 'Quartzite Point', 'Raw Ivory', 'Smoke Grenade', 'Spear', 'Speed', 'Uncut Diamonds', 'Vektor CR-21', 'Xanax'],
    },
  };

  // REQ-002 #2-4: one country's choices as the items the actions use; null means none.
  function itemsFor(choice) {
    const blood = choice.hosp === BLOOD_BAGS;
    return {
      hosp: blood ? 'Blood Bag : A+' : null,
      med: blood ? 'Blood Bag : O+' : null,
      sell: choice.sell || null,
      target: choice.buy || null,
    };
  }

  // REQ-002 #1: abroad "You are in <country> and have ..."; in flight "<from> to <to>.".
  function barCountry(text) {
    const s = String(text || '').trim();
    return (/You are in (.+?) and have/.exec(s) || /^.+? to (.+?)\./.exec(s))?.[1] ?? null;
  }

  // ---- Restock times (REQ-007) ----

  const RESTOCK_KEY = 'quickPurchase.restock';
  const COUNTRY_CODES = {
    Mexico: 'mex', 'Cayman Islands': 'cay', Canada: 'can', Hawaii: 'haw', 'United Kingdom': 'uni', Argentina: 'arg',
    Switzerland: 'swi', Japan: 'jap', China: 'chi', UAE: 'uae', 'South Africa': 'sou',
  };

  // REQ-007 #3: Torn's item id of every buy choice.
  const ITEM_IDS = {
    '9mm Uzi': 108, 'African Violet': 282, 'Afro Comb': 406, 'AK-47': 26, 'Aluminum Plate': 1348, 'Ambergris Lump': 1495, 'ArmaLite M-15A4': 399, Axe: 8,
    'Banana Orchid': 617, 'Basalt Point': 1502, 'Bear Gall': 1484, 'Bearer Bond': 1482, Bikini: 624, 'Blank Casino Chips': 327, Blowgun: 244, 'Bo Staff': 245,
    'Bolt Cutters': 159, 'Bonded Latex': 1333, 'Bottle of Sake': 294, 'Bottle of Tequila': 426, 'BT MP9': 233, 'Bushmaster Carbon 15': 241, 'Camel Plushie': 384, Cannabis: 196,
    'Card Skimmer': 1125, 'Ceibo Flower': 271, 'Chain Whip': 234, 'Chalcedony Point': 1503, 'Chamois Plushie': 273, 'Cherry Blossom': 277, 'Chert Point': 1501, Chopsticks: 429,
    'Claymore Mine': 229, 'Claymore Sword': 217, 'Cobra Derringer': 177, 'Coconut Bra': 430, 'Combat Boots': 653, 'Combat Gloves': 654, 'Combat Helmet': 651, 'Combat Pants': 652,
    'Combat Vest': 332, Compass: 407, 'Construction Helmet': 643, 'Counterfeit Manga': 1492, 'Crazy Straw': 432, 'Cricket Bat': 438, Crocus: 263, Crossbow: 218,
    Dahlia: 260, 'Dart Board': 431, 'Desert Eagle': 20, 'Diamond Bladed Knife': 614, 'Diving Gloves': 626, 'Dog Treats': 1361, 'Dozen White Roses': 435, Ecstasy: 197,
    Edelweiss: 272, 'Elephant Statue': 280, 'Enfield SA-80': 219, 'Ephedrine Powder': 1489, 'Ergotamine Ampoule': 1491, 'Fire Hydrant': 410, Fireworks: 246, Flail: 397,
    'Flak Jacket': 178, Flamethrower: 255, 'Flare Gun': 230, 'Flash Grenade': 222, 'Flexible Body Armor': 334, Flippers: 622, 'Frying Pan': 439, 'Glow Stick': 437,
    'Gold Laptop': 381, 'Gold Plated AK-47': 382, Grenade: 220, Guandao: 400, Handbag: 387, Harpoon: 613, Heather: 267, 'Heckler & Koch SL8': 231,
    HEG: 242, 'Hockey Stick': 262, 'Hydrochloric Acid': 1249, 'Ice Pick': 402, Inkwell: 1246, Insulin: 1483, 'Ithaca 37': 252, Jackhammer: 223,
    'Jade Buddha': 275, 'Jaguar Plushie': 258, 'Kabuki Mask': 278, Kama: 236, Katana: 247, Ketamine: 198, 'Kevlar Gloves': 640, 'Knuckle Dusters': 4,
    Kodachi: 237, 'Large Suitcase': 421, 'Leather Bullwhip': 110, Lighter: 1466, 'Lion Plushie': 281, 'Liquid Body Armor': 333, 'Lorcin 380': 253, LSD: 199,
    'M249 SAW': 31, Macana: 391, 'Mag 7': 225, 'Magnesium Shavings': 1462, 'Maneki Neko': 279, 'Mayan Statue': 259, 'Medium Suitcase': 420, 'Metal Nunchaku': 395,
    'Meteorite Fragment': 1488, Minigun: 63, 'Model Space Ship': 411, 'Monkey Plushie': 269, 'Mountie Hat': 413, 'Natural Pearls': 1496, 'Naval Cutlass': 615, 'Nessie Plushie': 266,
    'Neumune Tablet': 361, 'Ninja Claws': 111, 'Ninja Star': 239, 'Nodding Turtle': 620, 'Obsidian Point': 1499, Opium: 200, Orchid: 264, 'Outer Tactical Vest': 50,
    'Panda Plushie': 274, 'Pangolin Scales': 1494, 'Paper Weight': 416, 'Patagonian Fossil': 1487, PCP: 201, 'Pele Charm': 265, Peony: 276, 'Pink Mac-10': 388,
    'Potassium Nitrate': 1264, 'Printing Paper': 326, 'Proda Sunglasses': 414, 'PVC Cards': 328, 'Qsz-92': 248, 'Quartz Point': 1504, 'Quartzite Point': 1500, 'Raw Ivory': 358,
    'Red Fox Plushie': 268, 'Safety Boots': 645, 'Safrole Oil': 1490, Sai: 238, 'Samurai Sword': 11, Sensu: 433, Sextant: 408, 'Shark Fin': 1485,
    'Ship in a Bottle': 415, Shrooms: 203, 'SIG 552': 398, 'SKS Carbine': 249, 'Small Suitcase': 419, 'Smoke Grenade': 226, Snorkel: 621, Snowboard: 436,
    'Soccer Ball': 270, Spear: 227, Speed: 204, Speedo: 623, 'Sports Shades': 412, 'Sports Sneakers': 386, 'Springfield 1911': 99, 'Steel Drum': 619,
    'Stick Grenade': 221, 'Stick of Dynamite': 335, 'Stingray Plushie': 618, 'Sumo Doll': 427, 'Swiss Army Knife': 224, "Tailor's Dummy": 418, Taser: 175, Taurus: 243,
    'Tavor TAR-21': 612, 'Tear Gas': 256, 'Throwing Knife': 257, 'Tiger Bone Powder': 1498, 'Trench Coat': 107, 'Tribulus Omanense': 385, Trout: 616, 'Turtle Shell': 1486,
    'Twin Tiger Hooks': 250, 'Type 98 Anti Tank': 240, 'Uncut Diamonds': 1497, 'Vektor CR-21': 228, Vicodin: 205, Wetsuit: 625, 'Whale Meat': 1493, 'Wolverine Plushie': 261,
    'Wooden Nunchaku': 235, 'Wushu Double Axes': 251, 'WWII Helmet': 641, Xanax: 206, 'Yakitori Lantern': 434, 'Yucca Plant': 409, 'Zip Ties': 1429,
  };

  // REQ-007 #1: "#qpRestock=<country>.<itemId>.<unix seconds>,..." as { "<country>.<itemId>": seconds }; null without it.
  function restockFromHash(hash) {
    const list = /^#qpRestock=(.+)$/.exec(hash)?.[1];
    if (!list) return null;
    const entries = [...list.matchAll(/([a-z]{3}\.\d+)\.(\d+)/g)].map((m) => [m[1], Number(m[2])]);
    return entries.length ? Object.fromEntries(entries) : null;
  }

  function localTime(at) {
    return new Date(at * 1000).toTimeString().slice(0, 5);
  }

  // REQ-007 #3: "<item> (<local time HH:MM>)"; only the item when there is no time ahead.
  function buyOptionText(name, at, now) {
    return at > now / 1000 ? `${name} (${localTime(at)})` : name;
  }

  // REQ-007 #2: "<minutes>:<seconds> (<local time HH:MM>)"; empty when there is no time ahead.
  function restockText(at, now) {
    const left = Math.ceil(at - now / 1000);
    if (!(left > 0)) return '';
    const two = (n) => String(n).padStart(2, '0');
    return `${two(Math.floor(left / 60))}:${two(left % 60)} (${localTime(at)})`;
  }

  // ---- Restock (REQ-006 #1) ----

  function parseStock(text) {
    const digits = String(text).replace(/[^0-9]/g, '');
    return digits === '' ? null : parseInt(digits, 10);
  }

  function isRestock(prev, now) {
    return prev === undefined ? now > 0 : now > prev;
  }

  // A target without a stock row keeps its last reading.
  function checkRestock(last, stock) {
    return stock === null ? { restocked: false, next: last } : { restocked: isRestock(last, stock), next: stock };
  }

  // ---- Steps (REQ-003 #1, REQ-005 #1) ----

  function packStep(names, free, items) {
    if (items.hosp && !names.includes(items.hosp)) return { act: 'pack', name: items.hosp };
    if (items.med && !names.includes(items.med)) return { act: 'pack', name: items.med };
    if (items.sell && free > 0) return { act: 'fill', name: items.sell };
    return { act: null };
  }

  function abroadStep({ hospital, hasMed, sellCount, inStock }) {
    if (hospital) return hasMed && inStock ? 'med' : null;
    if (sellCount > 0) return 'sell';
    return inStock ? 'buy' : null;
  }

  // REQ-005 #1: up to the target's stock.
  function buyPlan(target, free) {
    return target && target.stock > 0 ? { ...target, amount: Math.min(free, target.stock) } : null;
  }

  // REQ-003 #2: faction copy first.
  function pickOwned(list, name) {
    const named = list.filter((e) => e.name === name && !e.disabled);
    return named.find((e) => e.faction) || named[0] || null;
  }

  // ---- Low cash at the agency (REQ-003 #4-6) ----

  const MIN_CASH = 1000000;

  // An unreadable cash value (NaN) neither blocks nor clears.
  function isLowCash(cash) {
    return cash < MIN_CASH;
  }

  // Entering the agency counts only once cash is readable.
  function lowCashStep({ wasAgency, here, cash, alerted }) {
    if (Number.isNaN(cash)) return { step: null, wasAgency };
    let step = null;
    if (here && !wasAgency && isLowCash(cash)) step = 'alert';
    else if (alerted && cash >= MIN_CASH) step = 'clear';
    return { step, wasAgency: here };
  }

  // ---- Torn replies (REQ-001 #11) ----

  function formatDuration(seconds) {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    return h ? `${h}h ${m}m` : `${m}m`;
  }

  function messageText(html) {
    return String(html || '')
      .replace(/<span[^>]*data-time="(\d+)"[^>]*>\s*<\/span>/g, (_, s) => formatDuration(Number(s)))
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<[^>]+>/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  // ---- Keyboard (REQ-001 #5-8) ----

  const TEXT_INPUT_EXCLUDED = ['button', 'submit', 'reset', 'checkbox', 'radio', 'image', 'file', 'range', 'color'];

  function isEditable(target) {
    if (!target) return false;
    if (target.isContentEditable) return true;
    const tag = String(target.tagName || '').toUpperCase();
    if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
    return tag === 'INPUT' && !TEXT_INPUT_EXCLUDED.includes(String(target.type || 'text').toLowerCase());
  }

  function isTriggerKey(event) {
    if (event.key !== 'q' && event.key !== 'Q' && event.key !== ' ') return false;
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return false;
    return !isEditable(event.target);
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { COUNTRY_ITEMS, itemsFor, barCountry, COUNTRY_CODES, ITEM_IDS, restockFromHash, restockText, buyOptionText, parseStock, isRestock, checkRestock, packStep, abroadStep, buyPlan, pickOwned, isLowCash, lowCashStep, messageText, isTriggerKey };
    return;
  }

  // ---- DOM ----

  const BAR = '.info-msg-cont .msg';
  const FLIGHT_BAR = "section[class*='flightProgressSection___']";
  const AGENCY_BAR = '.qp-bar';
  const ROWS = "[class*='stockTableWrapper___'] li";
  const INVENTORY = "ul[aria-label^='Inventory']";
  const CASH = '#user-money';
  const DESTINATION = "[class*='destDropdownToggler___'] [class*='fromToValue___']";

  const style = document.createElement('style');
  style.textContent =
    '.qp-active{font-size:0 !important}' +
    '.qp-active>strong{display:none !important}' +
    '.qp-status{font-size:12px;font-weight:bold}' +
    '.qp-restock{flex-basis:100%;padding:0 2px;font-size:10px;line-height:12px;white-space:nowrap}' +
    "[class*='cell___']:has(>.qp-restock){flex-wrap:wrap;align-content:center}" +
    '.qp-green{background:#2e7d32 !important;color:#fff !important}' +
    '.qp-settings{margin:0 0 6px;font-size:12px}' +
    '.qp-settings form{display:grid;grid-template-columns:auto 1fr;gap:4px 8px;max-width:420px;margin-top:4px}' +
    '.qp-bar{margin:0 0 6px;padding:6px 8px;border:1px solid #888;border-radius:4px;cursor:pointer;font-size:12px}';
  document.head.appendChild(style);

  const sound = new Audio(SOUND_URL);
  sound.preload = 'auto';

  function loadJson(key) {
    try {
      return JSON.parse(localStorage.getItem(key)) || {};
    } catch (e) {
      return {};
    }
  }

  const carried = restockFromHash(location.hash);
  if (carried) localStorage.setItem(RESTOCK_KEY, JSON.stringify(carried));
  const restockTimes = loadJson(RESTOCK_KEY);

  let choices = loadJson(STORAGE_KEY);
  let lastStock;
  let alerted = false;
  let cashAlerted = false;
  let wasAgency = false;
  let bodyBackground = '';

  function saveChoice(country, choice) {
    choices = { ...choices, [country]: choice };
    lastStock = undefined;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(choices));
  }

  function inFlight() {
    return document.body.dataset.traveling === 'true';
  }

  function atAgency() {
    return !inFlight() && document.body.dataset.country === 'torn' && !!document.querySelector(INVENTORY);
  }

  function currentCountry() {
    if (inFlight()) return barCountry(document.querySelector(FLIGHT_BAR)?.textContent);
    if (atAgency()) return document.querySelector(DESTINATION)?.textContent.trim() || null;
    return barCountry(document.querySelector(BAR)?.textContent);
  }

  function currentItems() {
    return itemsFor(choices[currentCountry()] || {});
  }

  function barSelector() {
    if (inFlight()) return FLIGHT_BAR;
    return atAgency() ? AGENCY_BAR : BAR;
  }

  function show(text) {
    const bar = document.querySelector(barSelector());
    if (!bar) return;
    bar.classList.add('qp-active');
    let status = bar.querySelector('.qp-status');
    if (!status) {
      status = document.createElement('span');
      status.className = 'qp-status';
      bar.appendChild(status);
    }
    status.textContent = text;
  }

  function targetStock(name) {
    if (!name) return null;
    const li = [...document.querySelectorAll(ROWS)].find((r) => r.querySelector("button[class*='itemNameButton___']")?.textContent.trim() === name);
    return { name, li, stock: readStock(li) };
  }

  function readStock(li) {
    const cell = [...(li?.querySelectorAll("[class*='cell___']") || [])].find(
      (c) => c.querySelector("[class*='srOnly___']")?.textContent.trim().toLowerCase() === 'stock'
    );
    return cell ? parseStock(cell.textContent) : null;
  }

  function readCash() {
    return Number(document.querySelector(CASH)?.dataset.money);
  }

  function ping() {
    sound.play().catch((err) => console.log('[QuickPurchase] sound blocked', err));
  }

  // The restock and low-cash alerts share one red background; the original color returns when neither holds it.
  function paintRed() {
    if (!alerted && !cashAlerted) bodyBackground = document.body.style.backgroundColor;
    document.body.style.backgroundColor = 'red';
  }

  function unpaintRed() {
    if (!alerted && !cashAlerted) document.body.style.backgroundColor = bodyBackground;
  }

  function startAlert() {
    paintRed();
    alerted = true;
    document.querySelector(BAR)?.classList.add('qp-green');
    ping();
  }

  function clearAlert() {
    if (!alerted) return;
    alerted = false;
    unpaintRed();
    document.querySelector(BAR)?.classList.remove('qp-green');
  }

  function startCashAlert() {
    paintRed();
    cashAlerted = true;
    ping();
  }

  function clearCashAlert() {
    cashAlerted = false;
    unpaintRed();
  }

  // ---- Requests ----

  async function travelData(step, { method = 'GET', query = '', body, form } = {}) {
    let payload;
    if (form) {
      payload = new FormData();
      for (const [k, v] of Object.entries(form)) payload.set(k, v);
    } else if (body) {
      payload = JSON.stringify(body);
    }
    const res = await fetch(window.addRFC(`/page.php?sid=travelData&step=${step}${query}`), {
      method,
      credentials: 'same-origin',
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
      body: payload,
    });
    const data = await res.json().catch(() => null);
    const ok = res.ok && !!data && data.success !== false;
    return { ok, data, message: messageText(data?.message) || (ok ? 'done' : 'failed') };
  }

  async function bagSlots() {
    const { data } = await travelData('inventory');
    return data?.slots || [];
  }

  function useItem(slot) {
    return travelData('useItem', { method: 'POST', body: { slotID: slot.ID } });
  }

  // ---- Actions ----

  async function runAgency() {
    const cash = readCash();
    if (isLowCash(cash)) return show(`PACK: blocked, cash $${cash.toLocaleString('en-US')} < $${MIN_CASH.toLocaleString('en-US')}`);
    const slots = await bagSlots();
    const names = slots.filter((s) => s.item).map((s) => s.item.name);
    const step = packStep(names, slots.filter((s) => !s.item).length, currentItems());
    if (!step.act) return show('PACK: packed');
    const found = await travelData('searchItem', { method: 'POST', form: { q: step.name } });
    const hit = pickOwned(found.data?.list || [], step.name);
    if (!hit) return show(`PACK: no ${step.name} owned`);
    const res = step.act === 'pack'
      ? await travelData('addSlotItem', { method: 'POST', body: hit.faction ? { itemID: hit.id, factionItem: '1' } : { itemID: hit.id } })
      : await travelData('fillSlotItems', { method: 'POST', body: { itemID: hit.id } });
    show(`PACK ${step.name}: ${res.message}`);
  }

  async function runFlight() {
    const { hosp } = currentItems();
    if (!hosp) return show('HOSP: off');
    const slot = (await bagSlots()).find((s) => s.item?.name === hosp);
    if (!slot) return show(`HOSP: no ${hosp} in bag`);
    show(`HOSP: ${(await useItem(slot)).message}`);
  }

  async function runAbroad() {
    const items = currentItems();
    const slots = await bagSlots();
    const medSlot = items.med && slots.find((s) => s.item?.name === items.med);
    const sellSlots = items.sell ? slots.filter((s) => s.item?.name === items.sell) : [];
    const plan = buyPlan(targetStock(items.target), slots.filter((s) => !s.item).length);
    const step = abroadStep({
      hospital: document.body.dataset.layout === 'hospital',
      hasMed: !!medSlot,
      sellCount: sellSlots.length,
      inStock: !!plan,
    });

    if (step === 'med') return show(`MED OUT: ${(await useItem(medSlot)).message}`);
    if (step === 'sell') {
      const res = await travelData('sellItem', { method: 'POST', body: { slotID: sellSlots[0].ID, amount: sellSlots.length } });
      return show(`SELL ${sellSlots.length}x ${items.sell}: ${res.message}`);
    }
    if (step === 'buy') {
      const itemId = plan.li.querySelector("form[id^='item-'][id$='-form']").id.split('-')[1];
      const res = await travelData('buy', { query: `&itemID=${itemId}&amount=${plan.amount}` });
      if (res.ok) clearAlert();
      return show(`BUY ${plan.amount}x ${plan.name}: ${res.message}`);
    }
    show('nothing to do');
  }

  async function trigger() {
    if (inFlight()) await runFlight();
    else if (atAgency()) await runAgency();
    else await runAbroad();
    window.dispatchEvent(new Event('focus'));
  }

  // ---- Events ----

  function onBarClick(event) {
    if (event.target.closest(barSelector())) trigger();
  }

  let suppressSpaceUp = false;

  function onKeyDown(event) {
    if (!document.querySelector(barSelector()) || !isTriggerKey(event)) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.key === ' ') suppressSpaceUp = true;
    trigger();
  }

  function onKeyUp(event) {
    if (event.key !== ' ' || !suppressSpaceUp) return;
    suppressSpaceUp = false;
    event.preventDefault();
    event.stopPropagation();
  }

  // ---- Settings table (REQ-002) and agency bar (REQ-003 #3) ----

  let shownCountry;

  function settingsTable(country) {
    const title = document.createElement('div');
    title.textContent = `Quick Purchase: ${country || 'no destination'}`;
    const lists = COUNTRY_ITEMS[country];
    if (!lists) return [title];
    const options = { hosp: [BLOOD_BAGS], sell: lists.sell, buy: lists.buy };
    const saved = choices[country] || {};
    const form = document.createElement('form');
    for (const [key, text] of FIELDS) {
      const label = document.createElement('label');
      label.textContent = text;
      label.htmlFor = `qp-${key}`;
      const select = document.createElement('select');
      select.id = `qp-${key}`;
      select.name = key;
      select.append(new Option('', ''), ...options[key].map((o) => new Option(o, o)));
      select.value = saved[key] || '';
      form.append(label, select);
    }
    form.addEventListener('change', () => saveChoice(country, Object.fromEntries(FIELDS.map(([k]) => [k, form.elements[k].value]))));
    return [title, form];
  }

  // REQ-002 #6: rebuilt only when the current country changes.
  function renderSettings() {
    const root = document.querySelector('#travel-root');
    if (!root) return;
    let box = document.querySelector('.qp-settings');
    if (!box) {
      box = document.createElement('div');
      box.className = 'qp-settings';
      root.before(box);
      shownCountry = undefined;
    }
    const country = currentCountry();
    if (country === shownCountry) return;
    shownCountry = country;
    box.replaceChildren(...settingsTable(country));
    renderBuyOptions();
  }

  function renderAgencyBar() {
    const bar = document.querySelector(AGENCY_BAR);
    if (!atAgency()) return bar?.remove();
    const box = document.querySelector('.qp-settings');
    if (bar || !box) return;
    const el = document.createElement('div');
    el.className = 'qp-bar';
    el.textContent = 'Quick Purchase: click (or q / space) to pack the next item';
    box.after(el);
  }

  // REQ-007 #3: the option values stay the item names, so the saved choice is unchanged.
  function renderBuyOptions() {
    const code = COUNTRY_CODES[shownCountry];
    for (const option of document.querySelectorAll('#qp-buy option')) {
      const text = buyOptionText(option.value, restockTimes[`${code}.${ITEM_IDS[option.value]}`], Date.now());
      if (option.textContent !== text) option.textContent = text;
    }
  }

  // REQ-007 #2: the item id comes from the name button, which every row has, sold out or not.
  function renderRestock() {
    const code = COUNTRY_CODES[currentCountry()];
    for (const button of document.querySelectorAll(`${ROWS} button[class*='itemNameButton___']`)) {
      const id = /^item-(\d+)-/.exec(button.getAttribute('aria-controls'))?.[1];
      const text = restockText(restockTimes[`${code}.${id}`], Date.now());
      let el = button.parentElement.querySelector('.qp-restock');
      if (!text) {
        el?.remove();
        continue;
      }
      if (!el) {
        el = document.createElement('span');
        el.className = 'qp-restock';
        button.after(el);
      }
      if (el.textContent !== text) el.textContent = text;
    }
  }

  function onMutation() {
    renderSettings();
    renderAgencyBar();
    const cashCheck = lowCashStep({ wasAgency, here: atAgency(), cash: readCash(), alerted: cashAlerted });
    wasAgency = cashCheck.wasAgency;
    const cashStep = cashCheck.step;
    if (cashStep === 'alert') startCashAlert();
    else if (cashStep === 'clear') clearCashAlert();
    const bar = document.querySelector(BAR);
    if (!bar) return;
    if (alerted) bar.classList.add('qp-green');
    const target = targetStock(currentItems().target);
    if (!target) return;
    const { restocked, next } = checkRestock(lastStock, target.stock);
    lastStock = next;
    if (restocked) startAlert();
  }

  document.addEventListener('click', onBarClick, true);
  document.addEventListener('keydown', onKeyDown, true);
  document.addEventListener('keyup', onKeyUp, true);
  new MutationObserver(onMutation).observe(document.body, { childList: true, characterData: true, subtree: true });
  onMutation();
  setInterval(() => {
    renderRestock();
    renderBuyOptions();
  }, 1000);
})();
