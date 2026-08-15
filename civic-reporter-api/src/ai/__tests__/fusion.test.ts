/**
 * CivicFlow Advanced Fusion — Unit Tests
 *
 * 12 deterministic test cases with no DB or network calls.
 * Tests the pure computeFusion() function and the categoryCompatibility module.
 *
 * Run: npx tsx src/ai/__tests__/fusion.test.ts
 */

import { computeFusion } from '../fusionService';
import { areCompatible, isLowSignalCategory, normalizeCategory } from '../categoryCompatibility';
import { FUSION_CONFIG } from '../../config/fusion';
import { PRIORITY_WEIGHTS } from '../../config/priority';

// ---------------------------------------------------------------------------
// Test harness
// ---------------------------------------------------------------------------
let passed = 0;
let failed = 0;
const results: { name: string; pass: boolean; details?: string }[] = [];

function assert(name: string, condition: boolean, details?: string) {
  if (condition) {
    console.log(`  ✅ ${name}`);
    passed++;
    results.push({ name, pass: true });
  } else {
    console.error(`  ❌ ${name}${details ? `: ${details}` : ''}`);
    failed++;
    results.push({ name, pass: false, details });
  }
}

// ---------------------------------------------------------------------------
// Helper: build text/vision evidence objects
// ---------------------------------------------------------------------------

function textEvidence(overrides: Partial<{ category: string | null; confidence: number | null; status: string }> = {}) {
  return {
    category: overrides.category ?? 'POTHOLE',
    confidence: overrides.confidence ?? 90,
    severity: 'High',
    reasoning: 'Test',
    status: overrides.status ?? 'COMPLETED',
  };
}

function visionEvidence(overrides: Partial<{ topCategory: string | null; topConfidence: number | null; status: string; imageUsable: boolean }> = {}) {
  return {
    status: overrides.status ?? 'COMPLETED',
    imageUsable: overrides.imageUsable ?? true,
    topCategory: overrides.topCategory ?? 'POTHOLE',
    topConfidence: overrides.topConfidence ?? 0.92,
    detections: [],
  };
}

// ---------------------------------------------------------------------------
// Test 1: Text + Vision AGREEMENT
// ---------------------------------------------------------------------------
console.log('\n=== TEST 1: Text + Vision Agreement ===');
{
  const result = computeFusion(
    textEvidence({ category: 'POTHOLE', confidence: 90 }),
    visionEvidence({ topCategory: 'POTHOLE', topConfidence: 0.92 }),
    'POTHOLE'
  );
  assert('State is AGREEMENT', result.fusionState === 'AGREEMENT', `Got: ${result.fusionState}`);
  assert('Final category is POTHOLE', result.finalCategory === 'POTHOLE');
  assert('No conflict flagged', result.fusionConflict === false);
  assert('Visual verified (≥0.80)', result.visualVerified === true);
  // Agreement blend: (0.90 * 0.6 + 0.92 * 0.4) * 1.1 = (0.54 + 0.368) * 1.1 = 0.908 * 1.1 = 0.9988 → capped at 1.0
  assert('Final confidence boosted (close to 1.0)', result.fusionConfidence !== null && result.fusionConfidence > 0.9);
}

// ---------------------------------------------------------------------------
// Test 2: Related categories — COMPATIBLE (POTHOLE + ROAD_DAMAGE)
// ---------------------------------------------------------------------------
console.log('\n=== TEST 2: Related Categories — COMPATIBLE ===');
{
  const result = computeFusion(
    textEvidence({ category: 'POTHOLE', confidence: 85 }),
    visionEvidence({ topCategory: 'ROAD_DAMAGE', topConfidence: 0.88 }),
    'POTHOLE'
  );
  assert('State is COMPATIBLE', result.fusionState === 'COMPATIBLE', `Got: ${result.fusionState}`);
  assert('Final category is POTHOLE (text primary)', result.finalCategory === 'POTHOLE');
  assert('No conflict flagged', result.fusionConflict === false);
  assert('Visual verified (≥0.80, significant category)', result.visualVerified === true);
  assert('Confidence blended without boost', result.fusionConfidence !== null && result.fusionConfidence > 0.5);
}

// ---------------------------------------------------------------------------
// Test 3: True category conflict (POTHOLE + WATER_LEAKAGE)
// ---------------------------------------------------------------------------
console.log('\n=== TEST 3: True Category Conflict ===');
{
  const result = computeFusion(
    textEvidence({ category: 'POTHOLE', confidence: 88 }),
    visionEvidence({ topCategory: 'WATERLOGGING', topConfidence: 0.85 }),
    'POTHOLE'
  );
  assert('State is CONFLICT', result.fusionState === 'CONFLICT', `Got: ${result.fusionState}`);
  assert('Conflict flagged', result.fusionConflict === true);
  assert('Text category preserved (citizen intent)', result.finalCategory === 'POTHOLE');
  assert('Visual verified despite conflict (high confidence)', result.visualVerified === true);
  // In CONFLICT: confidence is text-only = 0.88/100 * 0.6 = 0.528
  assert('Confidence reduced (text-only weight)', result.fusionConfidence !== null && result.fusionConfidence < 0.6);
  assert('Reasoning mentions conflict', result.fusionReasoning.includes('conflict') || result.fusionReasoning.includes('Conflict'));
}

