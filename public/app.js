// GPU PRICE x BENCH — Frontend Application (Local Server + Static Hosting Ready)

const SHOPS_META = [
  { id: 'amazon', name: 'Amazon', shortName: 'Amazon', color: '#ff9900', defaultPointRate: 1, group: 'mass', searchUrl: (q) => `https://www.amazon.co.jp/s?k=${encodeURIComponent(q + ' グラフィックボード')}&s=price-asc-rank&rh=p_n_condition-type%3A2250735051` },
  { id: 'pckoubou', name: 'パソコン工房', shortName: 'PC工房', color: '#00a0e9', defaultPointRate: 0, group: 'pc', searchUrl: (q) => `https://www.pc-koubou.jp/search/search.php?search_word=${encodeURIComponent(q)}` },
  { id: 'dospara', name: 'ドスパラ', shortName: 'ドスパラ', color: '#3b82f6', defaultPointRate: 0.5, group: 'pc', searchUrl: (q) => `https://www.dospara.co.jp/BR31?q=${encodeURIComponent(q)}&srule=08` },
  { id: 'pcones', name: 'PCワンズ', shortName: 'PCワンズ', color: '#ef4444', defaultPointRate: 0, group: 'pc', searchUrl: (q) => `https://www.1-s.jp/products/list?name=${encodeURIComponent(q)}` },
  { id: 'joshin', name: 'Joshin', shortName: 'Joshin', color: '#e11d48', defaultPointRate: 1, group: 'mass', searchUrl: (q) => `https://joshinweb.jp/srhzs.html?KEYWORD=${encodeURIComponent(q + ' グラフィックボード')}` },
  { id: 'biccamera', name: 'ビックカメラ', shortName: 'ビック', color: '#f43f5e', defaultPointRate: 10, group: 'mass', searchUrl: (q) => `https://www.biccamera.com/bc/category/?q=${encodeURIComponent(q + ' グラフィックボード')}&sort=02` },
  { id: 'sofmap', name: 'ソフマップ', shortName: 'ソフマップ', color: '#0ea5e9', defaultPointRate: 10, group: 'mass', searchUrl: (q) => `https://www.sofmap.com/search_result.aspx?gid=001030050&keyword=${encodeURIComponent(q)}&order_by=PRICE_ASC` },
  { id: 'edion', name: 'エディオン', shortName: 'エディオン', color: '#2563eb', defaultPointRate: 1, group: 'mass', searchUrl: (q) => `https://www.edion.com/item_list.html?keyword=${encodeURIComponent(q + ' グラフィックボード')}` },
  { id: 'tsukumo', name: 'ツクモ', shortName: 'ツクモ', color: '#f59e0b', defaultPointRate: 1, group: 'pc', searchUrl: (q) => `https://shop.tsukumo.co.jp/search/?keyword=${encodeURIComponent(q)}&c1=201800000000000` },
  { id: 'applied', name: 'アプライド', shortName: 'アプライド', color: '#8b5cf6', defaultPointRate: 1, group: 'pc', searchUrl: (q) => `https://shop.applied-net.co.jp/view/search?search_keyword=${encodeURIComponent(q)}` },
  { id: 'yodobashi', name: 'ヨドバシカメラ', shortName: 'ヨドバシ', color: '#dc2626', defaultPointRate: 10, group: 'mass', searchUrl: (q) => `https://www.yodobashi.com/category/19531/252001/250035/?word=${encodeURIComponent(q)}` }
];

const SHOP_MAP = Object.fromEntries(SHOPS_META.map((s) => [s.id, s]));
const MAJOR_SHOP_IDS = SHOPS_META.map((s) => s.id);

function getOfferShopKey(offer) {
  if (!offer) return '';
  if (offer.shopId === 'kakaku_other' && offer.shopName) {
    return `kshop:${offer.shopName}`;
  }
  return offer.shopId;
}

function getOfferShopName(offer, short = false) {
  if (!offer) return '';
  if (offer.shopName) return offer.shopName;
  const s = SHOP_MAP[offer.shopId];
  return (short ? s?.shortName : s?.name) || offer.shopId;
}
const POINT_RATES_KEY = 'gpu_tracker_point_rates_v1';
const PINNED_GPUS_KEY = 'gpu_tracker_pinned_gpus_v1';
const PINNED_COLS_KEY = 'gpu_tracker_pinned_cols_v1';

const DATA_COLUMNS = [
  { key: 'bench', thClass: 'col-bench', title: '' },
  { key: 'price', thClass: 'col-price', title: '' },
  { key: 'cospa', thClass: 'col-cospa', title: 'スコア ÷ 価格 × 1000' },
  { key: 'vram', thClass: 'col-vram', title: '' },
  { key: 'bw', thClass: 'col-bw', title: '' },
  { key: 'tdp', thClass: 'col-tdp', title: '' },
  { key: 'eff', thClass: 'col-eff', title: 'スコア ÷ TDP(W)' }
];
const VALID_COL_KEYS = new Set(DATA_COLUMNS.map((c) => c.key));

const BENCH_LABELS = {
  ts: 'Time Spy',
  sn: 'Steel Nomad',
  pr: 'Port Royal'
};

// Unified monochrome stroke SVG icons (matching index.html, stroke-width 1.75)
const ICO_PIN = (active) =>
  `<svg class="ico ico-sm ico-pin${active ? ' is-active' : ''}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>`;
const ICO_EXT = `<svg class="ico ico-sm ico-ext" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>`;
const ICO_CLOSE = `<svg class="ico ico-sm" viewBox="0 0 24 24" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`;
const ICO_CHEVRON = (open) =>
  `<svg class="ico ico-sm chevron-ico${open ? ' rotated' : ''}" viewBox="0 0 24 24" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>`;

// Application state
const state = {
  mode: 'local-server', // or 'static'
  today: '',
  catalog: [],
  latest: null,
  history: { byGpu: {} },
  priceMode: 'tax', // 'tax' | 'eff'
  benchKey: 'ts', // 'ts' | 'sn' | 'pr'
  selectedVendors: new Set(),
  selectedSeries: new Set(),
  inStockOnly: false,
  budgetMin: 0,
  budgetMax: 0,
  selectedVrams: new Set(),
  dynamicShops: [], // [{ id: 'kshop:<name>', name, count }]
  shopsInitialized: false,
  enabledShops: new Set(SHOPS_META.map((s) => s.id)),
  pointRates: loadSavedPointRates(),
  searchQuery: '',
  sortBy: 'bench',
  sortDir: 'desc',
  expandedGpuIds: new Set(),
  pinnedGpuIds: new Set(loadSavedPins()),
  pinnedCols: loadSavedPinnedCols(),
  compareGpuIds: [],
  pollTimer: null
};

// DOM references
const $ = (id) => document.getElementById(id);

