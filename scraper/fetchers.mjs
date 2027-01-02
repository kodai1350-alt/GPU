import { mapRawShopNameToId } from './shops.mjs';
import { isNewInStockDiscreteGpu } from './classifier.mjs';

const DEFAULT_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'ja,en-US;q=0.9,en;q=0.8'
};

export function decodeHtmlEntities(str = '') {
  return str
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/&yen;/gi, '¥')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

function stripTags(html = '') {
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function parsePrice(str = '') {
  const m = decodeHtmlEntities(str).match(/[¥￥]?\s*([1-9]\d{0,2}(?:,\d{3})+|[1-9]\d{3,6})/);
  if (!m) return null;
  const n = parseInt(m[1].replace(/,/g, ''), 10);
  return Number.isFinite(n) ? n : null;
}

async function fetchHtml(url, { charset = null, timeoutMs = 12000 } = {}) {
  const res = await fetch(url, {
    headers: DEFAULT_HEADERS,
    redirect: 'follow',
    signal: AbortSignal.timeout(timeoutMs)
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const buf = await res.arrayBuffer();
  let enc = charset;
  if (!enc) {
    const ct = res.headers.get('content-type') || '';
    const m = ct.match(/charset=([^\s;]+)/i);
    enc = m ? m[1].toLowerCase() : 'utf-8';
  }
  if (enc.includes('sjis') || enc.includes('shift_jis')) enc = 'shift_jis';
  if (enc.includes('euc-jp')) enc = 'euc-jp';
  return new TextDecoder(enc, { fatal: false }).decode(buf);
}

async function mapPool(items, concurrency, fn) {
  const results = new Array(items.length);
  let idx = 0;
  async function worker() {
    while (idx < items.length) {
      const i = idx++;
      try {
        results[i] = await fn(items[i], i);
      } catch {
        results[i] = null;
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));
  return results;
}

// ============================================================
// 1. 価格.com (Chip lists + round-robin verified in-stock shop tables)
//    Covers all 11 shops (incl. Amazon, BicCamera, Edion, Joshin, PC Koubou, etc.)
// ============================================================
function parseKakakuItemShopTable(html, itemUrl, itemTitle) {
  const offers = [];
  const items = html.split('p-priceList_item ').slice(1);
  for (const block of items) {
    // 1. Price
    const priceM = block.match(/class="p-priceList_price"[^>]*>([\s\S]*?)<\/p>/i);
    const priceYen = priceM ? parsePrice(stripTags(priceM[1])) : null;
    if (!priceYen) continue;

    // 2. Stock status — Kakaku-aligned in-stock verification
    const stockM = block.match(/p-priceList_data-(?:promptDelivery|stock)[^>]*>([\s\S]*?)<\/div>/i);
    const stockTxt = stockM ? stripTags(stockM[1]) : '';
    const btnAreaTxt = stripTags(block.match(/p-priceList_data-shopBtn[^>]*>([\s\S]*?)<\/div>/i)?.[1] || '');
    if (/問合せ|在庫なし|品切|売切|取り寄せ|予約|確認/.test(stockTxt)) continue;
    if (/問い合わせる/.test(btnAreaTxt)) continue;
    const isPositiveStock =
      /在庫あり|あり|有|即納|○|〇|出荷|発送|当日|翌日|[1-7]営業日以内|[1-7]日以内/.test(stockTxt);
    if (!isPositiveStock) continue;

    // 3. Shop name — capture major 11 shops AND all other Kakaku.com in-stock shops!
    const shopM =
      block.match(/class="p-priceList_shopName[^"]*"[^>]*>[\s\S]*?<h3[^>]*>([\s\S]*?)<\/h3>/i) ||
      block.match(/class="p-priceList_shopName[^"]*"[^>]*>([\s\S]*?)<\/a>/i) ||
      block.match(/<h3[^>]*>([\s\S]*?)<\/h3>/i) ||
      block.match(/p-priceList_data-shop[^>]*>([\s\S]{0,400})<\/div>/i);
    const rawShopName = (shopM ? stripTags(shopM[1]) : '')
      .replace(/(?:ショップの売り場へ行く|店舗情報|クチコミ|評価).*$/i, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 32);
    if (!rawShopName) continue;
    const mappedId = mapRawShopNameToId(rawShopName);
    const shopId = mappedId || 'kakaku_other';

    // 4. Direct shop forwarder URL or Kakaku item URL
    const btnM = block.match(/class="p-shopBtn[^"]*"[^>]+href="([^"]+)"/i);
    const url = btnM ? decodeHtmlEntities(btnM[1]) : itemUrl;

    // 5. Points & sale check
    const fullText = stripTags(block);
    const ptMatch = fullText.match(/([\d,]+)\s*(?:円相当|ポイント|pt)/i);
    const explicitPointYen = ptMatch ? parseInt(ptMatch[1].replace(/,/g, ''), 10) : null;

    offers.push({
      shopId,
      shopName: mappedId ? null : rawShopName,
      rawShopName,
      title: itemTitle,
      priceYen,
      explicitPointYen: Number.isFinite(explicitPointYen) && explicitPointYen < priceYen * 0.5 ? explicitPointYen : null,
      isSale: /セール|特価|限定|値下げ/i.test(fullText),
      stockText: stockTxt.slice(0, 16) || '在庫あり',
      url,
      source: 'kakaku'
    });
  }
  return offers;
}

export async function fetchKakaku(gpus, matchGpu, onLog = () => {}) {
  const offers = [];
  const kakakuMeta = {}; // gpuId -> { lowestPrice, lowestShop, itemUrl, productTitle }

  // Deduplicate unique Kakaku spec queries across ALL GPUs (main + legacy)
  const specGroups = new Map();
  for (const g of gpus) {
    if (!g.kakaku) continue;
    const key = `${g.kakaku.param}=${g.kakaku.val}`;
    if (!specGroups.has(key)) specGroups.set(key, { key, ...g.kakaku, gpus: [], isMain: g.tier === 'main' });
    specGroups.get(key).gpus.push(g);
    if (g.tier === 'main') specGroups.get(key).isMain = true;
  }

  // Use compact paginated popular/price lists + main current chips + workstation lists
  // (avoids 90+ rapid list hits that trigger Kakaku rate-limiting on cloud CI runners!)
  const mainChipGroups = [...specGroups.values()].filter((g) => g.isMain);
  const groupList = [
    // Broad paginated popular & lowest-price lists (covers main, legacy & newly listed GPUs in 8 calls)
    { key: 'pop_1', urlOverride: 'https://kakaku.com/pc/videocard/itemlist.aspx?pdf_se=2&pdf_so=e2', gpus: [], isMain: true },
    { key: 'pop_2', urlOverride: 'https://kakaku.com/pc/videocard/itemlist.aspx?pdf_se=2&pdf_so=e2&pdf_pg=2', gpus: [], isMain: true },
    { key: 'pop_3', urlOverride: 'https://kakaku.com/pc/videocard/itemlist.aspx?pdf_se=2&pdf_so=e2&pdf_pg=3', gpus: [], isMain: true },
    { key: 'pop_4', urlOverride: 'https://kakaku.com/pc/videocard/itemlist.aspx?pdf_se=2&pdf_so=e2&pdf_pg=4', gpus: [], isMain: true },
    { key: 'pop_5', urlOverride: 'https://kakaku.com/pc/videocard/itemlist.aspx?pdf_se=2&pdf_so=e2&pdf_pg=5', gpus: [], isMain: true },
    { key: 'low_1', urlOverride: 'https://kakaku.com/pc/videocard/itemlist.aspx?pdf_se=2&pdf_so=p1', gpus: [], isMain: false },
    { key: 'low_2', urlOverride: 'https://kakaku.com/pc/videocard/itemlist.aspx?pdf_se=2&pdf_so=p1&pdf_pg=2', gpus: [], isMain: false },
    { key: 'low_3', urlOverride: 'https://kakaku.com/pc/videocard/itemlist.aspx?pdf_se=2&pdf_so=p1&pdf_pg=3', gpus: [], isMain: false },
    // Main active chip specs
    ...mainChipGroups,
    // Workstation / Quadro / RTX Ada / RTX PRO / Radeon PRO keyword lists
    { key: 'kw_quadro', urlOverride: 'https://kakaku.com/pc/videocard/itemlist.aspx?pdf_se=2&pdf_so=p1&pdf_kw=Quadro', gpus: [], isMain: false },
    { key: 'kw_rtx_ada', urlOverride: 'https://kakaku.com/pc/videocard/itemlist.aspx?pdf_se=2&pdf_so=p1&pdf_kw=RTX+Ada', gpus: [], isMain: false },
    { key: 'kw_rtx_pro', urlOverride: 'https://kakaku.com/pc/videocard/itemlist.aspx?pdf_se=2&pdf_so=p1&pdf_kw=RTX+PRO', gpus: [], isMain: false },
    { key: 'kw_radeon_pro', urlOverride: 'https://kakaku.com/pc/videocard/itemlist.aspx?pdf_se=2&pdf_so=p1&pdf_kw=Radeon+PRO', gpus: [], isMain: false },
    { key: 'kw_rtx_a', urlOverride: 'https://kakaku.com/pc/videocard/itemlist.aspx?pdf_se=2&pdf_so=p1&pdf_kw=NVIDIA+RTX+A', gpus: [], isMain: false }
  ];
  onLog(`価格.com: ${groupList.length} ページ・主要チップの新品最安一覧を取得中...`);

  // Store per-GPU ranked cheapest items so we inspect round-robin (rank 1 of EVERY GPU first!)
  const itemsByRank = [[], [], []];

  await mapPool(groupList, 3, async (grp) => {
    const url = grp.urlOverride || `https://kakaku.com/pc/videocard/itemlist.aspx?${grp.param}=${grp.val}&pdf_se=2&pdf_so=p1`;
    const html = await fetchHtml(url, { charset: 'shift_jis', timeoutMs: 12000 });

    const chunks = html.split('<td class="ckitemLink">').slice(1);
    const seenPerGpu = new Map();

    for (const chunk of chunks) {
      const linkM = chunk.match(/<a[^>]+href="(https:\/\/kakaku\.com\/item\/K\d+\/)"[^>]*>([\s\S]*?)<\/a>/i);
      if (!linkM) continue;
      const itemUrl = linkM[1];
      const title = stripTags(linkM[2]);
      const priceM = chunk.match(/<li class="pryen">[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>/i);
      const priceYen = priceM ? parsePrice(stripTags(priceM[1])) : null;
      if (!priceYen) continue;

      const shopM = chunk.match(/<li class="prshop">([\s\S]*?)<\/li>/i);
      const rawShop = shopM ? stripTags(shopM[1]).replace(/（全\d+店舗）.*/, '').trim() : '';

      if (!isNewInStockDiscreteGpu(title)) continue;

      const hintId = grp.gpus.length === 1 ? grp.gpus[0].id : null;
      const matched = matchGpu(title, priceYen, hintId);
      if (!matched) continue;

      if (!kakakuMeta[matched.id] || priceYen < kakakuMeta[matched.id].lowestPrice) {
        kakakuMeta[matched.id] = {
          lowestPrice: priceYen,
          lowestShop: rawShop || '価格.com掲載店',
          itemUrl,
          title
        };
      }

      // Queue up to 3 cheapest items for main GPUs, 2 for legacy GPUs
      const maxPerGpu = matched.tier === 'main' ? 3 : 2;
      const rank = seenPerGpu.get(matched.id) || 0;
      if (rank < maxPerGpu) {
        seenPerGpu.set(matched.id, rank + 1);
        itemsByRank[rank].push({ gpuId: matched.id, itemUrl, title, priceYen });
      }
    }
  });

  // Round-robin merge: EVERY GPU's #1 cheapest item first, then #2, then #3 (cap at 240)
  const uniqueItems = [];
  const seenUrl = new Set();
  for (const bucket of itemsByRank) {
    for (const it of bucket) {
      if (seenUrl.has(it.itemUrl)) continue;
      seenUrl.add(it.itemUrl);
      uniqueItems.push(it);
      if (uniqueItems.length >= 240) break;
    }
    if (uniqueItems.length >= 240) break;
  }

  onLog(`価格.com: 上位 ${uniqueItems.length} 商品の全掲載ショップ在庫・価格表を検証中...`);
  await mapPool(uniqueItems, 10, async (it) => {
    const html = await fetchHtml(it.itemUrl, { charset: 'shift_jis', timeoutMs: 10000 });
    const shopOffers = parseKakakuItemShopTable(html, it.itemUrl, it.title);
    for (const o of shopOffers) {
      offers.push({ ...o, gpuId: it.gpuId });
    }
  });

  return { offers, kakakuMeta };
}

// ============================================================
// 2. ドスパラ (Direct category /BR31)
// ============================================================
export async function fetchDospara(matchGpu, onLog = () => {}) {
  const offers = [];
  onLog('ドスパラ: 新品グラフィックボード一覧を取得中...');
  const pages = [0, 100];
  for (const start of pages) {
    try {
      const url = `https://www.dospara.co.jp/BR31?srule=08&start=${start}&sz=100`;
      const html = await fetchHtml(url, { timeoutMs: 12000 });
      const blocks = html.split('class="product p-products-all-item-product"').slice(1);
      if (blocks.length === 0) break;

      for (const b of blocks) {
        const hrefM = b.match(/href="(\/SBR\d+\/IC\d+\.html)"/i);
        const altM = b.match(/alt="([^"]+)"/i);
        if (!hrefM || !altM) continue;
        const title = decodeHtmlEntities(altM[1]).trim();
        const text = stripTags(b.replace(/<script[\s\S]*?<\/script>/gi, ''));
        if (!/カートに入れる/.test(text)) continue; // in-stock only
        if (/在庫なし|品切|完売|お取り寄せ|入荷待|予約/.test(text)) continue;

        // Price: look for "xxx,xxx 円"
        const priceM = text.match(/([1-9]\d{0,2}(?:,\d{3})+)\s*円/);
        const priceYen = priceM ? parseInt(priceM[1].replace(/,/g, ''), 10) : null;
        if (!priceYen) continue;

        if (!isNewInStockDiscreteGpu(title, '')) continue;
        // Also extract Dospara's explicit chip spec if present
        const chipM = text.match(/チップ\s+([^\s]+(?:\s+[^\s]+){1,5})/);
        const matchTarget = chipM ? `${title} ${chipM[1]}` : title;
        const gpu = matchGpu(matchTarget, priceYen);
        if (!gpu) continue;

        offers.push({
          gpuId: gpu.id,
          shopId: 'dospara',
          title,
          priceYen,
          explicitPointYen: null,
          isSale: /セール|特価|OFF|値下げ|期間限定|タイムセール/i.test(text),
          stockText: '在庫あり',
          url: `https://www.dospara.co.jp${hrefM[1]}`,
          source: 'direct'
        });
      }
      if (blocks.length < 95) break;
    } catch {
      break;
    }
  }
  return offers;
}

// ============================================================
// 3. ヨドバシカメラ (Direct GPU category 19531/252001/250035)
// ============================================================
export async function fetchYodobashi(matchGpu, onLog = () => {}) {
  const offers = [];
  onLog('ヨドバシカメラ: グラフィックボード一覧（価格・ポイント）を取得中...');
  const urls = [
    'https://www.yodobashi.com/category/19531/252001/250035/?sorttyp=SELL_RANKING',
    'https://www.yodobashi.com/category/19531/252001/250035/p2/?sorttyp=SELL_RANKING',
    'https://www.yodobashi.com/category/19531/252001/250035/?sorttyp=LOWEST_PRICE',
    'https://www.yodobashi.com/category/19531/252001/250035/p2/?sorttyp=LOWEST_PRICE'
  ];

  await mapPool(urls, 2, async (url) => {
    const html = await fetchHtml(url, { timeoutMs: 12000 });
    const blocks = html.split('srcResultItem_block').slice(1);
    for (const b of blocks) {
      const hrefM = b.match(/href="(\/product\/\d+\/)"/i);
      const nameM = b.match(/<div class="pName[^"]*">([\s\S]*?)<\/div>/i);
      if (!hrefM || !nameM) continue;
      const title = stripTags(nameM[1]);
      const text = stripTags(b);

      if (/販売休止|予定数の販売を終了|販売を終了|お取り寄せ|在庫なし|予約受付|生産終了/.test(text)) continue;
      if (!/在庫あり|在庫残少|お届けできます|今日中|明日中/.test(text)) continue;
      if (!isNewInStockDiscreteGpu(title, '')) continue;

      const priceM = text.match(/[￥¥]\s*([1-9]\d{0,2}(?:,\d{3})+)/);
      const priceYen = priceM ? parseInt(priceM[1].replace(/,/g, ''), 10) : null;
      if (!priceYen) continue;

      const ptM = text.match(/([\d,]+)\s*ポイント/);
      const explicitPointYen = ptM ? parseInt(ptM[1].replace(/,/g, ''), 10) : null;

      const gpu = matchGpu(title, priceYen);
      if (!gpu) continue;

      offers.push({
        gpuId: gpu.id,
        shopId: 'yodobashi',
        title,
        priceYen,
        explicitPointYen: Number.isFinite(explicitPointYen) ? explicitPointYen : null,
        isSale: /特価|セール|値下げ/i.test(text),
        stockText: /在庫残少/.test(text) ? '在庫残少' : '在庫あり',
        url: `https://www.yodobashi.com${hrefM[1]}`,
        source: 'direct'
      });
    }
  });
  return offers;
}

// ============================================================
// 4. ツクモ (Direct search in PCパーツ category — STRICT IN-STOCK ONLY)
// ============================================================
export async function fetchTsukumo(matchGpu, onLog = () => {}) {
  const offers = [];
  onLog('ツクモ: 新品グラフィックボード在庫を取得中...');
  const queries = ['GeForce RTX 50', 'GeForce RTX 40', 'GeForce RTX 30', 'Radeon RX 90', 'Radeon RX 7', 'Intel Arc'];

  await mapPool(queries, 3, async (q) => {
    // Do NOT pass end_of_sales=1 (that includes discontinued/out-of-stock items!)
    const url = `https://shop.tsukumo.co.jp/search/?keyword=${encodeURIComponent(q)}&c1=201800000000000`;
    const html = await fetchHtml(url, { timeoutMs: 12000 });
    const blocks = html.split('<div class="search-box__product">').slice(1);
    for (const rawBlock of blocks) {
      // Stop before the next card's Champ Link comment so metadata never bleeds across cards
      const b = rawBlock.split('<!-- Champ Link -->')[0];
      const hrefM = b.match(/href="(https:\/\/shop\.tsukumo\.co\.jp\/goods\/\d+\/)"/i);
      const titleM = b.match(/title="([^"]+)"/i);
      if (!hrefM || !titleM) continue;
      const title = decodeHtmlEntities(titleM[1]).trim();
      const text = stripTags(b);

      // STRICT positive in-stock verification: reject any out-of-stock / discontinued item!
      const availM = b.match(/itemprop="availability"[^>]+content="([^"]+)"/i);
      if (!availM || !/InStock/i.test(availM[1])) continue;
      if (/在庫なし|品切|売切|販売終了|お取り寄せ|入荷待|予約|確認/.test(text)) continue;
      if (!/在庫あり|在庫わずか|即日出荷|最短1～3日/.test(text)) continue;

      const priceM = b.match(/itemprop="price"[^>]+content="([^"]+)"/i) || b.match(/[¥￥&yen;]\s*([\d,]{5,})/);
      const priceYen = priceM ? parsePrice(priceM[1] || priceM[0]) : null;
      if (!priceYen) continue;

      if (!isNewInStockDiscreteGpu(title, '')) continue;
      const gpu = matchGpu(title, priceYen);
      if (!gpu) continue;

      offers.push({
        gpuId: gpu.id,
        shopId: 'tsukumo',
        title,
        priceYen,
        explicitPointYen: null,
        isSale: /セール|特価|週末|限定価格|値下げ/i.test(text),
        stockText: /在庫わずか/.test(text) ? '在庫わずか' : '在庫あり',
        url: hrefM[1],
        source: 'direct'
      });
    }
  });
  return offers;
}

// ============================================================
// 5. ソフマップ (Direct GPU category gid=001030050, Shift_JIS)
// ============================================================
export async function fetchSofmap(matchGpu, onLog = () => {}) {
  const offers = [];
  onLog('ソフマップ: グラフィックボード一覧を取得中...');
  const urls = [
    'https://www.sofmap.com/search_result.aspx?gid=001030050&order_by=PRICE_ASC',
    'https://www.sofmap.com/search_result.aspx?gid=001030050&order_by=DEFAULT'
  ];

  await mapPool(urls, 2, async (url) => {
    const html = await fetchHtml(url, { charset: 'shift_jis', timeoutMs: 12000 });
    const matches = html.matchAll(/<a[^>]+href="(\/product_detail\.aspx\?sku=\d+[^"]*)"[^>]*class="product_name"[^>]*>([\s\S]*?)<\/a>([\s\S]{0,900})/gi);
    for (const m of matches) {
      const href = decodeHtmlEntities(m[1]);
      const title = stripTags(m[2]);
      const tail = stripTags(m[3]);
      if (/中古|売り切れ|販売終了|在庫切れ|お取り寄せ/.test(tail)) continue;
      if (!isNewInStockDiscreteGpu(title, '')) continue;

      const priceYen = parsePrice(tail);
      if (!priceYen) continue;

      const ptM = tail.match(/([\d,]+)\s*ポイント/);
      const explicitPointYen = ptM ? parseInt(ptM[1].replace(/,/g, ''), 10) : null;

      const gpu = matchGpu(title, priceYen);
      if (!gpu) continue;

      offers.push({
        gpuId: gpu.id,
        shopId: 'sofmap',
        title,
        priceYen,
        explicitPointYen: Number.isFinite(explicitPointYen) ? explicitPointYen : null,
        isSale: /セール|特価|値下げ/i.test(tail),
        stockText: '在庫あり',
        url: `https://www.sofmap.com${href}`,
        source: 'direct'
      });
    }
  });
  return offers;
}

// ============================================================
// 6. PCワンズ (Direct product list)
// ============================================================
export async function fetchPcOnes(matchGpu, onLog = () => {}) {
  const offers = [];
  onLog('PCワンズ: 新品グラフィックボード在庫を取得中...');
  const queries = ['RTX 5070', 'RTX 5060', 'RTX 5080', 'RX 9070', 'RX 9060'];

  await mapPool(queries, 2, async (q) => {
    const url = `https://www.1-s.jp/products/list?name=${encodeURIComponent(q)}`;
    const html = await fetchHtml(url, { timeoutMs: 12000 });
    const rows = html.split('<td class="list_name"').slice(1);
    for (const r of rows) {
      const linkM = r.match(/href="(\/products\/detail\/\d+)"[^>]*>([\s\S]*?)<\/a>/i);
      if (!linkM) continue;
      const href = linkM[1];
      const title = stripTags(linkM[2]);
      const snippet = stripTags(r.slice(0, 1800));
      if (/品切|売切|完売|入荷待|お取り寄せ|中古/.test(snippet)) continue;
      if (!isNewInStockDiscreteGpu(title, snippet)) continue;

      const priceM = snippet.match(/販売価格\s*:?\s*([\d,]+)\s*円/);
      const priceYen = priceM ? parseInt(priceM[1].replace(/,/g, ''), 10) : null;
      if (!priceYen) continue;

      const gpu = matchGpu(title, priceYen);
      if (!gpu) continue;

      offers.push({
        gpuId: gpu.id,
        shopId: 'pcones',
        title,
        priceYen,
        explicitPointYen: null,
        isSale: /特価|セール|値下げ/i.test(snippet),
        stockText: '在庫あり',
        url: `https://www.1-s.jp${href}`,
        source: 'direct'
      });
    }
  });
  return offers;
}

// ============================================================
// 7. アプライド (Direct GPU category ct2358)
// ============================================================
export async function fetchApplied(matchGpu, onLog = () => {}) {
  const offers = [];
  onLog('アプライド: グラフィックボード一覧を取得中...');
  const urls = [
    'https://shop.applied-net.co.jp/view/category/ct2358',
    'https://shop.applied-net.co.jp/view/category/ct2358?page=2'
  ];

  await mapPool(urls, 2, async (url) => {
    const html = await fetchHtml(url, { timeoutMs: 12000 });
    const items = html.matchAll(/<a[^>]+href="(\/view\/item\/\d+[^"]*)"[^>]*>([\s\S]*?)<\/a>([\s\S]{0,800})/gi);
    for (const m of items) {
      const href = m[1];
      const title = stripTags(m[2]);
      if (title.length < 8) continue;
      const tail = stripTags(m[3]);
      if (/品切|売切|完売|在庫なし|入荷待|中古/.test(tail)) continue;
      if (!isNewInStockDiscreteGpu(title, '')) continue;

      const priceYen = parsePrice(tail);
      if (!priceYen) continue;

      const gpu = matchGpu(title, priceYen);
      if (!gpu) continue;

      offers.push({
        gpuId: gpu.id,
        shopId: 'applied',
        title,
        priceYen,
        explicitPointYen: null,
        isSale: /セール|特価|OFF/i.test(tail),
        stockText: '在庫あり',
        url: `https://shop.applied-net.co.jp${href}`,
        source: 'direct'
      });
    }
  });
  return offers;
}

