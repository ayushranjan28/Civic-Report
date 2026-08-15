/**
 * CivicFlow Evidence Fusion Configuration
 *
 * All thresholds and weights for the multimodal fusion algorithm.
 * Override via environment variables where noted.
 */

export const FUSION_CONFIG = {
  /**
   * Minimum vision detection confidence (0-1) for visual verification.
   * If the top detection confidence is below this value, visualVerified = false
   * and the VISUAL_VERIFIED priority bonus is NOT applied.
   * Override: VISION_VERIFICATION_THRESHOLD=0.80
   */
  VISUAL_VERIFICATION_THRESHOLD: parseFloat(
    process.env.VISION_VERIFICATION_THRESHOLD ?? '0.80'
  ),

  /**
   * Minimum vision confidence below which fusion enters LOW_CONFIDENCE state.
   * Override: VISION_LOW_CONFIDENCE_THRESHOLD=0.40
   */
  VISION_LOW_CONFIDENCE_THRESHOLD: parseFloat(
    process.env.VISION_LOW_CONFIDENCE_THRESHOLD ?? '0.40'
  ),

  /**
   * Weight given to text evidence in the blended finalConfidence calculation.
   * Must sum to 1.0 with VISION_CONFIDENCE_WEIGHT.
   */
  TEXT_CONFIDENCE_WEIGHT: 0.6,

  /**
   * Weight given to vision evidence in the blended finalConfidence calculation.
   * Must sum to 1.0 with TEXT_CONFIDENCE_WEIGHT.
   */
  VISION_CONFIDENCE_WEIGHT: 0.4,

  /**
   * Confidence multiplier applied when text and vision AGREE on the same category.
   * Capped at 1.0.
   */
  AGREEMENT_BOOST: 1.1,

  /**
   * Category compatibility groups.
   * If text and vision report different categories but both belong to the same group,
   * the state is COMPATIBLE (not CONFLICT). Citizen category is never overwritten.
   *
   * Rules:
   * - Each sub-array is one compatibility group.
   * - Order within a group does not matter.
   * - A category may appear in at most ONE group.
   */
  COMPATIBILITY_GROUPS: [
    ['POTHOLE', 'ROAD_DAMAGE'],
    ['GARBAGE', 'ILLEGAL_DUMPING'],
    ['WATERLOGGING', 'DRAINAGE', 'WATER_LEAKAGE'],
    ['STREETLIGHT', 'PUBLIC_INFRASTRUCTURE'],
    ['OPEN_MANHOLE', 'PUBLIC_INFRASTRUCTURE'],
  ] as string[][],
} as const;

/**
 * Fusion states for the multimodal evidence pipeline.
 * Persisted as a string field in the Report model.
 */
export type FusionState =
  | 'PROCESSING'      // fusion has not run yet
  | 'TEXT_ONLY'       // no usable vision, text classification used
  | 'VISION_ONLY'     // text classification failed, vision used
  | 'AGREEMENT'       // text and vision report identical category
  | 'COMPATIBLE'      // text and vision report related categories (same group)
  | 'CONFLICT'        // text and vision report unrelated categories
  | 'LOW_CONFIDENCE'  // vision available but detection confidence too low to trust
  | 'FAILED';         // both modalities failed
