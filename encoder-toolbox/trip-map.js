/*
 * 網頁景點地圖：核心邏輯（不碰畫面，瀏覽器和 Node 都能跑）
 *   parseArticle(text)   文章文字（Markdown 或純文字）→ { title, places }
 *   buildRoutes(places)  有座標的地點 → 建議路線（只決定要去哪些點和順序）
 *   checkHours(...)      依文章寫的營業時間，檢查到達時有沒有開
 */
(function (root) {
  'use strict';

  /* ---------- 文字整理 ---------- */
  const half = s => s.replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0));
  const plain = s => half(String(s))
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\((?:[^()]|\([^)]*\))*\)/g, '$1')
    .replace(/<[^>]+>/g, '').replace(/\\([_*#()[\]-])/g, '$1')
    .replace(/[*_`]{1,3}/g, '').replace(/\s+/g, ' ').trim();
  const NUM = /^(?:no\.?\s*)?[#＃【\[（(]?\s*(\d{1,3})\s*[】\]）)]?\s*[.．、:：)）｜|\-–]\s*/i;
  const cleanName = s => plain(s).replace(/^#+\s*/, '').replace(/^[•·▍▎■◆●►▶★☆✦📍📌🔸🔹➤\-–—\s]+/u, '')
    .replace(/^【[^】]{1,20}】\s*(?=.{2})/, '').replace(NUM, '').replace(/^(?:店名|名稱|景點|店家|餐廳名稱)\s*[:：]\s*/, '').replace(/[\s:：｜|]+$/, '').trim();

  /* ---------- 地址 ---------- */
  const CITY = '(?:台北|臺北|新北|桃園|台中|臺中|台南|臺南|高雄|基隆|新竹|嘉義|苗栗|彰化|南投|雲林|屏東|宜蘭|花蓮|台東|臺東|澎湖|金門|連江)[縣市]';
  const TW_ADDR = new RegExp('(?:\\d{3,6}\\s*)?' + CITY + '[^\\s，,。；;（(｜|]{1,8}?[區鄉鎮市](?:[^\\s，,。；;（(｜|]{0,30}?\\d+(?:[-之]\\d+)*\\s*號(?:之\\d+)?(?:\\s*(?:B?\\d+\\s*[樓F]|B\\d))?|[^\\s，,。；;（(｜|]{1,20}?[路街道])');
  const ADDR_LABEL = /^(?:[^\p{L}\p{N}]*)(?:地址|住址|店址|門市地址|地點|位置|address|location)\s*[:：|｜]\s*(.+)$/iu;
  const HOUR_LABEL = /^(?:[^\p{L}\p{N}]*)(?:營業時間|開放時間|參觀時間|時間|營業|opening hours|hours)\s*[:：|｜]\s*(.+)$/iu;
  const ANY_LABEL = /^[^\p{L}\p{N}]*(?:地址|住址|店址|地點|位置|電話|時間|營業|開放|參觀|門票|票價|費用|官網|網站|粉絲|FB|IG|交通|停車|消費|價位|備註|tel|phone|price|website|hours|address|圖片來源|照片來源|image|source)[^:：]{0,8}\s*[:：|｜]/iu;
  const isTW = a => new RegExp(CITY).test(a);
  const hasNo = a => /\d+(?:[-之]\d+)*\s*號/.test(a) || (!/[\u4e00-\u9fff]/.test(a) && /\d/.test(a));
  /* 給定位服務用的地址：去掉樓層和號碼後面的說明 */
  function geoAddr(a) {
    let s = plain(a).replace(/（[^）]*）|\([^)]*\)/g, '').trim();
    const m = s.match(/^(.*?\d+(?:[-之]\d+)*\s*號(?:之\d+)?)/);
    if (m && isTW(s)) return m[1].replace(/^\d{3,6}\s*/, '');
    return isTW(s) ? s.split(/[、，,；;]/)[0].replace(/^\d{3,6}\s*(?=\D)/, '') : s;
  }
  const districtOf = a => { const m = String(a || '').match(new RegExp('(' + CITY + ')([^\\s\\d]{1,3}?[區鄉鎮市])')); return m ? { city: m[1], dist: m[2] } : null; };

  /* ---------- 分類 ---------- */
  const F_NAME = /壽司|麵|飯|粥|豆花|肉圓|咖啡|coffee|cafe|café|餐|食堂|飲食|小吃|料理|燒肉|火鍋|鍋物|早午|甜點|蛋糕|麵包|烘焙|冰|茶(?!山|園)|麻糬|可頌|肉桂|壽喜|牛排|披薩|pizza|bakery|restaurant|bar\b|酒吧|餅|滷味|雞排|牛肉|海鮮|炊事|食光|星巴克|starbucks/i;
  const S_NAME = /博物館|美術館|美學館|紀念館|文化館|故事館|展覽館|水族館|步道|公園|老街|橋$|古道|瀑布|寺$|廟$|宮$|教堂|神社|車站|農場|牧場|森林|海灘|沙灘|燈塔|碼頭|夜市|商圈|聚落|古蹟|古厝|遺址|樂園|動物園|植物園|山$|湖$|潭$|溪$|島$|大榕樹|藝術村|園區|觀景|展望|museum|park|temple|bridge|trail|beach|tower|market/i;
  const B_NAME = /瓷器|陶坊|選物|書店|商店|餐具|伴手禮|旗艦店|百貨|購物|outlet|shop|store|市集|窯$/i;
  const F_BODY = /菜單|早餐|蛋糕|用餐|料理|好吃|美味|必吃|必點|口感|內用|早午餐|甜點|餐廳|湯頭|咖啡|下午茶|招牌|套餐|小吃/g;
  function guessCat(raw, body) {
    const tag = (plain(raw).match(/^【([^】]{1,20})】/) || [])[1] || '', name = cleanName(raw);
    if (/美食|小吃|餐廳|咖啡|甜點|早餐|必吃/.test(tag)) return 'food';
    if (S_NAME.test(name)) return 'sight';
    if (/餐具/.test(name)) return 'shop';
    if (F_NAME.test(name)) return 'food';
    if (B_NAME.test(name)) return 'shop';
    return (String(body || '').match(F_BODY) || []).length >= 3 ? 'food' : 'sight';
  }

  /* ---------- 文章 → 地點 ---------- */
  /* 圖片出處之類的短行，不能當店名 */
  const CREDIT = /^[（(\[]?\s*(?:source|photo|image|credit|圖片|照片|圖|photo by)\s*(?:by|來源|提供|[:：\/])/i;
  const END = /^(?:你的專屬推薦|延伸閱讀|相關文章|推薦閱讀|你可能也?(?:會)?(?:喜歡|感興趣)|更多文章|猜你喜歡|留言|related (?:posts|articles)|read more|comments)/i;
  const DAY = /^(?:【|\[)?\s*(?:day\s*(\d{1,2})|第\s*([一二三四五六七八九十\d]{1,2})\s*[天日])/i;
  const CN = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };

  function parseArticle(text) {
    const src = String(text || '').replace(/\r\n?/g, '\n');
    const tm = src.match(/^Title:\s*(.+)$/m);
    let title = tm ? plain(tm[1]).replace(/\s*[|｜]\s*[^|｜]{1,20}$/, '') : '';
    const at = src.indexOf('Markdown Content:');
    const lines = (at >= 0 ? src.slice(at + 17) : src).split('\n');

    // 先切成段落：每個標題一段
    const secs = [{ head: '', level: 0, lines: [], day: 0 }];
    let day = 0, m;
    for (let i = 0; i < lines.length; i++) {
      let raw = lines[i], level = 0;
      const h = raw.match(/^\s{0,3}(#{1,6})\s+(.+)$/);
      const hx = !h && lines[i + 1] && /^(?:=+|-{3,})\s*$/.test(lines[i + 1]) && plain(raw) && raw.length < 80;
      // 純文字貼上的文章沒有 #：把「1. 名稱」這種短行也當標題
      const n = !h && !hx && /^\s*(?:\d{1,2})\s*[.．、]\s*\S/.test(raw) && !/\]\(/.test(raw) && plain(raw).length <= 40 && !/[。！？，]/.test(raw);
      if (h || hx || n) {
        level = h ? h[1].length : hx ? 2 : 9;
        const t = plain(h ? h[2] : raw);
        if (!t) continue;
        if (END.test(cleanName(t))) break;
        if (hx) i++;
        if ((m = t.match(DAY))) day = m[1] ? +m[1] : (CN[m[2]] || +m[2] || day + 1);
        if (!title && level === 1) title = t;
        secs.push({ head: t, level, lines: [], day });
      } else {
        const p = plain(raw);
        if ((m = p.match(DAY)) && p.length < 30) { day = m[1] ? +m[1] : (CN[m[2]] || +m[2] || day + 1); secs.push({ head: p, level: 9, lines: [], day }); continue; }
        if (p) secs[secs.length - 1].lines.push(p);
      }
    }

    const out = [];
    const add = p => {
      p.name = cleanName(p.name).slice(0, 60);
      if (!p.name || p.name.length < 2) return;
      const key = p.name.replace(/\s/g, '').toLowerCase();
      const old = out.find(q => q.name.replace(/\s/g, '').toLowerCase() === key);
      if (old) { if (!old.address && p.address) old.address = p.address; if (!old.hours && p.hours) old.hours = p.hours; return; }
      out.push(p);
    };
    const numbered = secs.filter(s => NUM.test(s.head)).length;

    for (const s of secs) {
      const body = s.lines.join('\n');
      const hits = [];
      s.lines.forEach((l, i) => {
        const a = l.match(ADDR_LABEL);
        if (a) { hits.push({ i, addr: a[1].trim() }); return; }
        const b = l.match(TW_ADDR);
        if (b && l.length < 90) hits.push({ i, addr: b[0].trim(), before: l.slice(0, b.index) });
      });
      const headOk = s.head && s.head.length <= 60 && !DAY.test(s.head);
      hits.forEach((h, k) => {
        const lim = k ? hits[k - 1].i : -1, next = k + 1 < hits.length ? hits[k + 1].i : s.lines.length;
        let name = '', nameAt = -1;
        const b = cleanName(h.before || '').replace(/(?:地址|address)[\s:：]*$/i, '').trim();
        if (b.length >= 2 && b.length <= 30 && !/[。，！？]|位於|位在|坐落/.test(b)) name = b;
        else if (hits.length === 1 && headOk) name = s.head;
        else {
          for (let j = h.i - 1; !name && j > lim; j--) {
            const l = s.lines[j];
            if (!ANY_LABEL.test(l) && !CREDIT.test(l) && cleanName(l).length <= 40 && !/[。！？]/.test(l)) { name = l; nameAt = j; }
          }
          if (!name && headOk) name = s.head;
        }
        let hours = '';
        for (let j = (nameAt >= 0 ? nameAt : lim) + 1; j < next; j++) {   // 店名之前的時間是上一家的
          const t = s.lines[j].match(HOUR_LABEL);
          if (t && (j > h.i || !hours)) { hours = t[1].trim(); if (j > h.i) break; }
        }
        // 「從公園旁的階梯…」這種不是地址，留作說明
        const real = TW_ADDR.test(h.addr) || !/[\u4e00-\u9fff]/.test(h.addr) || !/^(?:從|由|位於|在)/.test(h.addr) && /[路街道巷號村里丁番]|\d/.test(h.addr);
        const no = s.head.match(NUM);
        add({ name, address: real ? h.addr : '', note: real ? '' : h.addr, hours, day: s.day, no: hits.length === 1 && no ? +no[1] : 0, cat: guessCat(name, hits.length === 1 ? body : '') });
      });

      // 有編號、沒有地址的段落：把「A」、「B」、「C」這種連續列出的店名抓出來；沒有就用標題本身
      if (!hits.length && NUM.test(s.head) && numbered >= 3) {
        const no = +s.head.match(NUM)[1], names = [];
        for (const g of body.matchAll(/(?:「[^」\n]{2,20}」\s*[、和與]?\s*){2,}/g)) for (const q of g[0].matchAll(/「([^」]+)」/g)) names.push(q[1]);
        if (names.length) names.forEach(nm => add({ name: nm, address: '', note: cleanName(s.head), hours: '', day: s.day, no, cat: guessCat(nm + ' ' + cleanName(s.head), '') === 'food' ? 'food' : 'shop' }));
        else if (body.length > 20) add({ name: s.head, address: '', note: '', hours: '', day: s.day, no, cat: guessCat(s.head, body) });
      }
    }
    out.forEach((p, i) => { p.id = i + 1; });
    return { title, places: out };
  }

  /* 名稱搜尋時依序嘗試的寫法 */
  function nameQueries(p) {
    const n = p.name, q = [n];
    n.split(/[：:｜|／/]/).forEach(x => q.push(x));
    q.push(n.replace(/（[^）]*）|\([^)]*\)/g, ''));
    return [...new Set(q.map(x => x.trim()).filter(x => x.length >= 3))].slice(0, 4);
  }

  /* 名稱搜尋的結果是不是同一個地方：定位服務會回名字相近的別家店，要自己擋掉 */
  function sameName(query, result) {
    const n = x => half(String(x || '')).toLowerCase().replace(/臺/g, '台').replace(/[\s\p{P}\p{S}]/gu, '');
    const q = n(query), r = n(result);
    if (!q || !r) return false;
    if (q === r) return true;
    if (q.length >= 4 && r.includes(q)) return true;
    return r.length >= 4 && q.endsWith(r) && q.length - r.length === 2;   // 只多了兩個字的地名：鶯歌＋百年大榕樹
  }
  /* 合理的搜尋半徑：跟著已定位地點的分散程度，最少 4 公里、最多 40 公里 */
  function searchRadius(ps, c) {
    if (!c || !ps.length) return Infinity;
    const d = ps.map(p => dist(p, c)).sort((a, b) => a - b);
    return Math.min(40000, Math.max(4000, d[Math.floor((d.length - 1) * 0.9)] * 1.5));
  }

  /* ---------- 距離與順序 ---------- */
  function dist(a, b) {
    const R = 6371000, r = Math.PI / 180, dp = (b.lat - a.lat) * r, dl = (b.lng - a.lng) * r;
    const h = Math.sin(dp / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dl / 2) ** 2;
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
  }
  const pathLen = ps => ps.reduce((s, p, i) => i ? s + dist(ps[i - 1], p) : 0, 0);
  /* 開放路徑（不用回起點）的短路線：每個點都當一次起點做最近鄰，再用 2-opt 改善 */
  function shortest(ps) {
    if (ps.length < 3) return ps.slice();
    let best = null, bl = Infinity;
    for (let s = 0; s < ps.length; s++) {
      const left = ps.slice(), path = left.splice(s, 1);
      while (left.length) {
        let k = 0; const c = path[path.length - 1];
        for (let i = 1; i < left.length; i++) if (dist(c, left[i]) < dist(c, left[k])) k = i;
        path.push(left.splice(k, 1)[0]);
      }
      for (let better = true, guard = 0; better && guard < 40; guard++) {
        better = false;
        for (let i = 0; i < path.length - 1; i++) for (let j = i + 1; j < path.length; j++) {
          const a = path[i - 1], b = path[i], c = path[j], d = path[j + 1];
          const before = (a ? dist(a, b) : 0) + (d ? dist(c, d) : 0), after = (a ? dist(a, c) : 0) + (d ? dist(b, d) : 0);
          if (after < before - 0.01) { path.splice(i, j - i + 1, ...path.slice(i, j + 1).reverse()); better = true; }
        }
      }
      const l = pathLen(path);
      if (l < bl - 0.01) { bl = l; best = path; }
    }
    return best[0].id > best[best.length - 1].id ? best.reverse() : best;   // 固定方向：從文章較前面的那端開始
  }
  /* 走得到的群組：相鄰距離 gap 公尺以內算同一群，取最大的 */
  function cluster(ps, gap) {
    const left = new Set(ps); let best = [];
    while (left.size) {
      const q = [left.values().next().value], g = []; left.delete(q[0]);
      while (q.length) { const c = q.pop(); g.push(c); for (const p of [...left]) if (dist(c, p) <= gap) { left.delete(p); q.push(p); } }
      if (g.length > best.length) best = g;
    }
    return best.sort((a, b) => a.id - b.id);
  }
  const centerOf = ps => {
    const med = k => { const v = ps.map(p => p[k]).sort((a, b) => a - b); return v[v.length >> 1]; };
    return { lat: med('lat'), lng: med('lng') };
  };

  /* ---------- 建議路線 ---------- */
  function buildRoutes(all) {
    const ps = all.filter(p => p.lat != null && !p.approx), R = [];
    const push = (id, stops, mode) => {
      if (stops.length < 2) return;
      const key = stops.map(p => p.id).slice().sort((a, b) => a - b).join();
      if (R.some(r => r.key === key && !/^day/.test(r.id))) return;
      R.push({ id, key, mode, stops: stops.map(p => p.id) });
    };
    if (ps.length < 2) return R;
    const autoMode = s => pathLen(s) > 6000 ? 'car' : 'foot';
    [...new Set(ps.map(p => p.day).filter(Boolean))].sort((a, b) => a - b)
      .forEach(d => { const s = ps.filter(p => p.day === d); push('day' + d, s, autoMode(s)); });   // 文章有分天：照文章順序

    const near = cluster(ps, 700), c = centerOf(near);
    const byNear = (a, b) => dist(a, c) - dist(b, c);
    const sights = near.filter(p => p.cat === 'sight'), foods = near.filter(p => p.cat === 'food'), shops = near.filter(p => p.cat === 'shop');
    // 文章通常把重點放前面；老街、夜市這種主場即使排在後面也要留
    const main = sights.filter(p => /老街|夜市|商圈/.test(p.name)).slice(0, 2);
    const pick = main.concat(sights.filter(p => !main.includes(p)).slice(0, 7 - main.length));
    // 吃的挑離中心近、彼此不在同一棟樓的，免得連吃兩家
    const eat = [];
    foods.slice().sort(byNear).forEach(p => { if (eat.length < Math.max(2, 8 - pick.length) && eat.every(q => dist(p, q) > 120)) eat.push(p); });
    pick.push(...eat);
    if (pick.length < 8) pick.push(...shops.slice(0, 8 - pick.length));
    push('best', shortest(pick), 'foot');
    push('food', shortest(foods.slice(0, 12)), 'foot');
    const allSights = shortest(ps.filter(p => p.cat === 'sight'));
    push('sight', allSights, autoMode(allSights));
    const every = shortest(ps);
    push('all', every, autoMode(every));
    return R;
  }

  /* ---------- 營業時間 ---------- */
  const W = { 日: 0, 天: 0, 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6 };
  function checkHours(text, weekday, minute) {
    const t = half(String(text || ''));
    if (!t) return null;
    if (/每月/.test(t)) { if (!/每月[^）)]*休/.test(t)) return null; }
    else for (const m of t.matchAll(/((?:(?:週|周|星期|禮拜)?[一二三四五六日天](?:[、,，和及與\s]*))+)\s*(?:公?休|店休|休館|不營業)/g)) {
      const days = [...m[1].replace(/週日|周日|星期日/g, '日').matchAll(/[一二三四五六日天]/g)].map(x => W[x[0]]);
      if (days.includes(weekday)) return 'closed';
    }
    if (/24\s*小時|全天/.test(t)) return 'ok';
    let part = t;
    const wd = t.match(/平日(.*?)(?=假日|$)/), we = t.match(/假日(.*)$/);
    if (wd && we) part = weekday === 0 || weekday === 6 ? we[1] : wd[1];
    const rs = [...part.matchAll(/(\d{1,2})[:：](\d{2})\s*[-–—~～至到]\s*(\d{1,2})[:：](\d{2})/g)].map(m => { const a = +m[1] * 60 + +m[2]; let b = +m[3] * 60 + +m[4]; if (b <= a) b += 1440; return [a, b]; });
    if (!rs.length) return null;
    return rs.some(r => minute >= r[0] && minute < r[1]) ? 'ok' : 'off';
  }

  /* 讀取服務拿到的是「安全驗證」頁或錯誤頁，不是文章 */
  function blocked(text) {
    const t = String(text || '').slice(0, 3000);
    if (/^Title:\s*(?:Just a moment|Attention Required|Access Denied|請稍候)/mi.test(t) || /Performing security verification|challenges\.cloudflare\.com|returned error (?:401|403|429|451)/i.test(t)) return 'bot';
    const m = t.match(/returned error (\d{3})/i);
    return m ? m[1] : '';
  }

  const api = { parseArticle, buildRoutes, checkHours, shortest, cluster, centerOf, dist, pathLen, geoAddr, hasNo, isTW, districtOf, nameQueries, plain, sameName, searchRadius, blocked };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.TripMap = api;
})(typeof window !== 'undefined' ? window : globalThis);