// ============================================================
// 8. Amazon.co.jp (Direct search for active GPU series)
// ============================================================
export async function fetchAmazon(matchGpu, onLog = () => {}) {
  const offers = [];
  onLog('Amazon: 主要GPUシリーズの新品実売価格・セールを取得中...');
  const queries = [
    'RTX 5090 グラフィックボード',
    'RTX 5080 グラフィックボード',
    'RTX 5070 Ti グラフィックボード',
    'RTX 5070 グラフィックボード',
    'RTX 5060 Ti グラフィックボード',
    'RTX 5060 グラフィックボード',
    'RTX 5050 グラフィックボード',
    'RTX 4070 グラフィックボード',
    'RTX 4060 グラフィックボード',
    'RTX 3060 グラフィックボード',
    'RTX 3050 グラフィックボード',
    'RX 9070 XT グラフィックボード',
    'RX 9070 グラフィックボード',
    'RX 9060 XT グラフィックボード',
    'RX 7800 XT グラフィックボード',
    'RX 7600 グラフィックボード',
    'RX 6600 グラフィックボード',
    'Intel Arc B580 グラフィックボード',
    'Intel Arc A750 グラフィックボード'
  ];

  await mapPool(queries, 3, async (q) => {
    const url = `https://www.amazon.co.jp/s?k=${encodeURIComponent(q)}`;
    const html = await fetchHtml(url, { timeoutMs: 12000 });
    const cards = html.split('data-component-type="s-search-result"').slice(1);
    for (const c of cards) {
      const asinM = c.match(/data-asin="([A-Z0-9]{10})"/i);
      if (!asinM) continue;
      const asin = asinM[1];
      const cleaned = c.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '');

      const titleM =
        cleaned.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i) ||
        cleaned.match(/class="[^"]*a-text-normal[^"]*"[^>]*>([\s\S]*?)<\/span>/i);
      const title = titleM ? stripTags(titleM[1]) : '';
      const text = stripTags(cleaned);

      if (!title || !isNewInStockDiscreteGpu(title, '')) continue;
      if (/現在在庫切れ|一時的に在庫切れ|通常.*週間|在庫状況について/.test(text)) continue;

      // Primary offscreen price
      const priceM = cleaned.match(/class="a-offscreen">([￥¥][\d,]+)<\/span>/i);
      const priceYen = priceM ? parsePrice(priceM[1]) : null;
      if (!priceYen) continue;
      if (!/お届け|配送|プライム|無料|ポイント|カート/.test(text)) continue;

      // Sale check ("参考: ￥xxx,xxx" or "タイムセール" or "スマイルSALE")
      const refM = text.match(/参考\s*:\s*[￥¥]\s*([\d,]+)/);
      const refYen = refM ? parseInt(refM[1].replace(/,/g, ''), 10) : null;
      const isSale =
        (Number.isFinite(refYen) && refYen > priceYen * 1.03) ||
        /タイムセール|スマイルSALE|プライム感謝祭|ブラックフライデー|セール価格|OFF/i.test(text);

      // Explicit Amazon points
      const ptM = text.match(/([\d,]+)\s*ポイント\s*\((\d+)%\)/);
      const explicitPointYen = ptM ? parseInt(ptM[1].replace(/,/g, ''), 10) : null;

      const gpu = matchGpu(title, priceYen);
      if (!gpu) continue;

      offers.push({
        gpuId: gpu.id,
        shopId: 'amazon',
        title,
        priceYen,
        originalPriceYen: Number.isFinite(refYen) && refYen > priceYen ? refYen : null,
        explicitPointYen: Number.isFinite(explicitPointYen) ? explicitPointYen : null,
        isSale,
        stockText: '在庫あり',
        url: `https://www.amazon.co.jp/dp/${asin}`,
        source: 'direct'
      });
    }
  });
  return offers;
}
