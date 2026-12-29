const UUID_REGEX = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

export type OrgSerialModule =
  | 'SOS'
  | 'BK'
  | 'GAR'
  | 'SHW'
  | 'RDR'
  | 'REF'
  | 'CMP'
  | 'INV'
  | 'MKT'
  | 'SPR'
  | 'ORD'
  | 'PLN'
  | 'ADM'
  | 'AUD'
  | 'ANN'
  | 'SUP'
  | 'MEC'
  | 'VEH'
  | 'TKT'
  | 'SET';

/**
 * Generates an organization-formatted BIKE SOS serial number (e.g. `BKS-SOS-0001`).
 * Never exposes database UUID primary keys on the frontend.
 */
export function formatOrgSerial(
  module: OrgSerialModule,
  sequenceOrIndex: number,
  existingCode?: string | null
): string {
  if (existingCode) {
    const trimmed = existingCode.trim();
    if (trimmed && !UUID_REGEX.test(trimmed)) {
      if (trimmed.toUpperCase().startsWith('BKS-')) {
        return trimmed.toUpperCase();
      }
      if (/^[A-Z]{2,5}-[A-Z0-9-]+$/i.test(trimmed)) {
        return `BKS-${trimmed.toUpperCase()}`;
      }
    }
  }
  const safeNum = Math.max(1, sequenceOrIndex);
  return `BKS-${module}-${String(safeNum).padStart(4, '0')}`;
}

/**
 * Builds a lookup map from internal entity ID -> sequential organization serial number
 * so filtered/paginated rows preserve their canonical serial number.
 */
export function buildSerialLookup<T extends { id: string }>(
  items: T[],
  module: OrgSerialModule,
  getExistingCode?: (item: T) => string | undefined | null
): Map<string, string> {
  const map = new Map<string, string>();
  items.forEach((item, idx) => {
    map.set(item.id, formatOrgSerial(module, idx + 1, getExistingCode?.(item)));
  });
  return map;
}

/**
 * Sanitizes any inline identifier string so raw UUIDs are replaced with an org label.
 */
export function sanitizeDisplayRef(value: string | undefined | null, fallback = 'BKS-REF'): string {
  if (!value) return fallback;
  if (UUID_REGEX.test(value)) return fallback;
  return value;
}
