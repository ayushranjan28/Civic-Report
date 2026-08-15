import { PRIORITY_WEIGHTS } from '../config/priority';

// In this test file we isolate the deterministic math of the Priority Engine.
// We simulate the output of the LLM and verify the scoring limits and mappings.

function testPriorityCalculation() {
  console.log('--- Priority Engine Tests ---');

  // Helper function imitating the scoring logic
  function calculateScore(aiFactors: any, reportCount: number, durationDays: number, maxSeverity: string) {
    let score = 0;

    // Safety Risk
    const sr = aiFactors.safetyRisk.toUpperCase();
    score += sr === 'HIGH' ? PRIORITY_WEIGHTS.SAFETY_RISK.HIGH : 
             sr === 'MEDIUM' ? PRIORITY_WEIGHTS.SAFETY_RISK.MEDIUM : 0;

    // Severity
    score += maxSeverity === 'CRITICAL' ? PRIORITY_WEIGHTS.SEVERITY.CRITICAL :
             maxSeverity === 'HIGH' ? PRIORITY_WEIGHTS.SEVERITY.HIGH :
             maxSeverity === 'MEDIUM' ? PRIORITY_WEIGHTS.SEVERITY.MEDIUM : 0;

    // Report Count
    score += Math.min(reportCount * PRIORITY_WEIGHTS.REPORT_COUNT_MULTIPLIER, PRIORITY_WEIGHTS.REPORT_COUNT_MAX);

    // Duration
    score += Math.min(durationDays * PRIORITY_WEIGHTS.DURATION_DAYS_MULTIPLIER, PRIORITY_WEIGHTS.DURATION_DAYS_MAX);

    if (aiFactors.nearSchool) score += PRIORITY_WEIGHTS.NEAR_SENSITIVE_LOCATION;
    if (aiFactors.recurrence) score += PRIORITY_WEIGHTS.RECURRENCE;
    if (aiFactors.weatherRisk) score += PRIORITY_WEIGHTS.WEATHER_RISK;

    const pop = aiFactors.affectedPopulationEstimate;
    score += pop > 500 ? PRIORITY_WEIGHTS.POPULATION_IMPACT.HIGH :
             pop > 50 ? PRIORITY_WEIGHTS.POPULATION_IMPACT.MEDIUM : 0;

    return Math.min(score, 100);
  }

  // Test 1: Critical Scenario
  // High safety risk, Critical AI severity, near school, recurring, high population, 25 reports, 5 days old
  const test1Score = calculateScore({
    safetyRisk: 'high', // 30
    nearSchool: true, // 10
    recurrence: true, // 10
    weatherRisk: false, // 0
    affectedPopulationEstimate: 1000 // 10
  }, 25, 5, 'CRITICAL'); // +20 (sev) + 20 (reports capped) + 5 (duration)

  // 30+10+10+10+20+20+5 = 105 -> Capped at 100
  console.log(`Test 1 (Maximum Chaos): Expected 100, Got ${test1Score}`);
  if (test1Score !== 100) console.error('❌ Failed cap limit');
  else console.log('✅ Passed Test 1');

  // Test 2: Low Scenario
  // Low safety risk, Low severity, 1 report, 0 days, not near school
  const test2Score = calculateScore({
    safetyRisk: 'low', // 0
    nearSchool: false, // 0
    recurrence: false, // 0
    weatherRisk: false, // 0
    affectedPopulationEstimate: 10 // 0
  }, 1, 0, 'LOW'); // +0 (sev) + 2 (reports) + 0 (duration) = 2

  console.log(`Test 2 (Minor Issue): Expected 2, Got ${test2Score}`);
  if (test2Score !== 2) console.error('❌ Failed deterministic lower bound calculation');
  else console.log('✅ Passed Test 2');
}

testPriorityCalculation();
