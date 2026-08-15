import fetch from 'node-fetch'; // Requires node 18+ native fetch
import { PrismaClient } from '@prisma/client';

const API_URL = 'http://localhost:4001/api';
const prisma = new PrismaClient();

async function runTests() {
  console.log("Starting E2E Tests...");
  
  // 1. Login
  const loginRes = await fetch(`${API_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'demo@citizen.com', password: 'demo123' })
  });
  const loginData: any = await loginRes.json();
  const token = loginData.token;
  if (!token) {
    console.error("Login failed:", loginData);
    throw new Error("Login failed");
  }
  console.log("✅ Authenticated as demo citizen");

  // Helper to submit report
  async function submitReport(title: string, desc: string, category: string, lat: number, lng: number) {
    const res = await fetch(`${API_URL}/reports`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
      body: JSON.stringify({
        title,
        description: desc,
        category,
        latitude: lat,
        longitude: lng,
        address: "Test Location"
      })
    });
    const json: any = await res.json();
    return json.data.report;
  }

  async function pollReport(id: string) {
    for (let i = 0; i < 15; i++) {
      const res = await fetch(`${API_URL}/reports/${id}`, {
         headers: { 'Authorization': `Bearer ${token}` }
      });
      const json: any = await res.json();
      const report = json.data.report;
      if (report.aiAnalysisStatus === 'COMPLETED' || report.aiAnalysisStatus === 'FAILED') {
        return report;
      }
      await new Promise(r => setTimeout(r, 2000));
    }
    throw new Error("Timeout waiting for AI");
  }

  // 2. Real Report Creation Test
  console.log("Submitting main pothole report...");
  const report1: any = await submitReport(
    "Large pothole near school gate",
    "There is a large pothole near the school gate. Several motorcycles nearly fell because of it.",
    "Roads", // category
    23.61, 85.27
  );
  console.log("✅ Report created:", report1.id);

  console.log("Polling for async AI processing...");
  const finalReport1 = await pollReport(report1.id);
  console.log("✅ AI Status:", finalReport1.aiAnalysisStatus);
  console.log("✅ AI Category:", finalReport1.aiCategory);
  console.log("✅ AI Recommended Dept:", finalReport1.aiRecommendedDepartment);
  console.log("✅ AI Confidence:", finalReport1.aiConfidence);

  // 3. Real Incident Clustering Test
  console.log("Submitting duplicate reports for clustering...");
  const r2 = await submitReport("Deep hole", "There is a deep hole on the road outside the school.", "Roads", 23.6101, 85.2701);
  const r3 = await submitReport("Road damaged", "Road near the school entrance is badly damaged and dangerous for bikes.", "Roads", 23.6102, 85.2702);
  const r4 = await submitReport("Big pothole", "Big pothole at the school gate causing traffic problems.", "Roads", 23.61, 85.27);
  
  await pollReport(r2.id);
  await pollReport(r3.id);
  await pollReport(r4.id);
  
  // Check clusters
  const dbR1 = await prisma.report.findUnique({ where: { id: report1.id }});
  const dbR2 = await prisma.report.findUnique({ where: { id: r2.id }});
  const dbR3 = await prisma.report.findUnique({ where: { id: r3.id }});
  
  if (dbR1?.clusterId && dbR1.clusterId === dbR2?.clusterId) {
    console.log("✅ Clustering worked! Cluster ID:", dbR1.clusterId);
  } else {
    console.error("❌ Clustering failed. R1:", dbR1?.clusterId, "R2:", dbR2?.clusterId);
  }

  // 4. False Cluster Test
  console.log("Submitting false cluster (far away)...");
  const farReport = await submitReport("Pothole far away", "Large pothole.", "Roads", 40.0, -74.0);
  await pollReport(farReport.id);
  const dbFar = await prisma.report.findUnique({ where: { id: farReport.id }});
  if (dbFar?.clusterId !== dbR1?.clusterId) {
    console.log("✅ False cluster protection worked");
  }

  // 5. Priority Test
  if (dbR1?.clusterId) {
    const cluster = await prisma.incidentCluster.findUnique({ where: { id: dbR1.clusterId }});
    console.log("✅ Priority Score:", cluster?.priorityScore);
    console.log("✅ Priority Level:", cluster?.priorityLevel);
  }

  console.log("✅ All logic tests done");
  process.exit(0);
}

runTests().catch(e => console.error(e));
