import dotenv from 'dotenv';
dotenv.config();

async function testNebius() {
  const apiKey = process.env.NEBIUS_API_KEY;
  const baseUrl = process.env.NEBIUS_BASE_URL || 'https://api.studio.nebius.ai/v1/';
  const model = process.env.NEBIUS_MODEL || 'moonshot-v1-8k';

  if (!apiKey) {
    console.error("FAIL: NEBIUS_API_KEY not found in env.");
    return;
  }

  console.log("Using model:", model);
  console.log("Using baseUrl:", baseUrl);

  try {
    const response = await fetch(`${baseUrl}models`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${apiKey}`
      }
    });

    if (!response.ok) {
      const err = await response.text();
      console.error(`FAIL: API responded with status ${response.status} - ${err}`);
      return;
    }

    const data = await response.json();
    console.log("SUCCESS! Available models:");
    data.data.forEach((m: any) => console.log(m.id));
  } catch (err: any) {
    console.error("FAIL: Network error:", err.message);
  }
}

testNebius();
