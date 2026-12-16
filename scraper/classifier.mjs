// Strict GPU product title classifier & non-GPU / used / BTO filter

const REJECT_PATTERNS = [
  /中古|【中古】|\bUSED\b|アウトレット|ジャンク|再生品|リファビッシュ|整備済み品|Amazon\s*Renewed|リユース|新古品|展示品|訳あり|訳アリ|バルク品|未開封中古/i,
  /ゲーミング\s*PC|デスクトップ\s*PC|クリエイター\s*PC|ノート\s*PC|ゲーミングノート|BTO|タワー\s*PC|ミニ\s*PC|パソコン本体/i,
  /\b(GALLERIA|G-GEAR|LEVEL∞|ZEFT|FRGA|FRGB|FRONTIER|OMEN|Legion|ROG\s+Strix\s+G1\d|ROG\s+Zephyrus|AORUS\s+MASTER\s+1\d|TUF\s+Gaming\s+A1\d|MSI\s+Cyborg|Katana|Stealth|Raider|Vector|Pulse|Sword|Crosshair|Thin\s+15|Bravo|Cyborg|LOQ|IdeaPad|ThinkPad|Pavilion|Victus|Predator\s+Helios|Nitro\s+5|Alienware\s+m1|Inspiron|XPS\s+1)\b/i,
  /Windows\s*1[01]|Core\s*(i[3579]|Ultra)|Ryzen\s*[3579]\s*\d{4}|メモリ\s*:?\s*(16|32|64|128)GB.*SSD|SSD\s*\d+\s*(GB|TB)/i,
  /水冷ブロック|ウォーターブロック|water\s*block|ライザーケーブル|riser\s*cable|延長ケーブル|電源ケーブル|12VHPWR|12V-2x6|変換ケーブル|サポートステイ|GPUホルダー|GPUスタンド|ブラケット|バックプレート|交換用ファン|冷却ファン単体|サーマルパッド|ヒートシンク|外付けGPUボックス|eGPU\s*ドック|ケース単体|PCケース|電源ユニット|\d{3,4}W\s*電源|マザーボード/i,
  /品切れ|在庫切れ|完売|売り切れ|販売終了|予定数の販売を終了|生産終了|お取り寄せ|予約受付/i
];

export function isNewInStockDiscreteGpu(title, extraText = '') {
  const combined = `${title || ''} ${extraText || ''}`;
  if (!title || title.trim().length < 6) return false;
  for (const re of REJECT_PATTERNS) {
    if (re.test(combined)) return false;
  }
  return true;
}

// Minimum & maximum plausible JPY price sanity bounds by rough performance tier
function isPlausiblePrice(gpu, priceYen) {
  if (!Number.isFinite(priceYen) || priceYen < 7000 || priceYen > 4000000) return false;
  if (gpu.tier === 'pro') return priceYen >= 10000 && priceYen <= 3000000;
  const ts = gpu.bench?.ts || 0;
  // Prevent cheap accessories or overpriced full BTO PCs from polluting GPU prices
  if (ts >= 40000) return priceYen >= 250000 && priceYen <= 1800000; // RTX 5090
  if (ts >= 30000) return priceYen >= 150000 && priceYen <= 800000;  // RTX 5080 / 4090
  if (ts >= 24000) return priceYen >= 90000 && priceYen <= 500000;   // RTX 5070 Ti / 4080 / 7900 XTX / 9070 XT
  if (ts >= 18000) return priceYen >= 60000 && priceYen <= 380000;   // RTX 5070 / 4070 / RX 9070 / 7800 XT
  if (ts >= 13000) return priceYen >= 32000 && priceYen <= 260000;   // RTX 5060 Ti / 5060 / 4060 Ti / RX 9060 XT / Arc B580
  if (ts >= 8000) return priceYen >= 18000 && priceYen <= 160000;    // RTX 5050 / 4060 / 3060 / RX 7600 / 6600 / Arc B570
  return priceYen >= 8000 && priceYen <= 120000;
}

function extractVramFromTitle(text) {
  // Prefer explicit VRAM tokens near GPU or GDDR, avoid system RAM like "32GBメモリ"
  const cleaned = text.replace(/(\d+)\s*GB\s*メモリ|RAM\s*:?\s*(\d+)\s*GB/gi, '');
  const m =
    cleaned.match(/GDDR\dX?\s*(\d{1,2})\s*GB/i) ||
    cleaned.match(/(\d{1,2})\s*GB\s*GDDR/i) ||
    cleaned.match(/PCIExp\s*(\d{1,2})\s*GB/i) ||
    cleaned.match(/[\s\/\[\(（](\d{1,2})\s*G(?:B)?(?=[\s\/\]\)）\-]|$)/i);
  if (m) return parseInt(m[1], 10);
  // Also handle model codes like "16G", "8G", "O16G", "O8G", "16GD", "8GD"
  const code = cleaned.match(/(?:^|[\-\s\/])(?:O|OC)?(6|8|10|12|16|20|24|32)G(?:B|D|X)?(?:[\-\s\/]|$)/i);
  return code ? parseInt(code[1], 10) : null;
}

