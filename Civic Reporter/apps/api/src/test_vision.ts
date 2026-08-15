import { PrismaClient } from '@prisma/client';
import { processVisionAI } from './ai/vision/visionService';
import { evidenceFusion } from './ai/fusionService';

const prisma = new PrismaClient();

async function runVisionTest() {
  console.log("=== STARTING VISION AI E2E TEST ===");
  const citizen = await prisma.user.findFirst({ where: { role: 'CITIZEN' } });
  if (!citizen) throw new Error('No citizen found in DB');

  // Create a mock report for a pothole
  const mockReport = await prisma.report.create({
    data: {
      citizenId: citizen.id,
      title: 'Pothole Test',
      description: 'Huge pothole on Main St, very dangerous for cars.',
      category: 'Roads',
      latitude: 0,
      longitude: 0,
      aiCategory: 'POTHOLE',
      aiSeverity: 'High',
      aiAnalysisStatus: 'COMPLETED',
      status: 'SUBMITTED',
      mediaUrl: 'https://images.unsplash.com/photo-1515162816999-a0c47dc192f7?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80'
    }
  });

  console.log(`✅ Created mock report: ${mockReport.id}`);

  try {
    // Run Vision AI
    console.log("   Running processVisionAI...");
    await processVisionAI(mockReport.id, mockReport.mediaUrl!);

    const vResult = await prisma.reportVisionAnalysis.findUnique({
      where: { reportId: mockReport.id }
    });

    if (!vResult || vResult.status !== 'COMPLETED') {
      throw new Error(`Vision AI failed or didn't complete. Status: ${vResult?.status} Error: ${vResult?.errorMessage}`);
    }

    console.log("✅ Vision processing successful.");
    console.log("   Detections:", JSON.stringify(vResult.detections, null, 2));

    // Run Evidence Fusion
    console.log("   Running evidenceFusion...");
    await evidenceFusion(mockReport.id);

    const fResult = await prisma.report.findUnique({
      where: { id: mockReport.id }
    });

    console.log("✅ Evidence fusion successful.");
    console.log(`   Final Category: ${fResult?.finalCategory}`);
    console.log(`   Conflict: ${fResult?.fusionConflict}`);
    console.log(`   Reasoning: ${fResult?.fusionReasoning}`);

  } catch (err: any) {
    console.error("❌ Vision AI Test Failed:", err.message);
  } finally {
    // Cleanup
    await prisma.reportVisionAnalysis.deleteMany({ where: { reportId: mockReport.id } });
    await prisma.report.delete({ where: { id: mockReport.id } });
    await prisma.$disconnect();
  }
}

runVisionTest();
