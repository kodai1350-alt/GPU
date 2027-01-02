import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SHOPS, SHOP_BY_ID } from './shops.mjs';
import { createGpuMatcher } from './classifier.mjs';
import {
  fetchKakaku,
  fetchDospara,
  fetchYodobashi,
  fetchTsukumo,
  fetchSofmap,
  fetchPcOnes,
  fetchApplied,
  fetchAmazon
} from './fetchers.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data');
const PUBLIC_DATA_DIR = path.join(ROOT, 'public', 'data');

export function getJstDateString(d = new Date()) {
  const jst = new Date(d.getTime() + 9 * 60 * 60 * 1000);
  return jst.toISOString().slice(0, 10);
}

async function readJsonSafe(filePath, fallback) {
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

async function writeDualJson(filename, data) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.mkdir(PUBLIC_DATA_DIR, { recursive: true });
  const text = JSON.stringify(data, null, 2);
  await fs.writeFile(path.join(DATA_DIR, filename), text, 'utf8');
  await fs.writeFile(path.join(PUBLIC_DATA_DIR, filename), text, 'utf8');
}

export async function loadCatalog() {
  return readJsonSafe(path.join(DATA_DIR, 'gpus.json'), { gpus: [] });
}

export async function loadLatestPrices() {
  return readJsonSafe(path.join(DATA_DIR, 'prices_latest.json'), null);
}

export async function loadHistory() {
  return readJsonSafe(path.join(DATA_DIR, 'history.json'), { byGpu: {} });
}

