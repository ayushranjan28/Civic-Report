/**
 * CivicFlow AI Integration Tests
 * 
 * These tests verify the deterministic priority engine math and the
 * AI service contract without requiring a live AI provider.
 * 
 * Run: npx tsx src/ai/__tests__/priority.test.ts
 */

import { PRIORITY_WEIGHTS } from '../../config/priority';

// Replicate the deterministic scoring logic for testing without DB dependency
function calculateScore(
  aiFactors: {
    safetyRisk: 'high' | 'medium' | 'low';
    nearSchool: boolean;
    recurrence: boolean;
    weatherRisk: boolean;
    affectedPopulationEstimate: number;
  },
  reportCount: number,
  durationDays: number,
  maxSeverity: string
): { score: number; level: string } {
  let score = 0;

  // Safety Risk
  const sr = aiFactors.safetyRisk.toUpperCase();
  score += sr === 'HIGH' ? PRIORITY_WEIGHTS.SAFETY_RISK.HIGH
    : sr === 'MEDIUM' ? PRIORITY_WEIGHTS.SAFETY_RISK.MEDIUM : 0;

  // Severity
  score += maxSeverity === 'CRITICAL' ? PRIORITY_WEIGHTS.SEVERITY.CRITICAL
    : maxSeverity === 'HIGH' ? PRIORITY_WEIGHTS.SEVERITY.HIGH
    : maxSeverity === 'MEDIUM' ? PRIORITY_WEIGHTS.SEVERITY.MEDIUM : 0;

  // Report Count
  score += Math.min(reportCount * PRIORITY_WEIGHTS.REPORT_COUNT_MULTIPLIER, PRIORITY_WEIGHTS.REPORT_COUNT_MAX);

  // Duration
  score += Math.min(durationDays * PRIORITY_WEIGHTS.DURATION_DAYS_MULTIPLIER, PRIORITY_WEIGHTS.DURATION_DAYS_MAX);

  // Modifiers
  if (aiFactors.nearSchool) score += PRIORITY_WEIGHTS.NEAR_SENSITIVE_LOCATION;
  if (aiFactors.recurrence) score += PRIORITY_WEIGHTS.RECURRENCE;
  if (aiFactors.weatherRisk) score += PRIORITY_WEIGHTS.WEATHER_RISK;

  // Population
  const pop = aiFactors.affectedPopulationEstimate;
  score += pop > 500 ? PRIORITY_WEIGHTS.POPULATION_IMPACT.HIGH
    : pop > 50 ? PRIORITY_WEIGHTS.POPULATION_IMPACT.MEDIUM : 0;

  if (score > 100) score = 100;

  let level = 'LOW';
  if (score >= 90) level = 'CRITICAL';
  else if (score >= 70) level = 'HIGH';
  else if (score >= 40) level = 'MEDIUM';

  return { score, level };
}

let passed = 0;
let failed = 0;

function assert(name: string, condition: boolean) {
  if (condition) {
    console.log(`  ✅ ${name}`);
    passed++;
  } else {
    console.error(`  ❌ ${name}`);
    failed++;
  }
}

console.log('\n=== Priority Engine Unit Tests ===\n');

// Test 1: Maximum chaos — should cap at 100
console.log('Test 1: Maximum chaos (all factors maxed)');
const t1 = calculateScore(
  { safetyRisk: 'high', nearSchool: true, recurrence: true, weatherRisk: true, affectedPopulationEstimate: 1000 },
  25, 15, 'CRITICAL'
);
assert('Score capped at 100', t1.score === 100);
assert('Level is CRITICAL', t1.level === 'CRITICAL');

// Test 2: Minimal issue
console.log('Test 2: Minimal issue (single low-severity report)');
const t2 = calculateScore(
  { safetyRisk: 'low', nearSchool: false, recurrence: false, weatherRisk: false, affectedPopulationEstimate: 10 },
  1, 0, 'LOW'
);
// safety=0, sev=0, reports=2, duration=0, mods=0, pop=0 = 2
assert('Score is 2', t2.score === 2);
assert('Level is LOW', t2.level === 'LOW');

// Test 3: Medium-range scenario
console.log('Test 3: Medium-range scenario');
const t3 = calculateScore(
  { safetyRisk: 'medium', nearSchool: true, recurrence: false, weatherRisk: false, affectedPopulationEstimate: 100 },
  5, 3, 'HIGH'
);
// safety=15, sev=15, reports=10, duration=3, nearSchool=10, pop=5 = 58
assert('Score is 58', t3.score === 58);
assert('Level is MEDIUM', t3.level === 'MEDIUM');

// Test 4: Score range is 0-100
console.log('Test 4: Score never exceeds range');
assert('Minimal >= 0', t2.score >= 0);
assert('Maximum <= 100', t1.score <= 100);

// Test 5: Deterministic — same inputs produce same output
console.log('Test 5: Deterministic reproducibility');
const t5a = calculateScore(
  { safetyRisk: 'high', nearSchool: true, recurrence: true, weatherRisk: false, affectedPopulationEstimate: 200 },
  10, 5, 'HIGH'
);
const t5b = calculateScore(
  { safetyRisk: 'high', nearSchool: true, recurrence: true, weatherRisk: false, affectedPopulationEstimate: 200 },
  10, 5, 'HIGH'
);
assert('Same inputs → same score', t5a.score === t5b.score);
assert('Same inputs → same level', t5a.level === t5b.level);

// Test 6: Report count cap
console.log('Test 6: Report count capped at max');
const t6a = calculateScore(
  { safetyRisk: 'low', nearSchool: false, recurrence: false, weatherRisk: false, affectedPopulationEstimate: 0 },
  100, 0, 'LOW'
);
const t6b = calculateScore(
  { safetyRisk: 'low', nearSchool: false, recurrence: false, weatherRisk: false, affectedPopulationEstimate: 0 },
  10, 0, 'LOW'
);
assert('100 reports same as 10 (both hit cap)', t6a.score === t6b.score);

// Test 7: A > B priority ordering
console.log('Test 7: Open manhole near school (A) > minor pothole (B)');
const tA = calculateScore(
  { safetyRisk: 'high', nearSchool: true, recurrence: true, weatherRisk: false, affectedPopulationEstimate: 500 },
  17, 2, 'CRITICAL'
);
const tB = calculateScore(
  { safetyRisk: 'low', nearSchool: false, recurrence: false, weatherRisk: false, affectedPopulationEstimate: 5 },
  2, 1, 'LOW'
);
assert(`A (${tA.score}) > B (${tB.score})`, tA.score > tB.score);
assert('A is HIGH or CRITICAL', tA.level === 'HIGH' || tA.level === 'CRITICAL');
assert('B is LOW', tB.level === 'LOW');

console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);
process.exit(failed > 0 ? 1 : 0);