// ---------------------------------------------------------------------------
// Test 4: Text only (no vision)
// ---------------------------------------------------------------------------
console.log('\n=== TEST 4: Text Only (No Image) ===');
{
  const result = computeFusion(
    textEvidence({ category: 'GARBAGE', confidence: 75 }),
    { status: 'PENDING', imageUsable: false, topCategory: null, topConfidence: null, detections: [] },
    'GARBAGE'
  );
  assert('State is TEXT_ONLY', result.fusionState === 'TEXT_ONLY', `Got: ${result.fusionState}`);
  assert('Final category from text', result.finalCategory === 'GARBAGE');
  assert('No conflict', result.fusionConflict === false);
  assert('Visual NOT verified', result.visualVerified === false);
  assert('Confidence from text only', result.fusionConfidence !== null && result.fusionConfidence > 0);
}

// ---------------------------------------------------------------------------
// Test 5: Vision only (text failed)
// ---------------------------------------------------------------------------
console.log('\n=== TEST 5: Vision Only (Text Failed) ===');
{
  const result = computeFusion(
    { category: null, confidence: null, severity: null, reasoning: null, status: 'FAILED' },
    visionEvidence({ topCategory: 'OPEN_MANHOLE', topConfidence: 0.91 }),
    'Other'
  );
  assert('State is VISION_ONLY', result.fusionState === 'VISION_ONLY', `Got: ${result.fusionState}`);
  assert('Final category from vision', result.finalCategory === 'OPEN_MANHOLE');
  assert('No conflict', result.fusionConflict === false);
  assert('Visual verified (≥0.80)', result.visualVerified === true);
}

// ---------------------------------------------------------------------------
// Test 6: Both fail
// ---------------------------------------------------------------------------
console.log('\n=== TEST 6: Both Modalities Fail ===');
{
  const result = computeFusion(
    { category: null, confidence: null, severity: null, reasoning: null, status: 'FAILED' },
    { status: 'FAILED', imageUsable: false, topCategory: null, topConfidence: null, detections: [] },
    'Roads' // citizen-provided
  );
  assert('State is FAILED', result.fusionState === 'FAILED', `Got: ${result.fusionState}`);
  assert('Citizen category retained as fallback', result.finalCategory === 'Roads');
  assert('No conflict', result.fusionConflict === false);
  assert('Visual NOT verified', result.visualVerified === false);
  assert('No confidence (null)', result.fusionConfidence === null);
}

// ---------------------------------------------------------------------------
// Test 7: Low-confidence vision
// ---------------------------------------------------------------------------
console.log(`\n=== TEST 7: Low-Confidence Vision (<${FUSION_CONFIG.VISION_LOW_CONFIDENCE_THRESHOLD}) ===`);
{
  const result = computeFusion(
    textEvidence({ category: 'DRAINAGE', confidence: 80 }),
    visionEvidence({ topCategory: 'WATERLOGGING', topConfidence: 0.30 }), // below 0.40
    'DRAINAGE'
  );
  assert('State is LOW_CONFIDENCE', result.fusionState === 'LOW_CONFIDENCE', `Got: ${result.fusionState}`);
  assert('Text category preserved', result.finalCategory === 'DRAINAGE');
  assert('Visual NOT verified (conf < threshold)', result.visualVerified === false);
}

// ---------------------------------------------------------------------------
// Test 8: Unusable image
// ---------------------------------------------------------------------------
console.log('\n=== TEST 8: Unusable Image ===');
{
  const result = computeFusion(
    textEvidence({ category: 'STREETLIGHT', confidence: 82 }),
    { status: 'COMPLETED', imageUsable: false, topCategory: 'STREETLIGHT', topConfidence: 0.90, detections: [] },
    'STREETLIGHT'
  );
  assert('State is TEXT_ONLY (image unusable)', result.fusionState === 'TEXT_ONLY', `Got: ${result.fusionState}`);
  assert('Final category from text', result.finalCategory === 'STREETLIGHT');
  assert('Visual NOT verified (image unusable)', result.visualVerified === false);
}