function loadSavedPins() {
  try {
    const raw = localStorage.getItem(PINNED_GPUS_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function savePins() {
  try {
    localStorage.setItem(PINNED_GPUS_KEY, JSON.stringify([...state.pinnedGpuIds]));
  } catch {
    // ignore
  }
}

function loadSavedPinnedCols() {
  try {
    const raw = localStorage.getItem(PINNED_COLS_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.filter((x) => VALID_COL_KEYS.has(x)) : [];
  } catch {
    return [];
  }
}

function savePinnedCols() {
  try {
    localStorage.setItem(PINNED_COLS_KEY, JSON.stringify(state.pinnedCols));
  } catch {
    // ignore
  }
}

function loadSavedPointRates() {
  const defaults = Object.fromEntries(SHOPS_META.map((s) => [s.id, s.defaultPointRate]));
  try {
    const raw = localStorage.getItem(POINT_RATES_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    for (const s of SHOPS_META) {
      if (typeof parsed[s.id] === 'number' && Number.isFinite(parsed[s.id]) && parsed[s.id] >= 0 && parsed[s.id] <= 50) {
        defaults[s.id] = parsed[s.id];
      }
    }
  } catch {
    // ignore storage errors
  }
  return defaults;
}

function savePointRates() {
  try {
    localStorage.setItem(POINT_RATES_KEY, JSON.stringify(state.pointRates));
  } catch {
    // ignore
  }
}

function esc(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function fmtYen(n) {
  if (!Number.isFinite(n)) return '—';
  return `¥${Math.round(n).toLocaleString('ja-JP')}`;
}

function fmtNum(n, digits = 0) {
  if (!Number.isFinite(n)) return '—';
  return n.toLocaleString('ja-JP', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  });
}

// Compute effective price for an offer based on explicit points OR customized shop point rate
function computeOfferMetrics(offer) {
  const rate = state.pointRates[offer.shopId] ?? SHOP_MAP[offer.shopId]?.defaultPointRate ?? 0;
  // If user customized a shop's rate away from default, apply custom rate; otherwise prefer explicit scraped points
  const defaultRate = SHOP_MAP[offer.shopId]?.defaultPointRate ?? 0;
  const userCustomized = Math.abs(rate - defaultRate) > 0.001;

  let pointYen;
  let pointLabel;
  if (!userCustomized && Number.isFinite(offer.explicitPointYen) && offer.explicitPointYen > 0) {
    pointYen = offer.explicitPointYen;
    const pct = ((pointYen / offer.priceYen) * 100).toFixed(1).replace(/\.0$/, '');
    pointLabel = `${fmtYen(pointYen)} (${pct}%実表記)`;
  } else {
    pointYen = Math.round((offer.priceYen * rate) / 100);
    pointLabel = rate > 0 ? `${fmtYen(pointYen)} (${rate}%)` : 'なし (0%)';
  }

  const effPriceYen = Math.max(1, offer.priceYen - pointYen);
  return {
    ...offer,
    pointYen,
    pointLabel,
    effPriceYen,
    activePriceYen: state.priceMode === 'eff' ? effPriceYen : offer.priceYen
  };
}

// Build computed view model for every GPU given active filters/mode/shops
function computeGpuRow(gpu) {
  const priceSlot = state.latest?.byGpu?.[gpu.id] || { offers: {}, kakakuLowest: null };
  const rawOffers = Object.values(priceSlot.offers || {});

  const computedOffers = rawOffers
    .filter((o) => state.enabledShops.has(getOfferShopKey(o)))
    .map(computeOfferMetrics)
    .sort((a, b) => a.activePriceYen - b.activePriceYen);

  const bestOffer = computedOffers[0] || null;
  const activePrice = bestOffer ? bestOffer.activePriceYen : null;

  // History metrics (前日比 / 過去最安)
  const histList = state.history?.byGpu?.[gpu.id] || [];
  let prevDayDiff = null;
  let allTimeLow = null;
  let isAllTimeLow = false;

  if (histList.length > 0 && activePrice !== null) {
    const field = state.priceMode === 'eff' ? 'minEffPrice' : 'minTaxPrice';
    const values = histList.map((h) => h[field]).filter((v) => Number.isFinite(v));
    if (values.length > 0) {
      allTimeLow = Math.min(...values);
      isAllTimeLow = values.length >= 2 && activePrice <= allTimeLow;
    }
    if (histList.length >= 2) {
      const prev = histList[histList.length - 2][field];
      if (Number.isFinite(prev)) prevDayDiff = activePrice - prev;
    }
  }

  // Fallback URL if no shop currently has stock: link to Kakaku or Amazon search
  const fallbackSearchUrl =
    priceSlot.kakakuLowest?.itemUrl ||
    SHOPS_META.find((s) => state.enabledShops.has(s.id))?.searchUrl(gpu.searchQuery) ||
    SHOP_MAP.amazon.searchUrl(gpu.searchQuery);

  const benchScore = gpu.bench?.[state.benchKey] ?? null;
  const cospa = benchScore && activePrice ? (benchScore / activePrice) * 1000 : null;
  const eff = benchScore && gpu.tdpW ? benchScore / gpu.tdpW : null;

  return {
    gpu,
    benchScore,
    offers: computedOffers,
    allShopOffersCount: computedOffers.length,
    bestOffer,
    activePrice,
    primaryUrl: bestOffer ? bestOffer.url : fallbackSearchUrl,
    primaryUrlLabel: bestOffer
      ? `${getOfferShopName(bestOffer)} 最安ページへ`
      : priceSlot.kakakuLowest
      ? `価格.com掲載店 (${fmtYen(priceSlot.kakakuLowest.lowestPrice)})`
      : '新品在庫を検索',
    kakakuLowest: priceSlot.kakakuLowest,
    cospa,
    eff,
    histList,
    prevDayDiff,
    allTimeLow,
    isAllTimeLow,
    hasSale: computedOffers.some((o) => o.isSale)
  };
}

function getFilteredRows() {
  const tokens = state.searchQuery
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  const computed = state.catalog.map(computeGpuRow);

  const SERIES_BY_VENDOR = {
    nvidia: new Set(['rtx50', 'rtx40', 'rtx30', 'rtx20', 'gtx16', 'gtx10', 'gtx900', 'gtx700', 'nv_old', 'quadro', 'pro', 'dc']),
    amd: new Set(['rx9000', 'rx7000', 'rx6000', 'rx5000', 'rxvega', 'rx500', 'rx400', 'r9_r7', 'hd_old', 'pro', 'dc']),
    intel: new Set(['arc', 'pro'])
  };
  const SHARED_SERIES = new Set(['pro', 'dc']);

  const matchesFilter = (row) => {
    const g = row.gpu;

    // Manufacturer & Series filter (supports vendor-only, series-only, or combined; intersects on shared PRO/DC series)
    if (state.selectedVendors.size > 0 || state.selectedSeries.size > 0) {
      const inSeries = state.selectedSeries.has(g.series);
      const inVendor = state.selectedVendors.has(g.vendor);
      if (state.selectedVendors.size > 0 && state.selectedSeries.size > 0) {
        if (inSeries && SHARED_SERIES.has(g.series) && !inVendor) return false;
        const vendorSeries = SERIES_BY_VENDOR[g.vendor];
        const vendorHasSeriesPicked = vendorSeries && [...state.selectedSeries].some((s) => vendorSeries.has(s));
        const matchByVendor = inVendor && (!vendorHasSeriesPicked || inSeries);
        if (!matchByVendor && !inSeries) return false;
      } else if (state.selectedVendors.size > 0) {
        if (!inVendor) return false;
      } else {
        if (!inSeries) return false;
      }
    }

    // In-stock only
    if (state.inStockOnly && row.activePrice === null) return false;

    // Budget range filter (min ~ max)
    if (state.budgetMin > 0) {
      if (row.activePrice === null || row.activePrice < state.budgetMin) return false;
    }
    if (state.budgetMax > 0) {
      if (row.activePrice === null || row.activePrice > state.budgetMax) return false;
    }

    // VRAM multi-select exact filter
    if (state.selectedVrams.size > 0) {
      if (!g.vramGb || !state.selectedVrams.has(g.vramGb)) return false;
    }

    // Keyword OR search
    if (tokens.length > 0) {
      const hay = `${g.name} ${g.series} ${g.vendor} ${row.bestOffer ? getOfferShopName(row.bestOffer) : ''}`.toLowerCase();
      if (!tokens.some((tok) => hay.includes(tok))) return false;
    }

    return true;
  };

  // Pinned GPUs ALWAYS bypass filters and stay visible!
  const filtered = [];
  for (const row of computed) {
    const isPinned = state.pinnedGpuIds.has(row.gpu.id);
    const matched = matchesFilter(row);
    if (isPinned || matched) {
      row.isPinned = isPinned;
      row.matchedFilter = matched;
      filtered.push(row);
    }
  }

  // Sort: pinned GPUs ALWAYS stay fixed at the very top!
  const dir = state.sortDir === 'asc' ? 1 : -1;
  filtered.sort((a, b) => {
    if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;

    let va, vb;
    switch (state.sortBy) {
      case 'name':
        return a.gpu.name.localeCompare(b.gpu.name, 'ja') * dir;
      case 'bench':
        va = a.benchScore;
        vb = b.benchScore;
        break;
      case 'price':
        va = a.activePrice;
        vb = b.activePrice;
        break;
      case 'cospa':
        va = a.cospa;
        vb = b.cospa;
        break;
      case 'vram':
        va = a.gpu.vramGb;
        vb = b.gpu.vramGb;
        break;
      case 'bw':
        va = a.gpu.bandwidthGbs;
        vb = b.gpu.bandwidthGbs;
        break;
      case 'tdp':
        va = a.gpu.tdpW;
        vb = b.gpu.tdpW;
        break;
      case 'eff':
        va = a.eff;
        vb = b.eff;
        break;
      default:
        va = a.benchScore;
        vb = b.benchScore;
    }
    const aNull = va === null || va === undefined;
    const bNull = vb === null || vb === undefined;
    if (aNull && bNull) return 0;
    if (aNull) return 1; // Always push nulls to bottom
    if (bNull) return -1;
    return (va - vb) * dir;
  });

  return filtered;
}

// ==================== SVG HISTORY CHART (Flat, Clear Axes, Units & Dates) ====================
function buildHistorySvg(histList, mode = 'tax') {
  const field = mode === 'eff' ? 'minEffPrice' : 'minTaxPrice';
  const modeLabel = mode === 'eff' ? '実質最安' : '税込最安';
  const pts = (histList || [])
    .map((h) => ({ date: h.date, val: h[field] }))
    .filter((p) => Number.isFinite(p.val));

  if (pts.length === 0) {
    return `<div class="empty-cell" style="padding:24px 8px;">価格履歴データはまだありません。更新ごとに日別最安値が記録されます。</div>`;
  }

  const w = 460;
  const h = 192;
  const padL = 72;
  const padR = 24;
  const padT = 28;
  const padB = 32;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const vals = pts.map((p) => p.val);
  const rawMin = Math.min(...vals);
  const rawMax = Math.max(...vals);
  let minV = rawMin;
  let maxV = rawMax;
  if (minV === maxV) {
    minV = Math.max(0, Math.round((minV * 0.94) / 1000) * 1000);
    maxV = Math.round((maxV * 1.06) / 1000) * 1000;
  } else {
    const pad = Math.max(1000, Math.round((maxV - minV) * 0.15));
    minV = Math.max(0, minV - pad);
    maxV = maxV + pad;
  }

  const xOf = (i) => (pts.length === 1 ? padL + plotW / 2 : padL + (i / (pts.length - 1)) * plotW);
  const yOf = (v) => padT + plotH - ((v - minV) / (maxV - minV || 1)) * plotH;
  const shortDate = (d) => (d && d.length >= 10 ? d.slice(5).replace('-', '/') : d || '');

  const coords = pts.map((p, i) => ({ x: xOf(i), y: yOf(p.val), ...p }));
  const linePath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'}${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');

  const midV = Math.round((minV + maxV) / 2);
  const yTicks = [maxV, midV, minV];

  // X-axis date ticks (start, middle if >=3 points, end)
  const xTickIndices =
    pts.length === 1
      ? [0]
      : pts.length === 2
      ? [0, 1]
      : [0, Math.floor((pts.length - 1) / 2), pts.length - 1];

  const last = coords[coords.length - 1];
  const minIdx = vals.indexOf(rawMin);
  const minCoord = coords[minIdx];

  return `
    <svg class="svg-chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="${modeLabel}の日別推移グラフ（単位：円）">
      <!-- Axis unit & series label -->
      <text x="${padL - 8}" y="14" text-anchor="end" fill="#768194" font-size="10">単位: 円</text>
      <text x="${w - padR}" y="14" text-anchor="end" fill="#4b5565" font-size="10">${modeLabel}（${esc(pts[0].date)} 〜 ${esc(pts[pts.length - 1].date)}）</text>

      <!-- Y-axis gridlines & labels -->
      ${yTicks
        .map((tv) => {
          const y = yOf(tv).toFixed(1);
          return `
            <line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="#e2e6ed" stroke-width="1"/>
            <text x="${padL - 8}" y="${Number(y) + 3.5}" text-anchor="end" fill="#768194" font-size="10">${fmtYen(tv)}</text>
          `;
        })
        .join('')}

      <!-- Y & X axis baselines -->
      <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + plotH}" stroke="#cbd2de" stroke-width="1"/>
      <line x1="${padL}" y1="${padT + plotH}" x2="${w - padR}" y2="${padT + plotH}" stroke="#cbd2de" stroke-width="1"/>

      <!-- Solid single-color polyline (no gradient fill) -->
      ${coords.length > 1 ? `<path d="${linePath}" fill="none" stroke="#2563eb" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>` : ''}

      <!-- Data points -->
      ${coords
        .map((c, idx) => {
          const isLast = idx === coords.length - 1;
          const isMin = idx === minIdx && pts.length > 1;
          const fill = isMin ? '#15803d' : '#2563eb';
          return `
            <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="${isLast || isMin ? 4 : 2.5}" fill="${fill}" stroke="#ffffff" stroke-width="1.5">
              <title>${c.date}: ${fmtYen(c.val)}</title>
            </circle>
          `;
        })
        .join('')}

      <!-- Explicit callout for latest point -->
      <text x="${Math.min(w - padR, last.x).toFixed(1)}" y="${Math.max(padT + 10, last.y - 9).toFixed(1)}" text-anchor="${pts.length === 1 ? 'middle' : 'end'}" fill="#1a1f2b" font-size="10.5" font-weight="600">${fmtYen(last.val)}</text>
      ${
        pts.length > 1 && minIdx !== coords.length - 1
          ? `<text x="${Math.max(padL + 4, minCoord.x).toFixed(1)}" y="${Math.min(padT + plotH - 6, minCoord.y + 15).toFixed(1)}" text-anchor="${minIdx === 0 ? 'start' : 'middle'}" fill="#15803d" font-size="10">最安 ${fmtYen(minCoord.val)}</text>`
          : ''
      }

      <!-- X-axis date ticks -->
      ${xTickIndices
        .map((idx, pos) => {
          const c = coords[idx];
          const anchor = pts.length === 1 ? 'middle' : pos === 0 ? 'start' : pos === xTickIndices.length - 1 ? 'end' : 'middle';
          return `
            <line x1="${c.x.toFixed(1)}" y1="${padT + plotH}" x2="${c.x.toFixed(1)}" y2="${padT + plotH + 4}" stroke="#cbd2de" stroke-width="1"/>
            <text x="${c.x.toFixed(1)}" y="${h - 10}" text-anchor="${anchor}" fill="#4b5565" font-size="10">${esc(shortDate(c.date))}</text>
          `;
        })
        .join('')}
    </svg>
  `;
}

// ==================== RENDERING ====================
function renderVramFilters() {
  const wrap = $('vramGroup');
  if (!wrap) return;
  const distinctVrams = [...new Set(state.catalog.map((g) => g.vramGb).filter((v) => Number.isFinite(v)))].sort(
    (a, b) => a - b
  );
  const allActive = state.selectedVrams.size === 0;
  wrap.innerHTML = [
    `<button type="button" class="pill pill-sm ${allActive ? 'active' : ''}" data-vram="all">すべて</button>`,
    ...distinctVrams.map(
      (v) =>
        `<button type="button" class="pill pill-sm ${state.selectedVrams.has(v) ? 'active' : ''}" data-vram="${v}">${v}GB</button>`
    )
  ].join('');
}

function getAllShopIds() {
  return [...MAJOR_SHOP_IDS, ...state.dynamicShops.map((s) => s.id)];
}

function syncDynamicShopsFromLatest() {
  const counts = new Map();
  const byGpu = state.latest?.byGpu || {};
  for (const slot of Object.values(byGpu)) {
    for (const o of Object.values(slot.offers || {})) {
      if (o.shopId === 'kakaku_other' && o.shopName) {
        const name = String(o.shopName).trim();
        if (!name) continue;
        counts.set(name, (counts.get(name) || 0) + 1);
      }
    }
  }
  const prevKnown = new Set(state.dynamicShops.map((s) => s.id));
  state.dynamicShops = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ja'))
    .map(([name, count]) => ({ id: `kshop:${name}`, name, count }));

  if (!state.shopsInitialized) {
    state.enabledShops = new Set(getAllShopIds());
    state.shopsInitialized = true;
  } else {
    for (const s of state.dynamicShops) {
      if (!prevKnown.has(s.id)) state.enabledShops.add(s.id);
    }
  }
}

function renderShopFilters() {
  const wrap = $('shopFilterGroup');
  wrap.innerHTML = SHOPS_META.map((s) => {
    const active = state.enabledShops.has(s.id);
    const rate = state.pointRates[s.id] ?? s.defaultPointRate;
    return `
      <button type="button" class="pill shop-pill ${active ? 'active' : ''}" data-shop="${esc(s.id)}">
        <span>${esc(s.shortName)}</span>
        ${rate > 0 ? `<small>${rate}%</small>` : ''}
      </button>
    `;
  }).join('');

  const extraSec = $('extraShopSection');
  const extraWrap = $('extraShopFilterGroup');
  if (extraSec && extraWrap) {
    if (state.dynamicShops.length > 0) {
      extraSec.classList.remove('hidden');
      extraWrap.innerHTML = state.dynamicShops
        .map((s) => {
          const active = state.enabledShops.has(s.id);
          return `<button type="button" class="pill shop-pill shop-pill-extra ${active ? 'active' : ''}" data-shop="${esc(s.id)}">${esc(s.name)}</button>`;
        })
        .join('');
    } else {
      extraSec.classList.add('hidden');
      extraWrap.innerHTML = '';
    }
  }
}

function renderDetailRowHtml(row) {
  const g = row.gpu;
  const matchedShopIds = new Set(row.offers.map((o) => o.shopId));
  const missingShops = SHOPS_META.filter((s) => s.id !== 'kakaku_other' && state.enabledShops.has(s.id) && !matchedShopIds.has(s.id));

  const offerRows =
    row.offers.length > 0
      ? row.offers
          .map((o, idx) => {
            const shopDispName = getOfferShopName(o);
            return `
              <tr class="${idx === 0 ? 'best-offer-row' : ''}">
                <td>
                  <span class="shop-name-plain">${esc(shopDispName)}</span>
                  ${idx === 0 ? '<span class="tag tag-atl" style="margin-left:6px;">最安</span>' : ''}
                  ${o.isSale ? '<span class="tag tag-sale" style="margin-left:4px;">SALE</span>' : ''}
                </td>
                <td><div class="offer-title" title="${esc(o.title)}">${esc(o.title)}</div></td>
                <td class="num-cell">${fmtYen(o.priceYen)}</td>
                <td style="color:var(--text-secondary);font-size:11px;">${esc(o.pointLabel)}</td>
                <td class="num-cell" style="color:var(--text);">${fmtYen(o.effPriceYen)}</td>
                <td style="font-size:11px;color:var(--text-muted);">${o.source === 'direct' ? '直接取得' : '価格.com経由'}</td>
                <td>
                  <a href="${esc(o.url)}" target="_blank" rel="noopener noreferrer" class="offer-btn">販売ページ ${ICO_EXT}</a>
                </td>
              </tr>
            `;
          })
          .join('')
      : `<tr><td colspan="7" style="padding:16px;color:var(--text-secondary);">選択中のショップで新品在庫の一致がありませんでした。下の各ショップ検索リンクから直接確認できます。</td></tr>`;

  const field = state.priceMode === 'eff' ? 'minEffPrice' : 'minTaxPrice';
  const histVals = row.histList.map((h) => h[field]).filter((v) => Number.isFinite(v));
  const minHist = histVals.length ? Math.min(...histVals) : row.activePrice;
  const maxHist = histVals.length ? Math.max(...histVals) : row.activePrice;

  return `
    <tr class="detail-row" data-detail-for="${esc(g.id)}">
      <td colspan="11">
        <div class="detail-wrap">
          <div>
            <div class="detail-section-title">
              <span>${esc(g.name)} — ショップ別 新品価格（${state.priceMode === 'eff' ? '実質価格順' : '税込価格順'}）</span>
              ${
                row.kakakuLowest
                  ? `<a href="${esc(row.kakakuLowest.itemUrl)}" target="_blank" rel="noopener noreferrer" class="mini-link">価格.com最安: ${fmtYen(row.kakakuLowest.lowestPrice)} (${esc(row.kakakuLowest.lowestShop)})</a>`
                  : ''
              }
            </div>
            <div style="overflow-x:auto;">
              <table class="shop-offers-table">
                <thead>
                  <tr>
                    <th>ショップ</th>
                    <th>商品名</th>
                    <th>税込価格</th>
                    <th>ポイント還元</th>
                    <th>実質価格</th>
                    <th>取得元</th>
                    <th>リンク</th>
                  </tr>
                </thead>
                <tbody>${offerRows}</tbody>
              </table>
            </div>

            ${
              missingShops.length > 0
                ? `
                  <div class="fallback-shops">
                    <div class="fallback-label">未ヒット店舗で新品・在庫ありを直接検索</div>
                    <div class="fallback-links">
                      ${missingShops
                        .map(
                          (s) => `
                          <a href="${esc(s.searchUrl(g.searchQuery))}" target="_blank" rel="noopener noreferrer" class="fallback-link">
                            <span>${esc(s.name)}</span>
                            ${ICO_EXT}
                          </a>`
                        )
                        .join('')}
                    </div>
                  </div>
                `
                : ''
            }
          </div>

          <div class="chart-card">
            <div class="detail-section-title" style="margin-bottom:0;">
              <span>日別最安値推移（${state.priceMode === 'eff' ? '実質価格' : '税込価格'}）</span>
              <span style="font-size:11px;font-weight:400;color:var(--text-muted);">記録 ${row.histList.length}日</span>
            </div>
            <div class="chart-stats">
              <div class="chart-stat">
                <div class="chart-stat-label">最新最安</div>
                <div class="chart-stat-val">${fmtYen(row.activePrice)}</div>
              </div>
              <div class="chart-stat">
                <div class="chart-stat-label">記録最安</div>
                <div class="chart-stat-val" style="color:var(--down);">${fmtYen(minHist)}</div>
              </div>
              <div class="chart-stat">
                <div class="chart-stat-label">記録最高</div>
                <div class="chart-stat-val" style="color:var(--up);">${fmtYen(maxHist)}</div>
              </div>
            </div>
            ${buildHistorySvg(row.histList, state.priceMode)}
          </div>
        </div>
      </td>
    </tr>
  `;
}

function renderTable() {
  const rows = getFilteredRows();

  // Compute max benchmark score for bar scaling across catalog
  const maxBench = Math.max(
    1,
    ...state.catalog.map((g) => g.bench?.[state.benchKey] || 0)
  );

  // Compute top cospa thresholds
  const cospaVals = rows.map((r) => r.cospa).filter((v) => Number.isFinite(v)).sort((a, b) => b - a);
  const cospaHighThreshold = cospaVals[Math.min(5, Math.max(0, cospaVals.length - 1))] || Infinity;
  const cospaMidThreshold = cospaVals[Math.min(15, Math.max(0, cospaVals.length - 1))] || Infinity;

  // Update Summary Strip
  const kpiBaseRows = rows.some((r) => r.matchedFilter) ? rows.filter((r) => r.matchedFilter) : rows;
  const pricedRows = kpiBaseRows.filter((r) => r.activePrice !== null);
  $('kpiShown').textContent = kpiBaseRows.length;
  $('kpiPriced').textContent = pricedRows.length;
  $('kpiSaleCount').textContent = pricedRows.filter((r) => r.hasSale).length;
  $('kpiAtlCount').textContent = pricedRows.filter((r) => r.isAllTimeLow).length;
  const allShopIds = getAllShopIds();
  const enabledCount = allShopIds.filter((id) => state.enabledShops.has(id)).length;
  $('kpiActiveShops').textContent = enabledCount;
  if ($('kpiTotalShops')) $('kpiTotalShops').textContent = allShopIds.length;
  $('kpiPriceModeDesc').textContent = state.priceMode === 'eff' ? '実質価格基準（ポイント込）' : '税込価格基準';

  const bestCospaRow = [...pricedRows].filter((r) => r.cospa).sort((a, b) => b.cospa - a.cospa)[0];
  if (bestCospaRow) {
    const vramBadge = bestCospaRow.gpu.vramGb
      ? `<span class="summary-vram-tag">VRAM ${bestCospaRow.gpu.vramGb}GB</span>`
      : '';
    $('kpiBestValueName').innerHTML = `<a href="${esc(bestCospaRow.primaryUrl)}" target="_blank" rel="noopener noreferrer" class="summary-best-link" title="${esc(bestCospaRow.gpu.name)}">${esc(bestCospaRow.gpu.name)}</a>${vramBadge}`;
    $('kpiBestValueMeta').textContent = `${fmtYen(bestCospaRow.activePrice)}（${getOfferShopName(bestCospaRow.bestOffer)}） / コスパ ${fmtNum(bestCospaRow.cospa, 1)}`;
  } else {
    $('kpiBestValueName').textContent = '—';
    $('kpiBestValueMeta').textContent = '在庫ありデータなし';
  }

  // Mobile active-filter badge count
  const activeFilterCount =
    state.selectedVendors.size +
    state.selectedSeries.size +
    (state.budgetMin > 0 || state.budgetMax > 0 ? 1 : 0) +
    state.selectedVrams.size +
    (state.inStockOnly ? 1 : 0) +
    (enabledCount < allShopIds.length ? 1 : 0);
  const mfBadge = $('mobileActiveFilterBadge');
  if (mfBadge) {
    if (activeFilterCount > 0) {
      mfBadge.textContent = `${activeFilterCount}`;
      mfBadge.classList.remove('hidden');
    } else {
      mfBadge.classList.add('hidden');
    }
  }

  const pinnedCount = rows.filter((r) => r.isPinned).length;
  const pinnedStatusWrap = $('pinnedStatusWrap');
  if (pinnedCount > 0) {
    pinnedStatusWrap.classList.remove('hidden');
    $('pinnedCountText').textContent = `行固定: ${pinnedCount}機種`;
  } else {
    pinnedStatusWrap.classList.add('hidden');
  }

  const pinnedColsStatusWrap = $('pinnedColsStatusWrap');
  if (pinnedColsStatusWrap) {
    if (state.pinnedCols.length > 0) {
      pinnedColsStatusWrap.classList.remove('hidden');
      $('pinnedColsCountText').textContent = `列固定: ${state.pinnedCols.length}列`;
    } else {
      pinnedColsStatusWrap.classList.add('hidden');
    }
  }

  $('tableCountText').textContent = `${rows.length} 機種（在庫あり ${rows.filter((r) => r.activePrice !== null).length}）`;

  // Compute ordered data columns: pinned horizontal columns first (right after GPU名称), then unpinned
  const pinnedColSet = new Set(state.pinnedCols);
  const orderedCols = [
    ...state.pinnedCols.map((k) => DATA_COLUMNS.find((c) => c.key === k)).filter(Boolean),
    ...DATA_COLUMNS.filter((c) => !pinnedColSet.has(c.key))
  ];
  const lastPinnedColKey = state.pinnedCols.length > 0 ? state.pinnedCols[state.pinnedCols.length - 1] : null;

  const colLabel = (key) => {
    switch (key) {
      case 'bench': return BENCH_LABELS[state.benchKey];
      case 'price': return state.priceMode === 'eff' ? '実質最安' : '税込最安';
      case 'cospa': return 'コスパ';
      case 'vram': return 'VRAM';
      case 'bw': return '帯域';
      case 'tdp': return 'TDP';
      case 'eff': return '電力効率';
      default: return key;
    }
  };

  // Render dynamic table header with horizontal column pin buttons
  const thead = $('gpuTableHead');
  if (thead) {
    const sortClass = (key) => (state.sortBy === key ? (state.sortDir === 'asc' ? 'sorted-asc' : 'sorted-desc') : '');
    const sortInd = (key) => (state.sortBy === key ? (state.sortDir === 'asc' ? '▲' : '▼') : '');
    const nameEdgeClass = state.pinnedCols.length === 0 ? 'sticky-edge' : '';
    thead.innerHTML = `
      <tr>
        <th class="col-pin" title="最上位に行固定（絞り込み中も常時表示）">固定</th>
        <th class="col-compare" title="チェックした機種を並べて比較">比較</th>
        <th class="col-name sticky-col ${nameEdgeClass} sortable ${sortClass('name')}" data-sort="name">GPU名称 <span class="sort-ind">${sortInd('name')}</span></th>
        ${orderedCols
          .map((col) => {
            const isColPinned = pinnedColSet.has(col.key);
            const edgeCls = col.key === lastPinnedColKey ? 'sticky-edge' : '';
            return `
              <th class="${col.thClass} ${isColPinned ? 'sticky-data-col col-pinned' : ''} ${edgeCls} sortable ${sortClass(col.key)}" data-sort="${col.key}" data-col-key="${col.key}" ${col.title ? `title="${esc(col.title)}"` : ''}>
                <span class="th-inner">
                  <span>${esc(colLabel(col.key))}</span>
                  <span class="sort-ind">${sortInd(col.key)}</span>
                  <button type="button" class="col-pin-btn ${isColPinned ? 'active' : ''}" data-col-pin="${col.key}" title="${isColPinned ? 'この列の固定を解除' : 'この列をGPU名の右に固定（横スクロール時に便利）'}" aria-label="${esc(colLabel(col.key))}列を固定">${ICO_PIN(isColPinned)}</button>
                </span>
              </th>
            `;
          })
          .join('')}
        <th class="col-expand">店舗一覧</th>
      </tr>
    `;
  }

  const tbody = $('gpuTableBody');
  if (rows.length === 0) {
    tbody.innerHTML = `<tr><td colspan="11" class="empty-cell">該当するGPUがありません。絞り込み条件を変更するか「リセット」を押してください。</td></tr>`;
    syncStickyColumnOffsets();
    return;
  }

  const htmlParts = [];
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const g = r.gpu;
    const isPinned = r.isPinned;
    const isLastPinned = isPinned && (i === rows.length - 1 || !rows[i + 1].isPinned);
    const isCompared = state.compareGpuIds.includes(g.id);
    const isExpanded = state.expandedGpuIds.has(g.id);
    const barPct = r.benchScore ? Math.max(3, Math.min(100, (r.benchScore / maxBench) * 100)) : 0;

    // Diff indicator
    let diffHtml = '';
    if (r.prevDayDiff !== null && r.prevDayDiff !== 0) {
      const cls = r.prevDayDiff < 0 ? 'down' : 'up';
      const arrow = r.prevDayDiff < 0 ? '▼' : '▲';
      diffHtml = `<span class="price-diff ${cls}">${arrow}${fmtYen(Math.abs(r.prevDayDiff))}</span>`;
    }

    // Price cell
    let priceHtml;
    if (r.bestOffer) {
      const altText =
        state.priceMode === 'eff'
          ? `税込 ${fmtYen(r.bestOffer.priceYen)} / pt -${fmtYen(r.bestOffer.pointYen)}`
          : r.bestOffer.pointYen > 0
          ? `実質 ${fmtYen(r.bestOffer.effPriceYen)} (pt -${fmtYen(r.bestOffer.pointYen)})`
          : '';
      priceHtml = `
        <div class="price-main-row">
          <span class="price-amount">${fmtYen(r.activePrice)}</span>
          ${diffHtml}
        </div>
        <div class="price-meta-row">
          <span class="shop-name-plain">${esc(getOfferShopName(r.bestOffer, true))}</span>
          ${r.bestOffer.isSale ? '<span class="tag tag-sale">SALE</span>' : ''}
          ${r.isAllTimeLow ? '<span class="tag tag-atl">過去最安</span>' : ''}
        </div>
        ${altText ? `<div class="price-alt-note">${esc(altText)}</div>` : ''}
      `;
    } else if (r.kakakuLowest) {
      priceHtml = `
        <div class="price-main-row">
          <span class="price-amount no-stock">11店外 ${fmtYen(r.kakakuLowest.lowestPrice)}</span>
        </div>
        <div class="price-alt-note">${esc(r.kakakuLowest.lowestShop)}（参考）</div>
      `;
    } else {
      priceHtml = `
        <div class="price-main-row"><span class="price-amount no-stock">新品在庫なし</span></div>
        ${g.refPriceYen ? `<div class="price-alt-note">参考 ${fmtYen(g.refPriceYen)}</div>` : ''}
      `;
    }

    // Cospa cell
    let cospaHtml = '<span style="color:var(--text-muted);">—</span>';
    if (r.cospa !== null) {
      const cls = r.cospa >= cospaHighThreshold ? 'tier-high' : r.cospa >= cospaMidThreshold ? 'tier-mid' : '';
      cospaHtml = `<span class="cospa-val ${cls}">${fmtNum(r.cospa, 1)}</span>`;
    }

    const renderDataCell = (colKey) => {
      const isColPinned = pinnedColSet.has(colKey);
      const pinClasses = `${isColPinned ? 'sticky-data-col col-pinned' : ''} ${colKey === lastPinnedColKey ? 'sticky-edge' : ''}`.trim();
      const attr = `data-col-key="${colKey}"`;
      switch (colKey) {
        case 'bench':
          return `<td class="bench-cell ${pinClasses}" ${attr}>${
            r.benchScore
              ? `<div class="bench-inline"><span class="bench-score-num">${fmtNum(r.benchScore)}</span><div class="bench-bar-track"><div class="bench-bar-fill ${g.vendor}" style="width:${barPct.toFixed(1)}%"></div></div></div>`
              : '<span style="color:var(--text-muted);">—</span>'
          }</td>`;
        case 'price':
          return `<td class="price-cell ${pinClasses}" ${attr}>${priceHtml}</td>`;
        case 'cospa':
          return `<td class="${pinClasses}" ${attr}>${cospaHtml}</td>`;
        case 'vram':
          return `<td class="num-cell ${pinClasses}" ${attr}>${g.vramGb ? `${g.vramGb}GB` : '—'}</td>`;
        case 'bw':
          return `<td class="num-cell ${pinClasses}" ${attr}>${g.bandwidthGbs ? `${g.bandwidthGbs} GB/s` : '—'}</td>`;
        case 'tdp':
          return `<td class="num-cell ${pinClasses}" ${attr}>${g.tdpW ? `${g.tdpW}W` : '—'}</td>`;
        case 'eff':
          return `<td class="num-cell ${pinClasses}" ${attr}>${r.eff ? fmtNum(r.eff, 1) : '—'}</td>`;
        default:
          return '<td>—</td>';
      }
    };

    const rowClasses = [
      'gpu-row',
      isPinned ? 'is-pinned' : '',
      isLastPinned ? 'is-pinned-last' : '',
      isCompared ? 'is-compared' : ''
    ]
      .filter(Boolean)
      .join(' ');

    const nameEdgeClass = state.pinnedCols.length === 0 ? 'sticky-edge' : '';

    htmlParts.push(`
      <tr class="${rowClasses}" data-gpu-id="${esc(g.id)}">
        <td class="col-pin">
          <button type="button" class="row-pin-btn ${isPinned ? 'active' : ''}" data-row-pin="${esc(g.id)}" title="${isPinned ? 'ピン固定を解除' : '最上位に固定（絞り込み中も常時表示）'}" aria-label="${esc(g.name)}を最上位に固定">${ICO_PIN(isPinned)}</button>
        </td>
        <td class="col-compare">
          <input type="checkbox" class="pin-checkbox" data-compare="${esc(g.id)}" ${isCompared ? 'checked' : ''} aria-label="${esc(g.name)}を比較に追加" />
        </td>
        <td class="sticky-col ${nameEdgeClass}">
          <div class="gpu-name-cell">
            <span class="vendor-bar ${g.vendor}"></span>
            <div class="gpu-link-wrap">
              <div class="gpu-name-line">
                <a href="${esc(r.primaryUrl)}" target="_blank" rel="noopener noreferrer" class="gpu-name-link" title="${esc(r.bestOffer ? `${r.bestOffer.title} (${r.primaryUrlLabel})` : r.primaryUrlLabel)}">
                  <span>${esc(g.name)}</span>
                  ${ICO_EXT}
                </a>
                ${isPinned ? `<span class="tag tag-pin">${r.matchedFilter ? '固定' : '固定・条件外'}</span>` : ''}
              </div>
              <span class="gpu-link-sub">${esc(r.primaryUrlLabel)}</span>
            </div>
          </div>
        </td>
        ${orderedCols.map((c) => renderDataCell(c.key)).join('')}
        <td>
          <button type="button" class="expand-btn ${isExpanded ? 'open' : ''}" data-expand="${esc(g.id)}">
            <span>${r.allShopOffersCount > 0 ? `${r.allShopOffersCount}店` : '検索'}</span>
            ${ICO_CHEVRON(isExpanded)}
          </button>
        </td>
      </tr>
    `);

    if (isExpanded) {
      htmlParts.push(renderDetailRowHtml(r));
    }
  }

  tbody.innerHTML = htmlParts.join('');
  syncStickyColumnOffsets();
}

// Compute exact left offsets for horizontally pinned columns right beside sticky GPU名称
function syncStickyColumnOffsets() {
  const table = $('gpuTable');
  if (!table) return;
  const nameTh = table.querySelector('thead th.col-name');
  if (!nameTh) return;
  let offset = Math.round(nameTh.getBoundingClientRect().width);
  for (const key of state.pinnedCols) {
    const th = table.querySelector(`thead th[data-col-key="${key}"]`);
    if (!th) continue;
    const leftVal = `${offset}px`;
    th.style.left = leftVal;
    table.querySelectorAll(`tbody td[data-col-key="${key}"]`).forEach((td) => {
      td.style.left = leftVal;
    });
    offset += Math.round(th.getBoundingClientRect().width);
  }
}

function renderCompareDock() {
  const dock = $('compareDock');
  if (state.compareGpuIds.length === 0) {
    dock.classList.add('hidden');
    return;
  }
  dock.classList.remove('hidden');
  $('compareDockItems').innerHTML = state.compareGpuIds
    .map((id) => {
      const g = state.catalog.find((x) => x.id === id);
      if (!g) return '';
      return `
        <span class="dock-chip">
          <span>${esc(g.name)}</span>
          <button type="button" data-uncompare="${esc(id)}" aria-label="${esc(g.name)}を比較から解除">${ICO_CLOSE}</button>
        </span>
      `;
    })
    .join('');

  const btn = $('openCompareModalBtn');
  btn.disabled = state.compareGpuIds.length < 2;
  btn.textContent = `並べて比較 (${state.compareGpuIds.length}機種)`;
}

function openCompareModal() {
  const rows = state.compareGpuIds
    .map((id) => state.catalog.find((g) => g.id === id))
    .filter(Boolean)
    .map(computeGpuRow);

  if (rows.length < 2) return;

  const bestPrice = Math.min(...rows.map((r) => r.activePrice ?? Infinity));
  const bestTs = Math.max(...rows.map((r) => r.gpu.bench?.ts || 0));
  const bestSn = Math.max(...rows.map((r) => r.gpu.bench?.sn || 0));
  const bestPr = Math.max(...rows.map((r) => r.gpu.bench?.pr || 0));
  const bestCospa = Math.max(...rows.map((r) => r.cospa || 0));
  const bestVram = Math.max(...rows.map((r) => r.gpu.vramGb || 0));
  const bestBw = Math.max(...rows.map((r) => r.gpu.bandwidthGbs || 0));
  const bestEff = Math.max(...rows.map((r) => r.eff || 0));
  const minTdp = Math.min(...rows.map((r) => r.gpu.tdpW ?? Infinity));

  const benchBarRow = (label, key, maxVal) => `
    <tr>
      <th>${label}</th>
      ${rows
        .map((r) => {
          const val = r.gpu.bench?.[key];
          const pct = val && maxVal ? Math.round((val / maxVal) * 100) : 0;
          return `
            <td class="${val === maxVal && maxVal > 0 ? 'compare-best' : ''}">
              ${
                val
                  ? `
                  <div class="compare-bar-wrap">
                    <div class="compare-bar-meta">
                      <span>${fmtNum(val)}</span>
                      <span style="color:var(--text-muted);">${pct}%</span>
                    </div>
                    <div class="bench-bar-track">
                      <div class="bench-bar-fill ${r.gpu.vendor}" style="width:${pct}%"></div>
                    </div>
                  </div>
                  `
                  : '—'
              }
            </td>
          `;
        })
        .join('')}
    </tr>
  `;

  $('compareModalBody').innerHTML = `
    <div style="overflow-x:auto;">
      <table class="compare-grid">
        <thead>
          <tr>
            <th>項目</th>
            ${rows
              .map(
                (r) => `
                <th>
                  <a href="${esc(r.primaryUrl)}" target="_blank" rel="noopener noreferrer" class="gpu-name-link">
                    <span>${esc(r.gpu.name)}</span>
                    ${ICO_EXT}
                  </a>
                </th>
              `
              )
              .join('')}
          </tr>
        </thead>
        <tbody>
          <tr>
            <th>${state.priceMode === 'eff' ? '実質最安' : '税込最安'}</th>
            ${rows
              .map(
                (r) => `
                <td class="${r.activePrice === bestPrice ? 'compare-best' : ''}">
                  <div style="font-size:15px;font-weight:600;">${fmtYen(r.activePrice)}</div>
                  <div style="font-size:11px;color:var(--text-muted);">${r.bestOffer ? esc(getOfferShopName(r.bestOffer)) : '在庫なし'}</div>
                </td>
              `
              )
              .join('')}
          </tr>
          <tr>
            <th>コスパ（${BENCH_LABELS[state.benchKey]}）</th>
            ${rows.map((r) => `<td class="${r.cospa && r.cospa === bestCospa ? 'compare-best' : ''}">${r.cospa ? fmtNum(r.cospa, 1) : '—'}</td>`).join('')}
          </tr>
          ${benchBarRow('Time Spy (1440p)', 'ts', bestTs)}
          ${benchBarRow('Steel Nomad (4K)', 'sn', bestSn)}
          ${benchBarRow('Port Royal (RT)', 'pr', bestPr)}
          <tr>
            <th>VRAM容量</th>
            ${rows.map((r) => `<td class="${r.gpu.vramGb === bestVram ? 'compare-best' : ''}">${r.gpu.vramGb ? `${r.gpu.vramGb}GB` : '—'}</td>`).join('')}
          </tr>
          <tr>
            <th>VRAM帯域</th>
            ${rows.map((r) => `<td class="${r.gpu.bandwidthGbs === bestBw ? 'compare-best' : ''}">${r.gpu.bandwidthGbs ? `${r.gpu.bandwidthGbs} GB/s` : '—'}</td>`).join('')}
          </tr>
          <tr>
            <th>TDP</th>
            ${rows.map((r) => `<td class="${r.gpu.tdpW === minTdp ? 'compare-best' : ''}">${r.gpu.tdpW ? `${r.gpu.tdpW}W` : '—'}</td>`).join('')}
          </tr>
          <tr>
            <th>電力効率</th>
            ${rows.map((r) => `<td class="${r.eff && r.eff === bestEff ? 'compare-best' : ''}">${r.eff ? fmtNum(r.eff, 1) : '—'}</td>`).join('')}
          </tr>
        </tbody>
      </table>
    </div>
  `;

  $('compareModal').classList.remove('hidden');
}

function openPointsModal() {
  $('pointRateList').innerHTML = SHOPS_META.filter((s) => s.id !== 'kakaku_other').map((s) => {
    const val = state.pointRates[s.id] ?? s.defaultPointRate;
    return `
      <div class="point-rate-row">
        <div class="point-rate-name">${esc(s.name)}</div>
        <div class="point-rate-input-wrap">
          <input type="number" class="point-rate-input" data-rate-shop="${s.id}" min="0" max="50" step="0.5" value="${val}" />
          <span>%</span>
        </div>
      </div>
    `;
  }).join('');
  $('pointsModal').classList.remove('hidden');
}

// ==================== STATUS & DATA LOADING ====================
function updateStatusUI({ isUpdating = false, progress = null, error = null }) {
  const dot = $('statusDot');
  const txt = $('statusText');
  const track = $('progressTrack');
  const fill = $('progressFill');
  const btn = $('refreshBtn');
  const btnIcon = btn.querySelector('.refresh-icon');
  const btnText = $('refreshBtnText');

  dot.classList.remove('updating', 'error');

  if (state.mode === 'static') {
    $('sourceModeBadge').textContent = '1日2回自動更新';
    btn.classList.add('hidden');
  } else {
    $('sourceModeBadge').textContent = 'ローカル実行';
    btn.classList.remove('hidden');
  }

  if (state.latest?.date) {
    const tStr = state.latest.updatedAt
      ? new Date(state.latest.updatedAt).toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })
      : '';
    $('lastUpdatedBadge').textContent = `${state.latest.date} ${tStr} 更新`;
  } else {
    $('lastUpdatedBadge').textContent = '未取得';
  }

  if (isUpdating) {
    dot.classList.add('updating');
    track.classList.remove('hidden');
    fill.style.width = `${Math.max(8, progress?.percent || 10)}%`;
    txt.textContent = progress?.message || '11ショップから価格を取得中...';
    btn.disabled = true;
    btnIcon.classList.add('spinning');
    btnText.textContent = '取得中...';
  } else if (error) {
    dot.classList.add('error');
    track.classList.add('hidden');
    txt.textContent = `取得エラー: ${error}`;
    btn.disabled = false;
    btnIcon.classList.remove('spinning');
    btnText.textContent = '再試行';
  } else {
    track.classList.add('hidden');
    const matched = state.latest?.totalOffersMatched || 0;
    const gpuCnt = state.latest?.gpusWithPrices || 0;
    txt.textContent = state.latest
      ? `${gpuCnt}機種 / ${matched}件の新品在庫を集計済`
      : '「価格を更新」で11ショップから当日価格を取得できます';
    btn.disabled = false;
    btnIcon.classList.remove('spinning');
    btnText.textContent = '価格を更新';
  }
}

function startPollingStatus() {
  if (state.pollTimer) clearInterval(state.pollTimer);
  state.pollTimer = setInterval(async () => {
    try {
      const res = await fetch('/api/status', { cache: 'no-store' });
      if (!res.ok) return;
      const st = await res.json();
      updateStatusUI({ isUpdating: st.isUpdating, progress: st.progress, error: st.lastError });
      if (!st.isUpdating) {
        clearInterval(state.pollTimer);
        state.pollTimer = null;
        await loadBootstrap(false);
      }
    } catch {
      clearInterval(state.pollTimer);
      state.pollTimer = null;
    }
  }, 1400);
}

async function loadBootstrap(allowAutoTrigger = true) {
  const isLocalHost = location.hostname === 'localhost' || location.hostname === '127.0.0.1';

  if (isLocalHost) {
    try {
      const res = await fetch(`/api/bootstrap?auto=${allowAutoTrigger ? '1' : '0'}`, { cache: 'no-store' });
      if (!res.ok) throw new Error('API unavailable');
      const data = await res.json();
      state.mode = 'local-server';
      state.today = data.today;
      state.catalog = data.catalog?.gpus || [];
      state.latest = data.latest || null;
      state.history = data.history || { byGpu: {} };

      syncDynamicShopsFromLatest();
      renderVramFilters();
      renderShopFilters();
      renderTable();
      renderCompareDock();
      updateStatusUI({ isUpdating: data.isUpdating, progress: data.progress, error: data.lastError });

      if (data.isUpdating) {
        startPollingStatus();
      }
      return;
    } catch {
      // fall through to static JSON mode
    }
  }

  // Static hosting mode (Cloudflare Pages / GitHub Pages)
  state.mode = 'static';
  const cb = Date.now();
  const [cat, latest, hist] = await Promise.all([
    fetch(`./data/gpus.json?t=${cb}`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : { gpus: [] })),
    fetch(`./data/prices_latest.json?t=${cb}`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    fetch(`./data/history.json?t=${cb}`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : { byGpu: {} })).catch(() => ({ byGpu: {} }))
  ]);
  state.catalog = cat.gpus || [];
  state.latest = latest;
  state.history = hist || { byGpu: {} };
  syncDynamicShopsFromLatest();
  renderVramFilters();
  renderShopFilters();
  renderTable();
  renderCompareDock();
  updateStatusUI({ isUpdating: false });
}

