/**
 * CivicFlow Geospatial Hotspot Service
 *
 * Deterministic radius-based hotspot detection using the Haversine formula.
 * Zero LLM calls. No external GIS libraries.
 *
 * Algorithm:
 *  1. For each IncidentCluster, find all other clusters within RADIUS km (Haversine)
 *  2. Score each neighborhood by incident count + priority-weighted density
 *  3. Deduplicate overlapping neighborhoods via centroid merging
 *  4. Classify risk level (LOW / MEDIUM / HIGH) from weighted density
 *
 * Unit of aggregation = IncidentCluster (not raw Report rows).
 * Duplicate citizen reports that belong to the same cluster do NOT inflate scores.
 */

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------

export const GEO_CONFIG = {
  /** Default hotspot detection radius in kilometres */
  DEFAULT_RADIUS_KM: parseFloat(process.env.HOTSPOT_RADIUS_KM ?? '1.0'),
  /** Weighted density threshold for HIGH risk */
  HIGH_RISK_THRESHOLD: parseFloat(process.env.HOTSPOT_HIGH_THRESHOLD ?? '4.0'),
  /** Weighted density threshold for MEDIUM risk */
  MEDIUM_RISK_THRESHOLD: parseFloat(process.env.HOTSPOT_MEDIUM_THRESHOLD ?? '1.5'),
  /** Priority multipliers for weighted scoring */
  PRIORITY_MULTIPLIER: {
    CRITICAL: 4,
    HIGH: 3,
    MEDIUM: 2,
    LOW: 1,
    null: 1,
  } as Record<string, number>,
};

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ClusterPoint {
  id: string;
  lat: number;
  lng: number;
  category: string;
  priorityLevel: string | null;
  priorityScore: number | null;
  reportCount: number;
  status: string;
}

export interface Hotspot {
  /** Center of the hotspot area */
  center: { lat: number; lng: number };
  category: string;
  /** Number of IncidentClusters in this hotspot */
  incidentCount: number;
  /** Sum of priority-weighted scores of clusters in area */
  priorityWeight: number;
  /** Weighted density = priorityWeight / area(km²) */
  weightedDensity: number;
  radius: number;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  /** IDs of clusters that make up this hotspot */
  clusterIds: string[];
  /** Overlay type for UI — extensible for PREDICTED_RISK later */
  overlayType: 'HOTSPOT' | 'CONFIRMED_INCIDENT';
}

// ---------------------------------------------------------------------------
// Haversine distance formula (pure math)
// ---------------------------------------------------------------------------

const EARTH_RADIUS_KM = 6371;

/**
 * Returns the great-circle distance in kilometres between two lat/lng points.
 * No external dependencies.
 */
export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// ---------------------------------------------------------------------------
// Hotspot scoring helpers
// ---------------------------------------------------------------------------

/**
 * Compute the priority weight for a single cluster point.
 * CRITICAL cluster contributes 4×, HIGH 3×, MEDIUM 2×, LOW 1×.
 * Uses priorityScore (0-100) scaled by the multiplier.
 */
function clusterPriorityWeight(cluster: ClusterPoint): number {
  const mult = GEO_CONFIG.PRIORITY_MULTIPLIER[cluster.priorityLevel ?? 'null'] ?? 1;
  const score = cluster.priorityScore ?? 50; // default mid-range
  return (score / 100) * mult;
}

/**
 * Compute the area (km²) of a circle with a given radius.
 */
function circleAreaKm2(radiusKm: number): number {
  return Math.PI * radiusKm * radiusKm;
}

// ---------------------------------------------------------------------------
// Core hotspot detection (pure function — no DB calls)
// ---------------------------------------------------------------------------

/**
 * Detects hotspots from a list of ClusterPoints.
 *
 * @param clusters    All incident clusters with coordinates and priority info
 * @param radiusKm    Grouping radius in kilometres (default from GEO_CONFIG)
 * @param categoryFilter  If provided, only analyse clusters of this category
 * @returns           Deduplicated list of hotspots, sorted by priority weight desc
 */
