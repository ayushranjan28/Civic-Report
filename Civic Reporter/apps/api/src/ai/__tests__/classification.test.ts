/**
 * AI Service Contract Tests
 * 
 * Verifies that:
 * - Provider initialization works with missing key
 * - Zod schemas reject malformed output
 * - Classification schema validates correctly
 * 
 * Run: npx tsx src/ai/__tests__/classification.test.ts
 */

import { complaintExtractionSchema } from '../schemas/complaint';
import { NebiusProvider } from '../nebiusProvider';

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

console.log('\n=== Classification Schema Tests ===\n');

// Test 1: Valid output passes
console.log('Test 1: Valid AI output passes schema');
const validOutput = {
  category: 'POTHOLE',
  severityEstimate: 'High',
  keywords: ['pothole', 'road', 'damage'],
  entities: ['MG Road'],
  possibleDepartment: 'Road Maintenance',
  confidence: 85,
  reasoning: 'Description mentions a crater in the road surface.',
};
try {
  const result = complaintExtractionSchema.parse(validOutput);
  assert('Parse succeeds', result.category === 'POTHOLE');
  assert('Confidence preserved', result.confidence === 85);
} catch {
  assert('Parse succeeds', false);
}

// Test 2: Invalid category rejected
console.log('Test 2: Invalid category rejected');
const invalidCategory = { ...validOutput, category: 'UNICORN' };
try {
  complaintExtractionSchema.parse(invalidCategory);
  assert('Invalid category rejected', false);
} catch {
  assert('Invalid category rejected', true);
}

// Test 3: Out-of-range confidence rejected
console.log('Test 3: Confidence > 100 rejected');
const badConfidence = { ...validOutput, confidence: 150 };
try {
  complaintExtractionSchema.parse(badConfidence);
  assert('Confidence > 100 rejected', false);
} catch {
  assert('Confidence > 100 rejected', true);
}

// Test 4: Missing required fields rejected
console.log('Test 4: Missing fields rejected');
try {
  complaintExtractionSchema.parse({ category: 'POTHOLE' });
  assert('Missing fields rejected', false);
} catch {
  assert('Missing fields rejected', true);
}

// Test 5: Empty keywords array accepted
console.log('Test 5: Empty arrays accepted');
const emptyArrays = { ...validOutput, keywords: [], entities: [] };
try {
  const r = complaintExtractionSchema.parse(emptyArrays);
  assert('Empty arrays accepted', r.keywords.length === 0);
} catch {
  assert('Empty arrays accepted', false);
}

// Test 6: All supported categories
console.log('Test 6: All supported categories accepted');
const categories = [
  'POTHOLE', 'WATERLOGGING', 'GARBAGE', 'DRAINAGE', 'WATER_LEAKAGE',
  'STREETLIGHT', 'OPEN_MANHOLE', 'ROAD_DAMAGE', 'ILLEGAL_DUMPING',
  'PUBLIC_INFRASTRUCTURE', 'OTHER',
];
let allCatsPass = true;
for (const cat of categories) {
  try {
    complaintExtractionSchema.parse({ ...validOutput, category: cat });
  } catch {
    allCatsPass = false;
  }
}
assert('All 11 categories accepted', allCatsPass);

// Test 7: Provider init with no key
console.log('Test 7: Provider initializes with no API key (warns but does not crash)');
try {
  const origKey = process.env.NEBIUS_API_KEY;
  delete process.env.NEBIUS_API_KEY;
  const provider = new NebiusProvider();
  assert('Provider created without crash', !!provider);
  if (origKey) process.env.NEBIUS_API_KEY = origKey;
} catch {
  assert('Provider created without crash', false);
}

console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);
process.exit(failed > 0 ? 1 : 0);