// Build ordered matchers (most specific model tokens first!)
export function createGpuMatcher(gpus) {
  const entries = gpus
    .filter((g) => g.tier === 'main' || g.tier === 'legacy' || g.tier === 'pro')
    .map((g) => {
      // Base chip name without vendor prefix and without trailing VRAM like "16GB"
      const isShortTSeries = /^NVIDIA\s+T(?:1000|600|400)\b/i.test(g.name);
      const base = g.name
        .replace(isShortTSeries ? /^$/ : /^(GeForce|Radeon|Intel|NVIDIA)\s+/i, '')
        .replace(/\s+\d+GB$/i, '')
        .replace(/\s+GDDR6X$/i, '')
        .trim();

      const hasVramVariant = /\s+(\d+)GB$/i.test(g.name);
      const explicitVram = hasVramVariant ? parseInt(g.name.match(/\s+(\d+)GB$/i)[1], 10) : null;
      const isGddr6x = /GDDR6X/i.test(g.name);

      // Build flexible regex allowing optional spaces between tokens
      let escaped = base
        .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        .replace(/\s+/g, '\\s*');
      if (isShortTSeries) {
        // Match "NVIDIA T1000", "ELSA NVIDIA T1000", "Quadro T1000" safely
        const code = base.replace(/^NVIDIA\s+/i, '');
        escaped = `(?:NVIDIA|Quadro|ELSA|PNY)[\\s\\S]{0,12}${code}`;
      }

      // Negative lookahead so "RTX 5070" does NOT match "RTX 5070 Ti" or "RTX 5070 SUPER",
      // "RTX 5090" does NOT match "RTX 5090 D", "RX 9070" does NOT match "RX 9070 XT" / "GRE"
      let suffixGuard = '(?![a-z0-9])';
      if (!/(Ti|SUPER|XT|XTX|GRE|Ada|Blackwell|Max-Q|SFF|D)$/i.test(base)) {
        suffixGuard = '(?!\\s*(?:Ti|SUPER|XTX|XT|GRE|Ada|Blackwell|SFF|D\\b|M\\b))(?![0-9])';
      } else if (/Ti$/i.test(base)) {
        suffixGuard = '(?!\\s*SUPER)(?![a-z0-9])';
      } else if (/XT$/i.test(base) && !/XTX$/i.test(base)) {
        suffixGuard = '(?!X)(?![a-z0-9])';
      } else if (/Blackwell$/i.test(base)) {
        suffixGuard = '(?!\\s*(?:Max-Q|SFF))(?![a-z0-9])';
      }

      const regex = new RegExp(`(?<![a-z0-9])${escaped}${suffixGuard}`, 'i');
      return {
        gpu: g,
        base,
        regex,
        explicitVram,
        isGddr6x,
        specificity: base.length + (explicitVram ? 5 : 0) + (isGddr6x ? 4 : 0)
      };
    })
    .sort((a, b) => b.specificity - a.specificity);

  return function matchGpu(title, priceYen, hintGpuId = null) {
    if (!title) return null;

    // If we already know the GPU chip (e.g. from Kakaku pdf_Spec page), still check VRAM variants!
    if (hintGpuId) {
      const hintEntry = entries.find((e) => e.gpu.id === hintGpuId);
      if (hintEntry) {
        if (!isPlausiblePrice(hintEntry.gpu, priceYen)) return null;
        if (hintEntry.explicitVram) {
          const detectedVram = extractVramFromTitle(title);
          if (detectedVram && detectedVram !== hintEntry.explicitVram) {
            // Find sibling variant with matching VRAM
            const sibling = entries.find((e) => e.base === hintEntry.base && e.explicitVram === detectedVram);
            if (sibling && isPlausiblePrice(sibling.gpu, priceYen)) return sibling.gpu;
            return null;
          }
        }
        return hintEntry.gpu;
      }
    }

    const detectedVram = extractVramFromTitle(title);
    for (const entry of entries) {
      if (!entry.regex.test(title)) continue;
      if (entry.isGddr6x && !/GDDR6X/i.test(title)) continue;
      if (entry.explicitVram) {
        if (detectedVram !== null && detectedVram !== entry.explicitVram) continue;
        // If title omits VRAM on a split-VRAM model (e.g. 5060 Ti 16GB vs 8GB), skip ambiguous match
        if (detectedVram === null) continue;
      }
      if (!isPlausiblePrice(entry.gpu, priceYen)) return null;
      return entry.gpu;
    }
    return null;
  };
}
