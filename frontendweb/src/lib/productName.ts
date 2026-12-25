/**
 * Shop product names carry things the UI usually shows elsewhere: a leading category word
 * (with its Thai name / socket in brackets) that repeats the row's own label, and trailing
 * bracketed codes such as the part number, colour or warranty:
 *
 *   "RAM (แรม) ADATA XPG GAMMIX D35 16GB (8x2) DDR4 3200MHz BLACK (AX4U32008G16A-DTBKD35) (LT)"
 *   → model: "ADATA XPG GAMMIX D35 16GB (8x2) DDR4 3200MHz BLACK"
 *     details: ["AX4U32008G16A-DTBKD35", "ประกันตลอดอายุ"]
 *
 * Nothing is dropped except the category prefix: `details` keeps every trailing bracket so
 * the caller can still show it (smaller). Names without these parts come back unchanged.
 */
const CATEGORY_PREFIX =
  /^(?:CPU COOLER|AIR COOLER|LIQUID COOLER|WATER COOLING|MAINBOARD|MOTHERBOARD|POWER SUPPLY|CPU|RAM|VGA|GPU|M\.2|SSD|HDD|PSU|CASE|COOLER|FAN)(?:\s*\([^)]*\))*\s+/i;
const TRAILING_BRACKETS = /(?:\s*\([^()]*\))+\s*$/;

export interface ProductNameParts {
  /** The model itself — the part worth reading first. */
  model: string;
  /** Trailing bracketed codes (part number, colour, warranty…), in order. Warranty codes are spelled out ("3Y" → "ประกัน 3 ปี"). Empty when none. */
  details: string[];
}

export function splitProductName(name: string): ProductNameParts {
  const trimmed = name.trim();
  const withoutPrefix = trimmed.replace(CATEGORY_PREFIX, '');
  const model0 = withoutPrefix || trimmed;

  const tail = model0.match(TRAILING_BRACKETS);
  // Keep a bracket that the model can't do without — e.g. "16GB (8x2)" mid-name is not trailing,
  // and a name that is nothing but brackets stays as it is.
  if (!tail || tail.index === 0) return { model: model0, details: [] };

  const details = [...tail[0].matchAll(/\(([^()]*)\)/g)]
    .map((m) => readableCode(m[1].trim()))
    .filter(Boolean);
  return { model: model0.slice(0, tail.index).trim(), details };
}

/** "3Y" → "ประกัน 3 ปี", "LT" → "ประกันตลอดอายุ"; anything else unchanged. */
function readableCode(code: string): string {
  const years = code.match(/^(\d+)\s*Y$/i);
  if (years) return `ประกัน ${years[1]} ปี`;
  if (/^LT$/i.test(code)) return 'ประกันตลอดอายุ';
  return code;
}
