import 'dotenv/config';
import prisma from './utils/prisma';
import { predictionService } from './prediction';

async function run() {
  console.log('--- E2E TEST: CivicRiskPrediction Engine ---');
  
  // Create mock data
  const lat = 23.61;
  const lng = 85.27;

  // Cleanup old clusters
  await prisma.incidentCluster.deleteMany({
    where: { latitude: lat, longitude: lng }
  });

  console.log('1. Generating prediction with NO historical data...');
  const pred1 = await predictionService.generatePrediction(lat, lng, 'WATERLOGGING_RISK');
  console.log(`=> Status: ${pred1.status}, RiskScore: ${pred1.riskScore}, Level: ${pred1.riskLevel}, Factors: ${pred1.contributingFactors}`);

  console.log('2. Inserting dense historical data...');
  await prisma.incidentCluster.createMany({
    data: [
      { primaryCategory: 'WATERLOGGING', latitude: lat, longitude: lng, status: 'OPEN' },
      { primaryCategory: 'WATERLOGGING', latitude: lat + 0.001, longitude: lng, status: 'OPEN' },
      { primaryCategory: 'WATERLOGGING', latitude: lat - 0.001, longitude: lng, status: 'OPEN' }
    ]
  });

  // Adding reports to the first cluster to simulate recurrence
  const firstCluster = await prisma.incidentCluster.findFirst({ where: { latitude: lat } });
  if (firstCluster) {
    for (let i = 0; i < 6; i++) {
        // We bypass the full report creation and just simulate the count for prediction
        // Wait, the prediction service relies on _count.reports
        // We need to attach dummy reports to it
        await prisma.report.create({
            data: {
                citizenId: (await prisma.user.findFirst({ where: { role: 'CITIZEN' } }))?.id || 'demo-citizen',
                title: 'Dummy',
                description: 'Dummy',
                category: 'WATERLOGGING',
                latitude: lat,
                longitude: lng,
                clusterId: firstCluster.id
            }
        });
    }
  }

  console.log('3. Generating prediction WITH historical density...');
  const pred2 = await predictionService.generatePrediction(lat, lng, 'WATERLOGGING_RISK');
  console.log(`=> Status: ${pred2.status}, RiskScore: ${pred2.riskScore}, Level: ${pred2.riskLevel}, Factors: ${pred2.contributingFactors}`);

  console.log('E2E Complete.');
}

run()
  .then(async () => {
    await prisma.$disconnect();
    process.exit(0);
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