export async function runPriceUpdate({ onProgress = () => {} } = {}) {
  const startedAt = new Date();
  const today = getJstDateString(startedAt);
  const catalog = await loadCatalog();
  const gpus = catalog.gpus || [];
  const matchGpu = createGpuMatcher(gpus);

  const stepsTotal = 8;
  let completed = 0;
  const shopStats = {};
  const allOffers = [];
  let kakakuMeta = {};

  const emit = (msg) => {
    onProgress({
      step: completed,
      total: stepsTotal,
      percent: Math.round((completed / stepsTotal) * 100),
      message: msg
    });
  };

  emit('11ショップおよび価格集約ソースの取得を開始します...');

  const tasks = [
    {
      name: 'kakaku',
      label: '価格.com（11ショップ集約）',
      run: async () => {
        const res = await fetchKakaku(gpus, matchGpu, (m) => emit(m));
        kakakuMeta = res.kakakuMeta || {};
        return res.offers || [];
      }
    },
    { name: 'dospara', label: 'ドスパラ', run: () => fetchDospara(matchGpu, emit) },
    { name: 'yodobashi', label: 'ヨドバシカメラ', run: () => fetchYodobashi(matchGpu, emit) },
    { name: 'tsukumo', label: 'ツクモ', run: () => fetchTsukumo(matchGpu, emit) },
    { name: 'sofmap', label: 'ソフマップ', run: () => fetchSofmap(matchGpu, emit) },
    { name: 'pcones', label: 'PCワンズ', run: () => fetchPcOnes(matchGpu, emit) },
    { name: 'applied', label: 'アプライド', run: () => fetchApplied(matchGpu, emit) },
    { name: 'amazon', label: 'Amazon', run: () => fetchAmazon(matchGpu, emit) }
  ];

  // Run store fetchers in parallel
  await Promise.all(
    tasks.map(async (t) => {
      const t0 = Date.now();
      try {
        const res = await t.run();
        allOffers.push(...res);
        shopStats[t.name] = {
          label: t.label,
          ok: true,
          count: res.length,
          ms: Date.now() - t0
        };
      } catch (err) {
        shopStats[t.name] = {
          label: t.label,
          ok: false,
          count: 0,
          error: err.message,
          ms: Date.now() - t0
        };
      } finally {
        completed++;
        emit(`${t.label} の取得完了 (${completed}/${stepsTotal})`);
      }
    })
  );

  // If network was offline OR crawl was severely rate-limited (<35% of previous coverage), preserve previous cache!
  const matchedGpuIds = new Set(allOffers.map((o) => o.gpuId));
  const existing = await loadLatestPrices();
  const minHealthy = existing && existing.gpusWithPrices >= 30 ? Math.floor(existing.gpusWithPrices * 0.35) : 0;
  if (allOffers.length === 0 || (minHealthy > 0 && matchedGpuIds.size < minHealthy)) {
    if (existing && existing.totalOffersMatched > 0) {
      emit(`取得件数が極端に少ないため（${matchedGpuIds.size}機種）、前回の価格キャッシュを保持しました。`);
      return { latest: existing, history: await loadHistory() };
    }
  }

  // Merge offers per (gpuId, shopId) + top 8 cheapest distinct Kakaku-other in-stock shops
  const byGpu = {};
  const kakakuOtherBuckets = {}; // gpuId -> Map<normShopName, offer>
  for (const g of gpus) {
    byGpu[g.id] = {
      offers: {}, // shopId or kk_N -> best offer
      kakakuLowest: kakakuMeta[g.id] || null
    };
    kakakuOtherBuckets[g.id] = new Map();
  }

  for (const o of allOffers) {
    const slot = byGpu[o.gpuId];
    if (!slot) continue;

    if (o.shopId === 'kakaku_other') {
      const sName = (o.shopName || o.rawShopName || '価格.com掲載店').trim();
      const normKey = sName.toLowerCase().replace(/\s+/g, '');
      const bucket = kakakuOtherBuckets[o.gpuId];
      const prev = bucket.get(normKey);
      if (!prev || o.priceYen < prev.priceYen) {
        bucket.set(normKey, {
          shopId: 'kakaku_other',
          shopName: sName,
          title: o.title,
          priceYen: o.priceYen,
          originalPriceYen: o.originalPriceYen || null,
          explicitPointYen: o.explicitPointYen ?? null,
          isSale: Boolean(o.isSale),
          stockText: o.stockText || '在庫あり',
          url: o.url,
          source: o.source
        });
      }
      continue;
    }

    const prev = slot.offers[o.shopId];
    const shouldReplace =
      !prev ||
      o.priceYen < prev.priceYen ||
      (o.priceYen === prev.priceYen && o.source === 'direct' && prev.source !== 'direct');

    if (shouldReplace) {
      slot.offers[o.shopId] = {
        shopId: o.shopId,
        title: o.title,
        priceYen: o.priceYen,
        originalPriceYen: o.originalPriceYen || null,
        explicitPointYen: o.explicitPointYen ?? null,
        isSale: Boolean(o.isSale),
        stockText: o.stockText || '在庫あり',
        url: o.url,
        source: o.source
      };
    }
  }

  // Attach top 8 cheapest distinct Kakaku-other shops per GPU
  for (const g of gpus) {
    const extras = [...kakakuOtherBuckets[g.id].values()]
      .sort((a, b) => a.priceYen - b.priceYen)
      .slice(0, 8);
    extras.forEach((offer, idx) => {
      byGpu[g.id].offers[`kk_${idx}`] = offer;
    });
  }

  // Update daily history (data/history.json)
  const history = await loadHistory();
  if (!history.byGpu) history.byGpu = {};

  for (const g of gpus) {
    const entry = byGpu[g.id];
    const offerList = Object.values(entry.offers);
    if (offerList.length === 0) continue;

    // Best tax-included & best default-point effective price for today's daily snapshot
    let minTax = null;
    let minEff = null;
    for (const o of offerList) {
      if (!minTax || o.priceYen < minTax.priceYen) minTax = o;
      const rate = SHOP_BY_ID[o.shopId]?.defaultPointRate ?? 0;
      const ptYen = o.explicitPointYen !== null ? o.explicitPointYen : Math.round((o.priceYen * rate) / 100);
      const effPrice = Math.max(1, o.priceYen - ptYen);
      if (!minEff || effPrice < minEff.effPrice) {
        minEff = { ...o, effPrice };
      }
    }

    if (!history.byGpu[g.id]) history.byGpu[g.id] = [];
    const list = history.byGpu[g.id];
    const snapshot = {
      date: today,
      minTaxPrice: minTax.priceYen,
      minTaxShop: minTax.shopId,
      minEffPrice: minEff.effPrice,
      minEffShop: minEff.shopId,
      shopCount: offerList.length
    };

    const existingIdx = list.findIndex((x) => x.date === today);
    if (existingIdx >= 0) {
      // Keep the lowest seen price during today (captures flash sales!)
      const prev = list[existingIdx];
      list[existingIdx] = {
        date: today,
        minTaxPrice: Math.min(prev.minTaxPrice, snapshot.minTaxPrice),
        minTaxShop: snapshot.minTaxPrice <= prev.minTaxPrice ? snapshot.minTaxShop : prev.minTaxShop,
        minEffPrice: Math.min(prev.minEffPrice, snapshot.minEffPrice),
        minEffShop: snapshot.minEffPrice <= prev.minEffPrice ? snapshot.minEffShop : prev.minEffShop,
        shopCount: Math.max(prev.shopCount, snapshot.shopCount)
      };
    } else {
      list.push(snapshot);
      // Keep last 365 days
      if (list.length > 365) list.splice(0, list.length - 365);
    }
  }

  history.updatedAt = new Date().toISOString();

  const latestPayload = {
    date: today,
    updatedAt: new Date().toISOString(),
    durationMs: Date.now() - startedAt.getTime(),
    totalOffersMatched: allOffers.length,
    gpusWithPrices: Object.values(byGpu).filter((x) => Object.keys(x.offers).length > 0).length,
    shops: SHOPS.map(({ id, name, shortName, color, defaultPointRate, directFetch }) => ({
      id,
      name,
      shortName,
      color,
      defaultPointRate,
      directFetch
    })),
    shopStats,
    byGpu
  };

  await writeDualJson('prices_latest.json', latestPayload);
  await writeDualJson('history.json', history);

  emit('最新価格データの保存が完了しました！');
  return { latest: latestPayload, history };
}
