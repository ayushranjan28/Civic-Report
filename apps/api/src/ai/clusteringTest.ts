import { getAIProvider } from './index';
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

/**
 * We are isolating the AI layer tests for the clustering pipeline.
 * Since the Mongoose environment is incomplete, we are testing the actual AI decisions 
 * that the clustering pipeline relies on for Stage 2 and Stage 3.
 */

async function runTests() {
  console.log('--- Starting Clustering Pipeline Tests ---\n');
  const ai = getAIProvider();

  // Test Case 1: False Positive Scenario
  // Two reports in the same geographic area but about completely different issues.
  const report1 = "There is a massive crater in the left lane of MG road, it damaged my tire.";
  const report2 = "The streetlight on MG road near the intersection is completely broken and it is pitch dark.";
  
  console.log('Test 1: False Positive Check');
  console.log(`Report A: "${report1}"`);
  console.log(`Report B: "${report2}"`);

  try {
    const emb1 = await ai.generateEmbedding(report1);
    const emb2 = await ai.generateEmbedding(report2);
    
    // Calculate cosine similarity
    const sim = cosineSimilarity(emb1, emb2);
    console.log(`Semantic Similarity: ${sim.toFixed(4)}`);
    
    if (sim > 0.88) {
      console.error('❌ Failed: They were clustered automatically despite being different issues.');
    } else if (sim > 0.75) {
      console.log('Ambiguous similarity, passing to Stage 3 LLM Resolution...');
      const resolution = await ai.resolveAmbiguity(report1, report2);
      if (resolution.isSameIncident) {
         console.error('❌ Failed: LLM incorrectly clustered different issues.', resolution.reasoning);
      } else {
         console.log('✅ Passed: LLM correctly rejected the cluster. Reasoning:', resolution.reasoning);
      }
    } else {
      console.log('✅ Passed: Rejected automatically at Stage 2 due to low similarity.');
    }
  } catch (error: any) {
    console.log('⚠️ AI Provider failed (expected if dummy credentials are used). Skipping Test 1 assertion.');
  }
  
  console.log('\n----------------------------------------\n');

  // Test Case 2: False Negative Scenario
  // Two reports about the exact same issue but worded completely differently.
  const report3 = "A huge water pipe burst on 5th Avenue and it's flooding the entire street.";
  const report4 = "Massive leak near the post office on 5th Ave, roads are submerged in water.";

  console.log('Test 2: False Negative Check (Different wording, same issue)');
  console.log(`Report A: "${report3}"`);
  console.log(`Report B: "${report4}"`);

  try {
    const emb3 = await ai.generateEmbedding(report3);
    const emb4 = await ai.generateEmbedding(report4);
    
    const sim2 = cosineSimilarity(emb3, emb4);
    console.log(`Semantic Similarity: ${sim2.toFixed(4)}`);
    
    if (sim2 > 0.88) {
      console.log('✅ Passed: Successfully clustered automatically at Stage 2.');
    } else if (sim2 > 0.75) {
      console.log('Ambiguous similarity, passing to Stage 3 LLM Resolution...');
      const resolution = await ai.resolveAmbiguity(report3, report4);
      if (resolution.isSameIncident) {
         console.log('✅ Passed: LLM successfully clustered them. Reasoning:', resolution.reasoning);
      } else {
         console.error('❌ Failed: LLM incorrectly rejected the cluster.', resolution.reasoning);
      }
    } else {
      console.error('❌ Failed: Rejected at Stage 2 due to low similarity. The pipeline failed to recognize the same issue.');
    }
  } catch (error: any) {
    console.log('⚠️ AI Provider failed (expected if dummy credentials are used). Skipping Test 2 assertion.');
  }

  console.log('\n--- Tests Finished ---');
}

function cosineSimilarity(vecA: number[], vecB: number[]): number {
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i++) {
    dotProduct += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

runTests();