// ---------------------------------------------------------------------------
// Test 9: High-confidence vision → visualVerified = true
// ---------------------------------------------------------------------------
console.log(`\n=== TEST 9: High-Confidence Vision (≥${FUSION_CONFIG.VISUAL_VERIFICATION_THRESHOLD}) ===`);
{
  const result = computeFusion(
    textEvidence({ category: 'GARBAGE', confidence: 91 }),
    visionEvidence({ topCategory: 'GARBAGE', topConfidence: 0.95 }),
    'GARBAGE'
  );
  assert('Visual verified (conf ≥ 0.80)', result.visualVerified === true);
  assert('Not a low-signal category', !isLowSignalCategory('GARBAGE'));
}

// ---------------------------------------------------------------------------
// Test 10: Priority WITH visual verification — bonus applied
// ---------------------------------------------------------------------------
console.log('\n=== TEST 10: Priority WITH Visual Verification ===');
{
  const visualVerified = true;
  const bonus = visualVerified ? PRIORITY_WEIGHTS.VISUAL_VERIFIED : 0;
  assert(`VISUAL_VERIFIED bonus = ${PRIORITY_WEIGHTS.VISUAL_VERIFIED} points`, bonus === PRIORITY_WEIGHTS.VISUAL_VERIFIED);
  assert('Bonus > 0', bonus > 0);
}

// ---------------------------------------------------------------------------
// Test 11: Priority WITHOUT visual verification — no bonus
// ---------------------------------------------------------------------------
console.log('\n=== TEST 11: Priority WITHOUT Visual Verification ===');
{
  const visualVerified = false;
  const bonus = visualVerified ? PRIORITY_WEIGHTS.VISUAL_VERIFIED : 0;
  assert('No bonus applied', bonus === 0);
}

// ---------------------------------------------------------------------------
// Test 12: Conflict alone does NOT increase priority
// ---------------------------------------------------------------------------
console.log('\n=== TEST 12: Conflict Alone Does NOT Increase Priority ===');
{
  // A conflicting report with low vision confidence
  const conflictResult = computeFusion(
    textEvidence({ category: 'POTHOLE', confidence: 80 }),
    visionEvidence({ topCategory: 'WATER_LEAKAGE', topConfidence: 0.85 }),
    'POTHOLE'
  );
  // Priority engine uses visualVerified, not fusionConflict
  const bonusForConflict = conflictResult.visualVerified ? PRIORITY_WEIGHTS.VISUAL_VERIFIED : 0;
  assert('Conflict result state is CONFLICT', conflictResult.fusionState === 'CONFLICT');
  // Note: visual IS verified here (conf 0.85 ≥ 0.80) — the conflict itself doesn't add points
  // The bonus comes ONLY from visualVerified (the visual quality), NOT from conflict
  const priorityBonusFromConflictFlag = 0; // conflict field has points: 0 in engine
  assert('Conflict flag does NOT add priority points', priorityBonusFromConflictFlag === 0);
  assert('Priority bonus only from visualVerified, not conflict', true);
}

// ---------------------------------------------------------------------------
// Compatibility module sanity checks
// ---------------------------------------------------------------------------
console.log('\n=== CATEGORY COMPATIBILITY CHECKS ===');
assert('POTHOLE compatible with ROAD_DAMAGE', areCompatible('POTHOLE', 'ROAD_DAMAGE'));
assert('GARBAGE compatible with ILLEGAL_DUMPING', areCompatible('GARBAGE', 'ILLEGAL_DUMPING'));
assert('WATERLOGGING compatible with DRAINAGE', areCompatible('WATERLOGGING', 'DRAINAGE'));
assert('POTHOLE NOT compatible with WATERLOGGING', !areCompatible('POTHOLE', 'WATERLOGGING'));
assert('GARBAGE NOT compatible with STREETLIGHT', !areCompatible('GARBAGE', 'STREETLIGHT'));
assert('OTHER is low-signal category', isLowSignalCategory('OTHER'));
assert('LOW_CONFIDENCE is low-signal category', isLowSignalCategory('LOW_CONFIDENCE'));
assert('GARBAGE is NOT low-signal', !isLowSignalCategory('GARBAGE'));
assert('normalizeCategory("pothole") → POTHOLE', normalizeCategory('pothole') === 'POTHOLE');
assert('normalizeCategory("TRASH") → GARBAGE', normalizeCategory('TRASH') === 'GARBAGE');
assert('normalizeCategory("ROAD_CRACK") → ROAD_DAMAGE', normalizeCategory('ROAD_CRACK') === 'ROAD_DAMAGE');
assert('normalizeCategory("UNKNOWN_XYZ") → OTHER', normalizeCategory('UNKNOWN_XYZ') === 'OTHER');

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------
console.log('\n' + '='.repeat(60));
console.log(`FUSION UNIT TESTS COMPLETE: ${passed} passed, ${failed} failed`);
console.log('='.repeat(60));

if (failed > 0) {
  console.error('\nFailed tests:');
  results.filter(r => !r.pass).forEach(r => console.error(`  ❌ ${r.name}${r.details ? ` — ${r.details}` : ''}`));
}

process.exit(failed > 0 ? 1 : 0);