export function detectHotspots(
  clusters: ClusterPoint[],
  radiusKm: number = GEO_CONFIG.DEFAULT_RADIUS_KM,
  categoryFilter?: string
): Hotspot[] {
  // 1. Filter by category if requested
  const source = categoryFilter
    ? clusters.filter(c => c.category.toUpperCase() === categoryFilter.toUpperCase())
    : clusters;

  // Remove clusters with invalid coordinates
  const valid = source.filter(c => isValidCoord(c.lat, c.lng));

  if (valid.length === 0) return [];

  // 2. Build neighborhoods: for each cluster, find all within radius
  const neighborhoods: Map<string, ClusterPoint[]> = new Map();
  for (const anchor of valid) {
    const neighbors = valid.filter(c =>
      c !== anchor && haversineKm(anchor.lat, anchor.lng, c.lat, c.lng) <= radiusKm
    );
    if (neighbors.length > 0) {
      // Anchor + its neighbors form a neighborhood
      neighborhoods.set(anchor.id, [anchor, ...neighbors]);
    }
  }

  if (neighborhoods.size === 0) return [];

  // 3. Deduplicate overlapping neighborhoods via visited set
  // Merge neighborhoods that share more than 50% of members
  const visited = new Set<string>();
  const hotspots: Hotspot[] = [];

  // Sort by neighborhood size descending — process densest areas first
  const sorted = [...neighborhoods.entries()].sort((a, b) => b[1].length - a[1].length);

  for (const [anchorId, members] of sorted) {
    // If the anchor is already covered by a previously processed hotspot, skip
    if (visited.has(anchorId)) continue;

    // Mark all members as visited
    members.forEach(m => visited.add(m.id));

    // Compute centroid
    const lat = members.reduce((sum, m) => sum + m.lat, 0) / members.length;
    const lng = members.reduce((sum, m) => sum + m.lng, 0) / members.length;

    // Compute priority weight
    const priorityWeight = members.reduce((sum, m) => sum + clusterPriorityWeight(m), 0);

    // Area = circle around the farthest member from centroid
    const maxDistKm = Math.max(
      ...members.map(m => haversineKm(lat, lng, m.lat, m.lng)),
      radiusKm / 2 // minimum area = half the search radius
    );
    const area = circleAreaKm2(maxDistKm);
    const weightedDensity = area > 0 ? priorityWeight / area : priorityWeight;

    // Risk classification
    let riskLevel: Hotspot['riskLevel'] = 'LOW';
    if (weightedDensity >= GEO_CONFIG.HIGH_RISK_THRESHOLD) riskLevel = 'HIGH';
    else if (weightedDensity >= GEO_CONFIG.MEDIUM_RISK_THRESHOLD) riskLevel = 'MEDIUM';

    // Determine category (most common in neighborhood)
    const catCount: Record<string, number> = {};
    members.forEach(m => { catCount[m.category] = (catCount[m.category] || 0) + 1; });
    const category = Object.entries(catCount).sort((a, b) => b[1] - a[1])[0][0];

    hotspots.push({
      center: { lat, lng },
      category,
      incidentCount: members.length,
      priorityWeight: parseFloat(priorityWeight.toFixed(3)),
      weightedDensity: parseFloat(weightedDensity.toFixed(4)),
      radius: parseFloat(maxDistKm.toFixed(3)),
      riskLevel,
      clusterIds: members.map(m => m.id),
      overlayType: 'HOTSPOT',
    });
  }

  // 4. Sort by priority weight descending
  return hotspots.sort((a, b) => b.priorityWeight - a.priorityWeight);
}

// ---------------------------------------------------------------------------
// Category hotspot analysis
// ---------------------------------------------------------------------------

/**
 * Runs hotspot detection for all categories and returns per-category hotspots.
 */
export function detectCategoryHotspots(
  clusters: ClusterPoint[],
  radiusKm: number = GEO_CONFIG.DEFAULT_RADIUS_KM
): Record<string, Hotspot[]> {
  const categories = [...new Set(clusters.map(c => c.category.toUpperCase()))];
  const result: Record<string, Hotspot[]> = {};
  for (const cat of categories) {
    const hotspots = detectHotspots(clusters, radiusKm, cat);
    if (hotspots.length > 0) {
      result[cat] = hotspots;
    }
  }
  return result;
}

// ---------------------------------------------------------------------------
// Validation helpers
// ---------------------------------------------------------------------------

/**
 * Validates that a latitude/longitude pair represents a real geographic coordinate.
 */
export function isValidCoord(lat: number, lng: number): boolean {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    isFinite(lat) &&
    isFinite(lng) &&
    lat >= -90 && lat <= 90 &&
    lng >= -180 && lng <= 180 &&
    // Reject (0, 0) — this is the default placeholder used when location unknown
    !(lat === 0 && lng === 0)
  );
}
