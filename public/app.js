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
const POINT_RATES_KEY = 'gpu_tracker_point_rates_v1';
const PINNED_GPUS_KEY = 'gpu_tracker_pinned_gpus_v1';

const BENCH_LABELS = {
  ts: '3DMark Time Spy',
  sn: '3DMark Steel Nomad',
  pr: '3DMark Port Royal'
};

// Application state
const state = {
  mode: 'local-server', // or 'static'
  today: '',
  catalog: [],
  latest: null,
  history: { byGpu: {} },
  priceMode: 'tax', // 'tax' | 'eff'
  benchKey: 'ts', // 'ts' | 'sn' | 'pr'
  selectedSeries: new Set(),
  showLegacy: false,
  showPro: false,
  inStockOnly: false,
  budgetMax: 0,
  vramMin: 0,
  enabledShops: new Set(SHOPS_META.map((s) => s.id)),
  pointRates: loadSavedPointRates(),
  searchQuery: '',
  sortBy: 'bench',
  sortDir: 'desc',
  expandedGpuIds: new Set(),
  pinnedGpuIds: new Set(loadSavedPins()),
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
    .filter((o) => state.enabledShops.has(o.shopId))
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
      ? `${SHOP_MAP[bestOffer.shopId]?.name || bestOffer.shopId} 最安ページへ`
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

  const matchesFilter = (row) => {
    const g = row.gpu;
    // Tier visibility
    if (g.tier === 'legacy' && !state.showLegacy) return false;
    if (g.tier === 'pro' && !state.showPro) return false;

    // Series filter
    if (state.selectedSeries.size > 0 && !state.selectedSeries.has(g.series)) return false;

    // In-stock only
    if (state.inStockOnly && row.activePrice === null) return false;

    // Budget filter
    if (state.budgetMax > 0) {
      if (row.activePrice === null || row.activePrice > state.budgetMax) return false;
    }

    // VRAM filter
    if (state.vramMin > 0) {
      if (!g.vramGb || g.vramGb < state.vramMin) return false;
    }

    // Keyword OR search
    if (tokens.length > 0) {
      const hay = `${g.name} ${g.series} ${g.vendor} ${row.bestOffer ? SHOP_MAP[row.bestOffer.shopId]?.name : ''}`.toLowerCase();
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

// ==================== SVG HISTORY CHART ====================
function buildHistorySvg(histList, mode = 'tax') {
  const field = mode === 'eff' ? 'minEffPrice' : 'minTaxPrice';
  const pts = (histList || [])
    .map((h) => ({ date: h.date, val: h[field] }))
    .filter((p) => Number.isFinite(p.val));

  if (pts.length === 0) {
    return `<div class="empty-cell" style="padding:26px 8px;">価格履歴データはまだありません（更新すると日別に記録されます）</div>`;
  }

  const w = 440;
  const h = 165;
  const padL = 62;
  const padR = 16;
  const padT = 18;
  const padB = 26;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const vals = pts.map((p) => p.val);
  let minV = Math.min(...vals);
  let maxV = Math.max(...vals);
  if (minV === maxV) {
    minV = Math.max(0, Math.round(minV * 0.92));
    maxV = Math.round(maxV * 1.08);
  } else {
    const pad = Math.round((maxV - minV) * 0.12);
    minV = Math.max(0, minV - pad);
    maxV = maxV + pad;
  }

  const xOf = (i) => (pts.length === 1 ? padL + plotW / 2 : padL + (i / (pts.length - 1)) * plotW);
  const yOf = (v) => padT + plotH - ((v - minV) / (maxV - minV || 1)) * plotH;

  const coords = pts.map((p, i) => ({ x: xOf(i), y: yOf(p.val), ...p }));
  const linePath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'}${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const areaPath =
    coords.length > 1
      ? `${linePath} L${coords[coords.length - 1].x.toFixed(1)},${padT + plotH} L${coords[0].x.toFixed(1)},${padT + plotH} Z`
      : '';

  const midV = Math.round((minV + maxV) / 2);
  const yTicks = [maxV, midV, minV];

  return `
    <svg class="svg-chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="日別最安値推移グラフ">
      <defs>
        <linearGradient id="priceAreaGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.35"/>
          <stop offset="100%" stop-color="#38bdf8" stop-opacity="0.02"/>
        </linearGradient>
      </defs>
      ${yTicks
        .map((tv) => {
          const y = yOf(tv).toFixed(1);
          return `
            <line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="#1e2c45" stroke-dasharray="3 3"/>
            <text x="${padL - 8}" y="${Number(y) + 4}" text-anchor="end" fill="#64748b" font-size="10">${fmtYen(tv)}</text>
          `;
        })
        .join('')}
      ${areaPath ? `<path d="${areaPath}" fill="url(#priceAreaGrad)"/>` : ''}
      ${coords.length > 1 ? `<path d="${linePath}" fill="none" stroke="#38bdf8" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>` : ''}
      ${coords
        .map((c, idx) => {
          const isLast = idx === coords.length - 1;
          return `
            <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="${isLast ? 4.5 : 3}" fill="${isLast ? '#4ade80' : '#38bdf8'}" stroke="#0b111d" stroke-width="1.5">
              <title>${c.date}: ${fmtYen(c.val)}</title>
            </circle>
          `;
        })
        .join('')}
      <text x="${padL}" y="${h - 6}" fill="#64748b" font-size="10">${esc(pts[0].date)}</text>
      ${pts.length > 1 ? `<text x="${w - padR}" y="${h - 6}" text-anchor="end" fill="#94a3b8" font-size="10">${esc(pts[pts.length - 1].date)}</text>` : ''}
    </svg>
  `;
}

// ==================== RENDERING ====================
function renderShopFilters() {
  const wrap = $('shopFilterGroup');
  wrap.innerHTML = SHOPS_META.map((s) => {
    const active = state.enabledShops.has(s.id);
    const rate = state.pointRates[s.id] ?? s.defaultPointRate;
    return `
      <button type="button" class="pill shop-pill ${active ? 'active' : ''}" data-shop="${s.id}" style="--shop-color:${s.color}">
        <span class="shop-dot"></span>
        <span>${esc(s.shortName)}</span>
        ${rate > 0 ? `<small>${rate}%</small>` : ''}
      </button>
    `;
  }).join('');
}

function renderDetailRowHtml(row) {
  const g = row.gpu;
  const matchedShopIds = new Set(row.offers.map((o) => o.shopId));
  const missingShops = SHOPS_META.filter((s) => state.enabledShops.has(s.id) && !matchedShopIds.has(s.id));

  const offerRows =
    row.offers.length > 0
      ? row.offers
          .map((o, idx) => {
            const shop = SHOP_MAP[o.shopId];
            return `
              <tr class="${idx === 0 ? 'best-offer-row' : ''}">
                <td>
                  <span class="shop-chip" style="--shop-color:${shop?.color || '#38bdf8'}">${esc(shop?.name || o.shopId)}</span>
                  ${idx === 0 ? '<span class="badge badge-atl" style="margin-left:4px;">最安</span>' : ''}
                  ${o.isSale ? '<span class="badge badge-sale" style="margin-left:4px;">SALE</span>' : ''}
                </td>
                <td><div class="offer-title" title="${esc(o.title)}">${esc(o.title)}</div></td>
                <td class="num-cell">${fmtYen(o.priceYen)}</td>
                <td style="color:#94a3b8;font-size:11.5px;">${esc(o.pointLabel)}</td>
                <td class="num-cell" style="color:#7dd3fc;">${fmtYen(o.effPriceYen)}</td>
                <td style="font-size:11px;color:#64748b;">${o.source === 'direct' ? '直接取得' : '価格.com経由'}</td>
                <td>
                  <a href="${esc(o.url)}" target="_blank" rel="noopener noreferrer" class="offer-btn">商品ページ ↗</a>
                </td>
              </tr>
            `;
          })
          .join('')
      : `<tr><td colspan="7" style="padding:14px;color:#94a3b8;">選択中のショップで新品在庫の自動マッチがありませんでした。下の各ショップ検索リンクから直接確認できます。</td></tr>`;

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
              <span>${esc(g.name)} — ショップ別 新品価格一覧（${state.priceMode === 'eff' ? '実質価格順' : '税込価格順'}）</span>
              ${
                row.kakakuLowest
                  ? `<a href="${esc(row.kakakuLowest.itemUrl)}" target="_blank" rel="noopener noreferrer" class="mini-link">価格.com最安: ${fmtYen(row.kakakuLowest.lowestPrice)} (${esc(row.kakakuLowest.lowestShop)}) ↗</a>`
                  : ''
              }
            </div>
            <div style="overflow-x:auto;">
              <table class="shop-offers-table">
                <thead>
                  <tr>
                    <th>ショップ</th>
                    <th>最安マッチ商品名</th>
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
                    <div class="fallback-label">その他ショップで新品・在庫ありを直接検索（1クリック）：</div>
                    <div class="fallback-links">
                      ${missingShops
                        .map(
                          (s) => `
                          <a href="${esc(s.searchUrl(g.searchQuery))}" target="_blank" rel="noopener noreferrer" class="fallback-link" style="--shop-color:${s.color}">
                            <span class="shop-dot"></span>
                            <span>${esc(s.name)} ↗</span>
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
              <span>日別最安値推移（${state.priceMode === 'eff' ? '実質' : '税込'}）</span>
              <span style="font-size:11px;color:#64748b;">記録日数: ${row.histList.length}日</span>
            </div>
            <div class="chart-stats">
              <div class="chart-stat">
                <div class="chart-stat-label">本日最安</div>
                <div class="chart-stat-val" style="color:#f8fafc;">${fmtYen(row.activePrice)}</div>
              </div>
              <div class="chart-stat">
                <div class="chart-stat-label">過去最安</div>
                <div class="chart-stat-val" style="color:#4ade80;">${fmtYen(minHist)}</div>
              </div>
              <div class="chart-stat">
                <div class="chart-stat-label">過去最高</div>
                <div class="chart-stat-val" style="color:#f87171;">${fmtYen(maxHist)}</div>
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

  // Compute max benchmark score for bar scaling across current filtered set (or full catalog)
  const maxBench = Math.max(
    1,
    ...state.catalog.map((g) => g.bench?.[state.benchKey] || 0)
  );

  // Compute top cospa thresholds for highlighting
  const cospaVals = rows.map((r) => r.cospa).filter((v) => Number.isFinite(v)).sort((a, b) => b - a);
  const cospaHighThreshold = cospaVals[Math.min(5, Math.max(0, cospaVals.length - 1))] || Infinity;
  const cospaMidThreshold = cospaVals[Math.min(15, Math.max(0, cospaVals.length - 1))] || Infinity;

  // Update KPI Cards (compute KPI metrics from filter-matched rows; fallback to all visible if only pinned shown)
  const kpiBaseRows = rows.some((r) => r.matchedFilter) ? rows.filter((r) => r.matchedFilter) : rows;
  const pricedRows = kpiBaseRows.filter((r) => r.activePrice !== null);
  $('kpiShown').textContent = kpiBaseRows.length;
  $('kpiPriced').textContent = pricedRows.length;
  $('kpiSaleCount').textContent = pricedRows.filter((r) => r.hasSale).length;
  $('kpiAtlCount').textContent = pricedRows.filter((r) => r.isAllTimeLow).length;
  $('kpiActiveShops').textContent = state.enabledShops.size;
  $('kpiPriceModeDesc').textContent = state.priceMode === 'eff' ? '表示中：ポイント実質価格ベース' : '表示中：税込価格ベース';

  const bestCospaRow = [...pricedRows].filter((r) => r.cospa).sort((a, b) => b.cospa - a.cospa)[0];
  if (bestCospaRow) {
    const vramBadge = bestCospaRow.gpu.vramGb
      ? `<span class="kpi-vram-badge">VRAM ${bestCospaRow.gpu.vramGb}GB</span>`
      : '';
    $('kpiBestValueName').innerHTML = `<a href="${esc(bestCospaRow.primaryUrl)}" target="_blank" rel="noopener noreferrer" class="kpi-best-link" title="${esc(bestCospaRow.gpu.name)}">${esc(bestCospaRow.gpu.name)} ↗</a>${vramBadge}`;
    $('kpiBestValueMeta').textContent = `${fmtYen(bestCospaRow.activePrice)} (${SHOP_MAP[bestCospaRow.bestOffer.shopId]?.shortName}) / コスパ ${fmtNum(bestCospaRow.cospa, 1)}`;
  } else {
    $('kpiBestValueName').textContent = '—';
    $('kpiBestValueMeta').textContent = '価格データ取得待ち';
  }

  // Update mobile active-filter badge count
  const activeFilterCount =
    state.selectedSeries.size +
    (state.budgetMax > 0 ? 1 : 0) +
    (state.vramMin > 0 ? 1 : 0) +
    (state.inStockOnly ? 1 : 0) +
    (state.showLegacy ? 1 : 0) +
    (state.showPro ? 1 : 0) +
    (state.enabledShops.size < SHOPS_META.length ? 1 : 0);
  const mfBadge = $('mobileActiveFilterBadge');
  if (mfBadge) {
    if (activeFilterCount > 0) {
      mfBadge.textContent = `${activeFilterCount}件適用中`;
      mfBadge.classList.remove('hidden');
    } else {
      mfBadge.classList.add('hidden');
    }
  }

  const pinnedCount = rows.filter((r) => r.isPinned).length;
  const pinnedStatusWrap = $('pinnedStatusWrap');
  if (pinnedCount > 0) {
    pinnedStatusWrap.classList.remove('hidden');
    $('pinnedCountText').textContent = `📌 ピン固定: ${pinnedCount}機種`;
  } else {
    pinnedStatusWrap.classList.add('hidden');
  }

  $('tableCountText').textContent = `${rows.length} 機種表示中（新品価格あり ${rows.filter((r) => r.activePrice !== null).length} 機種）`;
  $('thBench').innerHTML = `${BENCH_LABELS[state.benchKey]} <span class="sort-ind">${state.sortBy === 'bench' ? (state.sortDir === 'desc' ? '▼' : '▲') : ''}</span>`;
  $('thPrice').innerHTML = `${state.priceMode === 'eff' ? '今日の実質最安' : '今日の税込最安'} <span class="sort-ind">${state.sortBy === 'price' ? (state.sortDir === 'desc' ? '▼' : '▲') : ''}</span>`;

  // Update sort header classes
  document.querySelectorAll('#gpuTable thead th.sortable').forEach((th) => {
    const key = th.dataset.sort;
    th.classList.remove('sorted-asc', 'sorted-desc');
    const ind = th.querySelector('.sort-ind');
    if (key === state.sortBy) {
      th.classList.add(state.sortDir === 'asc' ? 'sorted-asc' : 'sorted-desc');
      if (ind) ind.textContent = state.sortDir === 'asc' ? '▲' : '▼';
    } else if (ind) {
      ind.textContent = '';
    }
  });

  const tbody = $('gpuTableBody');
  if (rows.length === 0) {
    tbody.innerHTML = `<tr><td colspan="11" class="empty-cell">条件に一致するGPUがありません。絞り込み条件を緩めるか「条件リセット」を押してください。</td></tr>`;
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
    const barPct = r.benchScore ? Math.max(4, Math.min(100, (r.benchScore / maxBench) * 100)) : 0;

    // Diff badge
    let diffHtml = '';
    if (r.prevDayDiff !== null && r.prevDayDiff !== 0) {
      const cls = r.prevDayDiff < 0 ? 'down' : 'up';
      const arrow = r.prevDayDiff < 0 ? '▼' : '▲';
      diffHtml = `<span class="price-diff ${cls}">${arrow}${fmtYen(Math.abs(r.prevDayDiff))}</span>`;
    }

    // Price cell
    let priceHtml;
    if (r.bestOffer) {
      const shop = SHOP_MAP[r.bestOffer.shopId];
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
          <span class="shop-chip" style="--shop-color:${shop?.color || '#38bdf8'}">${esc(shop?.shortName || r.bestOffer.shopId)}</span>
          ${r.bestOffer.isSale ? '<span class="badge badge-sale">SALE</span>' : ''}
          ${r.isAllTimeLow ? '<span class="badge badge-atl">過去最安</span>' : ''}
        </div>
        ${altText ? `<div class="price-alt-note">${esc(altText)}</div>` : ''}
      `;
    } else if (r.kakakuLowest) {
      priceHtml = `
        <div class="price-main-row">
          <span class="price-amount no-stock">11店外最安 ${fmtYen(r.kakakuLowest.lowestPrice)}</span>
        </div>
        <div class="price-alt-note">${esc(r.kakakuLowest.lowestShop)}（参考）</div>
      `;
    } else {
      priceHtml = `
        <div class="price-main-row"><span class="price-amount no-stock">新品在庫なし</span></div>
        ${g.refPriceYen ? `<div class="price-alt-note">参考: ${fmtYen(g.refPriceYen)}</div>` : ''}
      `;
    }

    // Cospa cell
    let cospaHtml = '<span style="color:#64748b;">—</span>';
    if (r.cospa !== null) {
      const cls = r.cospa >= cospaHighThreshold ? 'tier-high' : r.cospa >= cospaMidThreshold ? 'tier-mid' : '';
      cospaHtml = `<span class="cospa-pill ${cls}">${fmtNum(r.cospa, 1)}</span>`;
    }

    const rowClasses = [
      'gpu-row',
      isPinned ? 'is-pinned' : '',
      isLastPinned ? 'is-pinned-last' : '',
      isCompared ? 'is-compared' : ''
    ]
      .filter(Boolean)
      .join(' ');

    htmlParts.push(`
      <tr class="${rowClasses}" data-gpu-id="${esc(g.id)}">
        <td class="col-pin">
          <button type="button" class="row-pin-btn ${isPinned ? 'active' : ''}" data-row-pin="${esc(g.id)}" title="${isPinned ? 'ピン固定を解除' : '最上位にピン固定（絞り込み中も常時表示）'}" aria-label="${esc(g.name)}をピン留め">📌</button>
        </td>
        <td class="col-compare">
          <input type="checkbox" class="pin-checkbox" data-compare="${esc(g.id)}" ${isCompared ? 'checked' : ''} aria-label="${esc(g.name)}を比較に追加" />
        </td>
        <td class="sticky-col">
          <div class="gpu-name-cell">
            <span class="vendor-bar ${g.vendor}"></span>
            <div class="gpu-link-wrap">
              <div style="display:flex;align-items:center;gap:4px;">
                <a href="${esc(r.primaryUrl)}" target="_blank" rel="noopener noreferrer" class="gpu-name-link" title="${esc(r.bestOffer ? `${r.bestOffer.title} (${r.primaryUrlLabel})` : r.primaryUrlLabel)}">
                  <span>${esc(g.name)}</span>
                  <span class="ext-arrow">↗</span>
                </a>
                ${isPinned ? `<span class="badge badge-pin">${r.matchedFilter ? '固定' : '固定・絞り込み外'}</span>` : ''}
              </div>
              <span class="gpu-link-sub">${esc(r.primaryUrlLabel)}</span>
            </div>
          </div>
        </td>
        <td class="bench-cell">
          ${
            r.benchScore
              ? `
              <div class="bench-bar-track">
                <div class="bench-bar-fill ${g.vendor}" style="width:${barPct.toFixed(1)}%"></div>
                <span class="bench-score-label">${fmtNum(r.benchScore)}</span>
              </div>
              `
              : '<span style="color:#64748b;">—</span>'
          }
        </td>
        <td class="price-cell">${priceHtml}</td>
        <td>${cospaHtml}</td>
        <td class="num-cell">${g.vramGb ? `${g.vramGb}GB` : '—'}</td>
        <td class="num-cell">${g.bandwidthGbs ? `${g.bandwidthGbs} GB/s` : '—'}</td>
        <td class="num-cell">${g.tdpW ? `${g.tdpW}W` : '—'}</td>
        <td class="num-cell">${r.eff ? fmtNum(r.eff, 1) : '—'}</td>
        <td>
          <button type="button" class="expand-btn ${isExpanded ? 'open' : ''}" data-expand="${esc(g.id)}">
            ${r.allShopOffersCount > 0 ? `${r.allShopOffersCount}店比較` : '検索'} ${isExpanded ? '▴' : '▾'}
          </button>
        </td>
      </tr>
    `);

    if (isExpanded) {
      htmlParts.push(renderDetailRowHtml(r));
    }
  }

  tbody.innerHTML = htmlParts.join('');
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
          <button type="button" data-uncompare="${esc(id)}" aria-label="${esc(g.name)}を比較から解除">✕</button>
        </span>
      `;
    })
    .join('');

  const btn = $('openCompareModalBtn');
  btn.disabled = state.compareGpuIds.length < 2;
  btn.textContent = `並べて比較する (${state.compareGpuIds.length}機種)`;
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
              <div class="bench-bar-track" style="height:22px;">
                <div class="bench-bar-fill ${r.gpu.vendor}" style="width:${pct}%"></div>
                <span class="bench-score-label">${val ? `${fmtNum(val)} (${pct}%)` : '—'}</span>
              </div>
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
                  <a href="${esc(r.primaryUrl)}" target="_blank" rel="noopener noreferrer" class="gpu-name-link" style="font-size:14px;">
                    ${esc(r.gpu.name)} ↗
                  </a>
                </th>
              `
              )
              .join('')}
          </tr>
        </thead>
        <tbody>
          <tr>
            <th>${state.priceMode === 'eff' ? '今日の実質最安' : '今日の税込最安'}</th>
            ${rows
              .map(
                (r) => `
                <td class="${r.activePrice === bestPrice ? 'compare-best' : ''}">
                  <div style="font-size:16px;font-weight:800;">${fmtYen(r.activePrice)}</div>
                  <div style="font-size:11px;color:#94a3b8;">${r.bestOffer ? esc(SHOP_MAP[r.bestOffer.shopId]?.name) : '在庫なし'}</div>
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
            <th>TDP (消費電力)</th>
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
  $('pointRateList').innerHTML = SHOPS_META.map((s) => {
    const val = state.pointRates[s.id] ?? s.defaultPointRate;
    return `
      <div class="point-rate-row">
        <div class="point-rate-name">
          <span class="shop-dot" style="background:${s.color}"></span>
          <span>${esc(s.name)}</span>
        </div>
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
    $('sourceModeBadge').textContent = 'オンライン公開（毎日自動更新）';
    btn.classList.add('hidden');
  } else {
    $('sourceModeBadge').textContent = 'ローカル自動更新';
    btn.classList.remove('hidden');
  }

  if (state.latest?.date) {
    const tStr = state.latest.updatedAt
      ? new Date(state.latest.updatedAt).toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })
      : '';
    $('lastUpdatedBadge').textContent = `価格更新: ${state.latest.date} ${tStr}`;
  } else {
    $('lastUpdatedBadge').textContent = '価格データ未取得';
  }

  if (isUpdating) {
    dot.classList.add('updating');
    track.classList.remove('hidden');
    fill.style.width = `${Math.max(8, progress?.percent || 10)}%`;
    txt.textContent = progress?.message || '11ショップから本日の最新価格を取得中...';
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
      ? `最新価格反映済（${gpuCnt}機種・延べ${matched}件の新品在庫を取得）`
      : '「最新価格に更新」を押すと11ショップから本日の価格を取得します';
    btn.disabled = false;
    btnIcon.classList.remove('spinning');
    btnText.textContent = '最新価格に更新';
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
      $('mobileFilterArrow').textContent = isOpen ? '▴' : '▾';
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

  // Series multi-select pills
  document.querySelector('.series-groups').addEventListener('click', (e) => {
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

  // Legacy / Pro / In-stock toggles
  $('inStockOnlyCheck').addEventListener('change', (e) => {
    state.inStockOnly = e.target.checked;
    renderTable();
  });

  $('showLegacyCheck').addEventListener('change', (e) => {
    state.showLegacy = e.target.checked;
    document.querySelectorAll('.legacy-pill').forEach((el) => el.classList.toggle('hidden', !state.showLegacy));
    if (!state.showLegacy) {
      ['rtx20', 'gtx16', 'gtx10', 'rx5000', 'rxvega', 'rx500', 'rx400'].forEach((s) => state.selectedSeries.delete(s));
      document.querySelectorAll('.legacy-pill').forEach((el) => el.classList.remove('active'));
    }
    renderTable();
  });

  $('showProCheck').addEventListener('change', (e) => {
    state.showPro = e.target.checked;
    document.querySelectorAll('.pro-pill').forEach((el) => el.classList.toggle('hidden', !state.showPro));
    if (!state.showPro) {
      state.selectedSeries.delete('pro');
      document.querySelectorAll('.pro-pill').forEach((el) => el.classList.remove('active'));
    }
    renderTable();
  });

  // Budget presets & slider
  const syncBudgetUI = (val) => {
    state.budgetMax = Number(val) || 0;
    $('budgetSlider').value = state.budgetMax;
    $('budgetReadout').textContent = state.budgetMax > 0 ? `〜 ${fmtYen(state.budgetMax)}` : '上限なし';
    $('budgetPresetGroup').querySelectorAll('button').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.budget) === state.budgetMax);
    });
    renderTable();
  };

  $('budgetPresetGroup').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-budget]');
    if (!btn) return;
    syncBudgetUI(btn.dataset.budget);
  });

  $('budgetSlider').addEventListener('input', (e) => {
    syncBudgetUI(e.target.value);
  });

  // VRAM filter
  $('vramGroup').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-vram]');
    if (!btn) return;
    state.vramMin = Number(btn.dataset.vram) || 0;
    $('vramGroup').querySelectorAll('button').forEach((b) => b.classList.toggle('active', b === btn));
    renderTable();
  });

  // Shop ON/OFF pills
  $('shopFilterGroup').addEventListener('click', (e) => {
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
  });

  $('shopsAllOnBtn').addEventListener('click', () => {
    state.enabledShops = new Set(SHOPS_META.map((s) => s.id));
    renderShopFilters();
    renderTable();
  });

  $('shopsPcSpecialtyBtn').addEventListener('click', () => {
    state.enabledShops = new Set(SHOPS_META.filter((s) => s.group === 'pc').map((s) => s.id));
    renderShopFilters();
    renderTable();
  });

  $('shopsMassRetailBtn').addEventListener('click', () => {
    state.enabledShops = new Set(SHOPS_META.filter((s) => s.group === 'mass').map((s) => s.id));
    renderShopFilters();
    renderTable();
  });

  // Search & Reset
  $('searchInput').addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    renderTable();
  });

  $('clearFiltersBtn').addEventListener('click', () => {
    state.selectedSeries.clear();
    state.searchQuery = '';
    state.budgetMax = 0;
    state.vramMin = 0;
    state.inStockOnly = false;
    state.enabledShops = new Set(SHOPS_META.map((s) => s.id));
    $('searchInput').value = '';
    $('inStockOnlyCheck').checked = false;
    document.querySelectorAll('.series-groups button[data-series]').forEach((b) => b.classList.remove('active'));
    $('vramGroup').querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.vram === '0'));
    syncBudgetUI(0);
    renderShopFilters();
    renderTable();
  });

  // Table column sorting
  document.querySelector('#gpuTable thead').addEventListener('click', (e) => {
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

  // Table row expand, top-pin button & unlimited compare checkbox delegation
  $('gpuTableBody').addEventListener('click', (e) => {
    const pinBtn = e.target.closest('button[data-row-pin]');
    if (pinBtn) {
      const id = pinBtn.dataset.rowPin;
      if (state.pinnedGpuIds.has(id)) state.pinnedGpuIds.delete(id);
      else state.pinnedGpuIds.add(id);
      savePins();
      renderTable();
      return;
    }

    const expBtn = e.target.closest('button[data-expand]');
    if (expBtn) {
      const id = expBtn.dataset.expand;
      if (state.expandedGpuIds.has(id)) state.expandedGpuIds.delete(id);
      else state.expandedGpuIds.add(id);
      renderTable();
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
    }
  });

  // Clear all top pins button
  $('clearAllPinsBtn').addEventListener('click', () => {
    state.pinnedGpuIds.clear();
    savePins();
    renderTable();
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
