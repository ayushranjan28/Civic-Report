import 'dotenv/config';
import { weatherService } from './external/weather';

async function runWeatherE2E() {
  console.log('--- CIVICFLOW WEATHER INTEGRATION E2E TEST ---');

  try {
    const LAT = 23.02; // Ahmedabad
    const LNG = 72.57;

    console.log(`\n[1] Fetching live weather for (${LAT}, ${LNG})...`);
    const t0 = Date.now();
    const context = await weatherService.getContext(LAT, LNG);
    const t1 = Date.now();

    if (!context) {
      throw new Error('Weather context returned null. Provider might be down.');
    }

    console.log(`✅ Success in ${t1 - t0}ms`);
    console.log(`Condition:   ${context.weatherCondition}`);
    console.log(`Temperature: ${context.temperature}°C`);
    console.log(`Wind:        ${context.windSpeed} km/h`);
    console.log(`Precip Prob: ${context.precipitationProbability}%`);
    console.log(`Risk Signal: ${context.riskSignal} ${context.riskReason ? `(${context.riskReason})` : ''}`);
    console.log(`Source:      ${context.source}`);

    console.log(`\n[2] Testing spatial cache hit...`);
    const LAT_NEAR = 23.024; // Truncates to same 2-decimal bucket
    const LNG_NEAR = 72.571;
    
    console.log(`Fetching for nearby location (${LAT_NEAR}, ${LNG_NEAR})...`);
    const t2 = Date.now();
    const cachedContext = await weatherService.getContext(LAT_NEAR, LNG_NEAR);
    const t3 = Date.now();

    if (!cachedContext) {
      throw new Error('Cached context returned null.');
    }

    if (!cachedContext.source.includes('Cached')) {
      throw new Error(`Cache missed! Source was: ${cachedContext.source}`);
    }

    console.log(`✅ Cache hit in ${t3 - t2}ms`);
    console.log(`Source:      ${cachedContext.source}`);

    console.log('\n============================================================');
    console.log('WEATHER E2E TEST: PASS ✅');
    console.log('============================================================\n');

  } catch (error: any) {
    console.error('\n❌ WEATHER E2E TEST FAILED:', error.message);
    process.exit(1);
  }
}

runWeatherE2E();
