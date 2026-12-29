import { Supplier } from '@/types/salon';

const LEGAL_SUFFIXES = new Set([
  'pvt',
  'ltd',
  'limited',
  'llp',
  'inc',
  'corp',
  'co',
  'company',
  'private',
  'india',
]);

/**
 * Normalize a supplier name for matching and deduplication.
 * Preserves distinguishing words like "service" vs "tradelink" while tolerating
 * "M/s", punctuation, whitespace, and singular/plural trailing "s".
 */
export function normalizeSupplierName(name?: string | null): string {
  return String(name || '')
    .trim()
    .replace(/^m\/?s\.?\s+/i, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenizeSupplierName(name: string, stripLegal = true): string[] {
  const norm = normalizeSupplierName(name);
  if (!norm) return [];
  const rawTokens = norm.split(' ').filter(Boolean);
  const filtered = stripLegal ? rawTokens.filter((t) => !LEGAL_SUFFIXES.has(t)) : rawTokens;
  const tokens = filtered.length > 0 ? filtered : rawTokens;
  return tokens.map((t) => (t.length > 4 && t.endsWith('s') && !t.endsWith('ss') ? t.slice(0, -1) : t));
}

/**
 * Returns true if the OCR-extracted supplier name accidentally matches the salon's own name.
 */
export function isOwnSalonSupplierName(candidate?: string | null, salonName?: string | null): boolean {
  const candNorm = normalizeSupplierName(candidate);
  if (!candNorm) return false;
  const salonNorm = normalizeSupplierName(salonName || 'Shree Beauty Studio');
  if (!salonNorm) return false;
  return candNorm === salonNorm || candNorm === 'shree beauty studio';
}

export interface SupplierMatchInput {
  name?: string | null;
  gstin?: string | null;
}

/**
 * Matches a scanned or typed supplier strictly without letting short shared prefixes
 * (e.g. "Markwell") falsely select the wrong distributor when multiple exist.
 */
export function matchSupplierFromBill(
  input: SupplierMatchInput,
  suppliers: Supplier[],
  salonName?: string | null
): Supplier | null {
  if (!suppliers || suppliers.length === 0) return null;

  const cleanGstin = String(input.gstin || '').trim().toUpperCase();
  if (cleanGstin.length >= 10) {
    const byGstin = suppliers.find(
      (s) => String(s.gstin || '').trim().toUpperCase() === cleanGstin
    );
    if (byGstin) return byGstin;
  }

  const rawName = String(input.name || '').trim();
  if (!rawName || isOwnSalonSupplierName(rawName, salonName)) return null;

  const normQuery = normalizeSupplierName(rawName);
  if (!normQuery) return null;

  // 1. Exact normalized match
  const exact = suppliers.find((s) => normalizeSupplierName(s.name) === normQuery);
  if (exact) return exact;

  // 2. Token-root exact match (ignoring legal suffixes & plural 's', e.g. "MARKWELL SERVICES" === "Markwell Service")
  const queryTokens = tokenizeSupplierName(rawName, true);
  if (queryTokens.length === 0) return null;
  const queryKey = queryTokens.join(' ');

  const tokenExact = suppliers.find((s) => tokenizeSupplierName(s.name, true).join(' ') === queryKey);
  if (tokenExact) return tokenExact;

  // 3. Unambiguous subset match only when all query words are present AND only one supplier matches
  if (normQuery.length >= 4) {
    const candidates = suppliers.filter((s) => {
      const sTokens = tokenizeSupplierName(s.name, true);
      if (sTokens.length === 0) return false;
      const allQueryInS = queryTokens.every((qt) => sTokens.includes(qt));
      const allSInQuery = sTokens.every((st) => queryTokens.includes(st));
      return allQueryInS || allSInQuery;
    });
    if (candidates.length === 1) {
      return candidates[0];
    }
  }

  return null;
}
