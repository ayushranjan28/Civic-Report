/**
 * CivicFlow Category Compatibility
 *
 * Single source of truth for:
 *   - Category normalization (raw string → canonical enum value)
 *   - Compatibility groups (related categories that are NOT a genuine conflict)
 *
 * Used by: fusionService, vision nebiusProvider, nebiusProvider.
 * Do NOT duplicate these mappings elsewhere.
 */

import { FUSION_CONFIG } from '../config/fusion';

// ---------------------------------------------------------------------------
// Canonical category values (union of text + vision category spaces)
// ---------------------------------------------------------------------------

export const TEXT_CATEGORIES = [
  'POTHOLE', 'WATERLOGGING', 'GARBAGE', 'DRAINAGE', 'WATER_LEAKAGE',
  'STREETLIGHT', 'OPEN_MANHOLE', 'ROAD_DAMAGE', 'ILLEGAL_DUMPING',
  'PUBLIC_INFRASTRUCTURE', 'OTHER',
] as const;

export const VISION_CATEGORIES = [
  'POTHOLE', 'ROAD_DAMAGE', 'GARBAGE', 'WATERLOGGING', 'OPEN_MANHOLE',
  'FALLEN_TREE', 'STREETLIGHT', 'PUBLIC_INFRASTRUCTURE', 'OTHER', 'LOW_CONFIDENCE',
] as const;

export type TextCategory = typeof TEXT_CATEGORIES[number];
export type VisionCategory = typeof VISION_CATEGORIES[number];

// ---------------------------------------------------------------------------
// Normalization: raw string → canonical category
// ---------------------------------------------------------------------------

/**
 * Normalizes a raw category string into a canonical category value.
 * Returns 'OTHER' for unrecognised inputs.
 */
export function normalizeCategory(raw: string): string {
  const cat = raw.toUpperCase().trim().replace(/[-\s]+/g, '_');

  // Exact match first
  const allKnown = new Set([...TEXT_CATEGORIES, ...VISION_CATEGORIES]);
  if (allKnown.has(cat as any)) return cat;

  // Synonym / approximation mapping (authoritative — remove from provider files)
  if (cat.includes('TRASH') || cat.includes('WASTE') || cat.includes('REFUSE') || cat === 'RUBBISH') return 'GARBAGE';
  if (cat.includes('GARBAGE')) return 'GARBAGE';
  if (cat.includes('WATER_LEAK') || cat.includes('PIPE_LEAK') || cat === 'LEAKAGE' || cat === 'LEAK') return 'WATER_LEAKAGE';
  if (cat.includes('STREET_LIGHT') || cat.includes('LAMP') || cat.includes('STREETLIGHT')) return 'STREETLIGHT';
  if (cat.includes('MANHOLE') || cat.includes('DRAIN_COVER')) return 'OPEN_MANHOLE';
  if (cat.includes('ROAD_DAMAGE') || cat.includes('CRACK') || cat === 'ROAD' || cat === 'ROADS' || cat.includes('PAVEMENT')) return 'ROAD_DAMAGE';
  if (cat.includes('DUMP') || cat.includes('LITTER')) return 'ILLEGAL_DUMPING';
  if (cat.includes('INFRASTRUCTURE') || cat.includes('BRIDGE') || cat.includes('SIDEWALK')) return 'PUBLIC_INFRASTRUCTURE';
  if (cat.includes('FLOOD') || cat.includes('WATER_LOGGING')) return 'WATERLOGGING';
  if (cat.includes('DRAIN') || cat.includes('SEWAGE') || cat.includes('SEWER')) return 'DRAINAGE';
  if (cat.includes('POT_HOLE') || cat === 'HOLE') return 'POTHOLE';
  if (cat.includes('POTHOLE')) return 'POTHOLE';
  if (cat.includes('TREE')) return 'FALLEN_TREE';
  if (cat.includes('LOW_CONFIDENCE')) return 'LOW_CONFIDENCE';

  return 'OTHER';
}

// ---------------------------------------------------------------------------
// Compatibility: are two categories related (same group)?
// ---------------------------------------------------------------------------

// Pre-computed map: category → group index for O(1) lookup
const _categoryToGroupIndex = new Map<string, number>();
FUSION_CONFIG.COMPATIBILITY_GROUPS.forEach((group, idx) => {
  group.forEach(cat => _categoryToGroupIndex.set(cat, idx));
});

/**
 * Returns true when catA and catB belong to the same compatibility group.
 * AGREEMENT (exact match) is NOT checked here — check equality separately.
 *
 * Example:
 *   areCompatible('POTHOLE', 'ROAD_DAMAGE') → true
 *   areCompatible('POTHOLE', 'WATER_LEAKAGE') → false
 */
export function areCompatible(catA: string, catB: string): boolean {
  if (catA === catB) return true; // identical is always compatible
  const groupA = _categoryToGroupIndex.get(catA);
  const groupB = _categoryToGroupIndex.get(catB);
  if (groupA === undefined || groupB === undefined) return false;
  return groupA === groupB;
}

/**
 * Returns the compatibility group for a given category, or an empty array if
 * the category has no defined group.
 */
export function getCategoryGroup(category: string): string[] {
  const idx = _categoryToGroupIndex.get(category);
  if (idx === undefined) return [];
  return [...FUSION_CONFIG.COMPATIBILITY_GROUPS[idx]];
}

/**
 * Returns true when the category is a non-informative detection
 * (i.e. should not count as a real civic issue).
 */
export function isLowSignalCategory(category: string): boolean {
  return category === 'OTHER' || category === 'LOW_CONFIDENCE' || category === 'NO_ISSUE_DETECTED';
}
