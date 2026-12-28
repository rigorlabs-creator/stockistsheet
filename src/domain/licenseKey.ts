const LICENSE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32 Crockford-safe chars
const LICENSE_RE = /^STKS-PRO1-([A-HJ-NP-Z2-9]{4})-([A-HJ-NP-Z2-9]{4})-([A-HJ-NP-Z2-9]{4})$/;

function fnv1a32(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash;
}

export function computeLicenseChecksum(g1: string, g2: string): string {
  const h = fnv1a32(`STKS-PRO1-${g1}-${g2}|STOCKISTSHEET_PRO_V1`);
  const mixed = ((h >>> 12) ^ h) & 0xfffff; // 20 bits -> 4 x 5-bit Base32 chars
  return [15, 10, 5, 0].map((shift) => LICENSE_ALPHABET[(mixed >>> shift) & 0x1f]).join('');
}

export function hasAmbiguousLicenseChars(raw: string): boolean {
  const normalized = raw.trim().toUpperCase().replace(/\s+/g, '');
  if (!normalized) return false;
  if (/^STKS-PR(?:01|OI|0I)-/.test(normalized)) return true;
  const parts = normalized.split('-');
  if (parts.length >= 3 && parts[0] === 'STKS') {
    const prefixGroup = parts[1] ?? '';
    if (prefixGroup !== 'PRO1' && /^PR[0O][1I]$/.test(prefixGroup)) return true;
    const keyGroups = parts.slice(2).join('');
    if (/[0O1I]/.test(keyGroups)) return true;
  }
  return false;
}

export function validateProLicenseKey(raw: string): { valid: boolean; normalized: string } {
  const normalized = raw.trim().toUpperCase().replace(/\s+/g, '');
  const match = LICENSE_RE.exec(normalized);
  if (!match) return { valid: false, normalized };
  const [, g1, g2, chk] = match;
  return { valid: computeLicenseChecksum(g1, g2) === chk, normalized };
}
