import { getAIProvider } from './index';
import { complaintExtractionSchema } from './schemas/complaint';
import { COMPLAINT_EXTRACTION_SYSTEM_PROMPT } from './prompts/complaint';
import * as dotenv from 'dotenv';
import * as path from 'path';

// Load environment variables for local testing
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const testText = "There is a massive pothole on MG Road near the metro station causing huge traffic jams and a couple of two-wheelers have skidded here. It needs to be fixed immediately!";

async function runTest() {
  console.log('Testing Civic Complaint Extraction...');
  console.log(`Input Text: "${testText}"\n`);
  
  const ai = getAIProvider();
  
  try {
    const result = await ai.generateStructuredOutput(
      testText,
      complaintExtractionSchema,
      COMPLAINT_EXTRACTION_SYSTEM_PROMPT
    );
    console.log('--- Extracted Data ---');
    console.log(JSON.stringify(result, null, 2));
    console.log('\n✅ Test passed successfully.');
  } catch (error) {
    console.error('❌ Test failed:', error);
  }
}

runTest();