// ==================== EVENT WIRING ====================
function bindEvents() {
  // Mobile advanced filter drawer toggle
  const mobileToggleBtn = $('mobileFilterToggleBtn');
  if (mobileToggleBtn) {
    mobileToggleBtn.addEventListener('click', () => {
      const wrap = $('advancedFiltersWrap');
      const isOpen = wrap.classList.toggle('open');
      mobileToggleBtn.setAttribute('aria-expanded', String(isOpen));
      $('mobileFilterArrow').classList.toggle('rotated', isOpen);
    });
  }

  // Tax vs Effective price mode toggle
  $('modeTaxBtn').addEventListener('click', () => {
    state.priceMode = 'tax';
    $('modeTaxBtn').classList.add('active');
    $('modeEffBtn').classList.remove('active');
    renderTable();
  });

  $('modeEffBtn').addEventListener('click', () => {
    state.priceMode = 'eff';
    $('modeEffBtn').classList.add('active');
    $('modeTaxBtn').classList.remove('active');
    renderTable();
  });

  // Manual refresh button
  $('refreshBtn').addEventListener('click', async () => {
    try {
      updateStatusUI({ isUpdating: true, progress: { percent: 5, message: '最新価格の取得を開始しています...' } });
      await fetch('/api/refresh', { method: 'POST' });
      startPollingStatus();
    } catch (e) {
      updateStatusUI({ isUpdating: false, error: e.message });
    }
  });

  // Benchmark switcher
  $('benchGroup').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-bench]');
    if (!btn) return;
    state.benchKey = btn.dataset.bench;
    $('benchGroup').querySelectorAll('button').forEach((b) => b.classList.toggle('active', b === btn));
    renderTable();
  });

  // Manufacturer & Series multi-select buttons
  document.querySelector('.series-groups').addEventListener('click', (e) => {
    const vBtn = e.target.closest('button[data-vendor]');
    if (vBtn) {
      const v = vBtn.dataset.vendor;
      if (state.selectedVendors.has(v)) {
        state.selectedVendors.delete(v);
        vBtn.classList.remove('active');
      } else {
        state.selectedVendors.add(v);
        vBtn.classList.add('active');
      }
      renderTable();
      return;
    }

    const btn = e.target.closest('button[data-series]');
    if (!btn) return;
    const s = btn.dataset.series;
    if (state.selectedSeries.has(s)) {
      state.selectedSeries.delete(s);
      btn.classList.remove('active');
    } else {
      state.selectedSeries.add(s);
      btn.classList.add('active');
    }
    renderTable();
  });

  // In-stock toggle
  $('inStockOnlyCheck').addEventListener('change', (e) => {
    state.inStockOnly = e.target.checked;
    renderTable();
  });

  // Budget range (min ~ max) inputs & presets
  const syncBudgetUI = (minVal, maxVal, updateInputs = true) => {
    const parsedMin = Math.max(0, parseInt(minVal, 10) || 0);
    const parsedMax = Math.max(0, parseInt(maxVal, 10) || 0);
    state.budgetMin = parsedMin;
    state.budgetMax = parsedMax;

    if (updateInputs) {
      $('budgetMinInput').value = parsedMin > 0 ? String(parsedMin) : '';
      $('budgetMaxInput').value = parsedMax > 0 ? String(parsedMax) : '';
    }

    if (parsedMin > 0 && parsedMax > 0) {
      $('budgetReadout').textContent = `${fmtYen(parsedMin)} 〜 ${fmtYen(parsedMax)}`;
    } else if (parsedMin > 0) {
      $('budgetReadout').textContent = `${fmtYen(parsedMin)} 以上`;
    } else if (parsedMax > 0) {
      $('budgetReadout').textContent = `${fmtYen(parsedMax)} 以下`;
    } else {
      $('budgetReadout').textContent = '指定なし';
    }

    $('budgetPresetGroup').querySelectorAll('button').forEach((b) => {
      const bm = Number(b.dataset.min) || 0;
      const bx = Number(b.dataset.max) || 0;
      b.classList.toggle('active', bm === parsedMin && bx === parsedMax);
    });
    renderTable();
  };

  $('budgetPresetGroup').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-min]');
    if (!btn) return;
    syncBudgetUI(btn.dataset.min, btn.dataset.max, true);
  });

  $('budgetMinInput').addEventListener('input', (e) => {
    syncBudgetUI(e.target.value, $('budgetMaxInput').value, false);
  });

  $('budgetMaxInput').addEventListener('input', (e) => {
    syncBudgetUI($('budgetMinInput').value, e.target.value, false);
  });

  // VRAM multi-select filter (all available capacities)
  $('vramGroup').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-vram]');
    if (!btn) return;
    const raw = btn.dataset.vram;
    if (raw === 'all') {
      state.selectedVrams.clear();
    } else {
      const v = parseFloat(raw);
      if (state.selectedVrams.has(v)) state.selectedVrams.delete(v);
      else state.selectedVrams.add(v);
    }
    renderVramFilters();
    renderTable();
  });

  // Shop ON/OFF pills
  const handleShopPillClick = (e) => {
    const btn = e.target.closest('button[data-shop]');
    if (!btn) return;
    const id = btn.dataset.shop;
    if (state.enabledShops.has(id)) {
      if (state.enabledShops.size === 1) return; // Keep at least 1 shop enabled
      state.enabledShops.delete(id);
    } else {
      state.enabledShops.add(id);
    }
    renderShopFilters();
    renderTable();
  };

  $('shopFilterGroup').addEventListener('click', handleShopPillClick);
  const extraShopFilterGroup = $('extraShopFilterGroup');
  if (extraShopFilterGroup) extraShopFilterGroup.addEventListener('click', handleShopPillClick);

  $('shopsAllOnBtn').addEventListener('click', () => {
    state.enabledShops = new Set(getAllShopIds());
    renderShopFilters();
    renderTable();
  });

  const shopsMajor11Btn = $('shopsMajor11Btn');
  if (shopsMajor11Btn) {
    shopsMajor11Btn.addEventListener('click', () => {
      state.enabledShops = new Set(MAJOR_SHOP_IDS);
      renderShopFilters();
      renderTable();
    });
  }

  $('shopsPcSpecialtyBtn').addEventListener('click', () => {
    const extraPc = state.dynamicShops
      .filter((s) => /アーク|pc-|pc\s*depot|pcボンバー|アキバ|zoa|pgダイレクト/i.test(s.name))
      .map((s) => s.id);
    state.enabledShops = new Set([...SHOPS_META.filter((s) => s.group === 'pc').map((s) => s.id), ...extraPc]);
    renderShopFilters();
    renderTable();
  });

  $('shopsMassRetailBtn').addEventListener('click', () => {
    const extraMass = state.dynamicShops
      .filter((s) => /ノジマ|xprice|ecjoy|ムラウチ|楽天|qoo10|ocn|イートレンド|アサヒデンキ|ディーライズ/i.test(s.name))
      .map((s) => s.id);
    state.enabledShops = new Set([...SHOPS_META.filter((s) => s.group === 'mass').map((s) => s.id), ...extraMass]);
    renderShopFilters();
    renderTable();
  });

  // Search & Reset
  $('searchInput').addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    renderTable();
  });

  $('clearFiltersBtn').addEventListener('click', () => {
    state.selectedVendors.clear();
    state.selectedSeries.clear();
    state.searchQuery = '';
    state.budgetMin = 0;
    state.budgetMax = 0;
    state.selectedVrams.clear();
    state.inStockOnly = false;
    state.enabledShops = new Set(getAllShopIds());
    $('searchInput').value = '';
    $('inStockOnlyCheck').checked = false;
    document.querySelectorAll('.series-groups button[data-vendor]').forEach((b) => b.classList.remove('active'));
    document.querySelectorAll('.series-groups button[data-series]').forEach((b) => b.classList.remove('active'));
    renderVramFilters();
    syncBudgetUI(0, 0, true);
    renderShopFilters();
    renderTable();
  });

  // Table column sorting & horizontal column pinning
  document.querySelector('#gpuTable thead').addEventListener('click', (e) => {
    const colPinBtn = e.target.closest('button[data-col-pin]');
    if (colPinBtn) {
      e.stopPropagation();
      const key = colPinBtn.dataset.colPin;
      if (state.pinnedCols.includes(key)) {
        state.pinnedCols = state.pinnedCols.filter((k) => k !== key);
      } else {
        state.pinnedCols.push(key);
      }
      savePinnedCols();
      renderTable();
      clearPostClickArtifacts(colPinBtn);
      return;
    }

    const th = e.target.closest('th.sortable');
    if (!th) return;
    const key = th.dataset.sort;
    if (state.sortBy === key) {
      state.sortDir = state.sortDir === 'desc' ? 'asc' : 'desc';
    } else {
      state.sortBy = key;
      state.sortDir = key === 'price' || key === 'tdp' || key === 'name' ? 'asc' : 'desc';
    }
    renderTable();
  });

  // Clear all pinned columns button
  const clearAllColPinsBtn = $('clearAllColPinsBtn');
  if (clearAllColPinsBtn) {
    clearAllColPinsBtn.addEventListener('click', (e) => {
      state.pinnedCols = [];
      savePinnedCols();
      renderTable();
      clearPostClickArtifacts(e.currentTarget);
    });
  }

  // Re-sync sticky column left offsets on viewport resize
  window.addEventListener('resize', () => {
    if (state.pinnedCols.length > 0) syncStickyColumnOffsets();
  });

  // Suppress stale hover highlight & stray focus ring when rows shift under a stationary cursor
  const clearPostClickArtifacts = (targetEl) => {
    if (targetEl && typeof targetEl.blur === 'function') targetEl.blur();
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    const tbl = $('gpuTable');
    if (tbl) {
      tbl.classList.add('suppress-hover');
      window.addEventListener(
        'pointermove',
        () => tbl.classList.remove('suppress-hover'),
        { once: true, passive: true }
      );
    }
  };

  // Table row expand, top-pin button & unlimited compare checkbox delegation
  $('gpuTableBody').addEventListener('click', (e) => {
    const pinBtn = e.target.closest('button[data-row-pin]');
    if (pinBtn) {
      const id = pinBtn.dataset.rowPin;
      if (state.pinnedGpuIds.has(id)) state.pinnedGpuIds.delete(id);
      else state.pinnedGpuIds.add(id);
      savePins();
      renderTable();
      clearPostClickArtifacts(pinBtn);
      return;
    }

    const expBtn = e.target.closest('button[data-expand]');
    if (expBtn) {
      const id = expBtn.dataset.expand;
      if (state.expandedGpuIds.has(id)) state.expandedGpuIds.delete(id);
      else state.expandedGpuIds.add(id);
      renderTable();
      if (e.detail > 0) clearPostClickArtifacts(expBtn);
      return;
    }

    const cmpBox = e.target.closest('input[data-compare]');
    if (cmpBox) {
      const id = cmpBox.dataset.compare;
      if (cmpBox.checked) {
        if (!state.compareGpuIds.includes(id)) state.compareGpuIds.push(id);
      } else {
        state.compareGpuIds = state.compareGpuIds.filter((x) => x !== id);
      }
      renderTable();
      renderCompareDock();
      if (e.detail > 0) clearPostClickArtifacts(cmpBox);
    }
  });

  // Clear all top pins button
  $('clearAllPinsBtn').addEventListener('click', (e) => {
    state.pinnedGpuIds.clear();
    savePins();
    renderTable();
    clearPostClickArtifacts(e.currentTarget);
  });

  // Compare Dock actions
  $('compareDockItems').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-uncompare]');
    if (!btn) return;
    state.compareGpuIds = state.compareGpuIds.filter((x) => x !== btn.dataset.uncompare);
    renderTable();
    renderCompareDock();
  });

  $('clearPinsBtn').addEventListener('click', () => {
    state.compareGpuIds = [];
    renderTable();
    renderCompareDock();
  });

  $('openCompareModalBtn').addEventListener('click', openCompareModal);

  // Point rate modal
  $('openPointsBtn').addEventListener('click', openPointsModal);

  $('savePointRatesBtn').addEventListener('click', () => {
    document.querySelectorAll('#pointRateList input[data-rate-shop]').forEach((inp) => {
      const v = parseFloat(inp.value);
      if (Number.isFinite(v) && v >= 0 && v <= 50) {
        state.pointRates[inp.dataset.rateShop] = v;
      }
    });
    savePointRates();
    $('pointsModal').classList.add('hidden');
    renderShopFilters();
    renderTable();
  });

  $('resetPointRatesBtn').addEventListener('click', () => {
    for (const s of SHOPS_META) {
      state.pointRates[s.id] = s.defaultPointRate;
    }
    savePointRates();
    openPointsModal();
    renderShopFilters();
    renderTable();
  });

  // Close modals
  document.addEventListener('click', (e) => {
    const closeId = e.target.closest('[data-close-modal]')?.dataset.closeModal;
    if (closeId) $(closeId).classList.add('hidden');
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      $('compareModal').classList.add('hidden');
      $('pointsModal').classList.add('hidden');
    }
  });
}

// Init
bindEvents();
loadBootstrap(true);
