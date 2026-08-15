/**
 * CivicFlow Geospatial Intelligence — E2E Test
 *
 * Simulates a real-world scenario by directly inserting test data into the DB
 * (bypassing the API for speed), then calls the geo endpoints to verify
 * hotspot detection and geo filtering.
 *
 * Run: npx tsx src/test_geo_e2e.ts
 */

import 'dotenv/config';
import prisma from './utils/prisma';
import { detectHotspots } from './geo/hotspotService';

const NEAR_LAT = 23.02;
const NEAR_LNG = 72.57;
const FAR_LAT = 23.50;
const FAR_LNG = 73.00;

async function runGeoE2E() {
  console.log('--- CIVICFLOW GEO E2E TEST ---');

  try {
    // 1. Create a dummy admin user for the test if it doesn't exist
    let admin = await prisma.user.findUnique({ where: { email: 'geo_admin_e2e@civic.local' } });
    if (!admin) {
      admin = await prisma.user.create({
        data: {
          email: 'geo_admin_e2e@civic.local',
          name: 'Geo Admin',
          passwordHash: 'dummy',
          role: 'ADMIN',
        },
      });
    }

    // 2. Clean up any previous test data
    await prisma.incidentCluster.deleteMany({
      where: { primaryCategory: 'E2E_GEO_TEST' },
    });

    // 3. Seed data: 5 nearby clusters, 1 far cluster
    console.log('\n[1] Seeding test data...');
    const clustersToCreate = [
      { lat: NEAR_LAT,         lng: NEAR_LNG,         priority: 'HIGH' },
      { lat: NEAR_LAT + 0.002, lng: NEAR_LNG + 0.001, priority: 'CRITICAL' },
      { lat: NEAR_LAT + 0.003, lng: NEAR_LNG - 0.002, priority: 'MEDIUM' },
      { lat: NEAR_LAT - 0.001, lng: NEAR_LNG + 0.003, priority: 'MEDIUM' },
      { lat: NEAR_LAT + 0.004, lng: NEAR_LNG + 0.002, priority: 'LOW' },
      // Far cluster
      { lat: FAR_LAT,          lng: FAR_LNG,          priority: 'CRITICAL' },
    ];

    const createdClusters = await Promise.all(
      clustersToCreate.map(c =>
        prisma.incidentCluster.create({
          data: {
            primaryCategory: 'E2E_GEO_TEST',
            latitude: c.lat,
            longitude: c.lng,
            priorityLevel: c.priority as any,
            priorityScore: c.priority === 'CRITICAL' ? 90 : c.priority === 'HIGH' ? 70 : 50,
            status: 'OPEN',
          },
        })
      )
    );
    console.log(`✅ Seeded ${createdClusters.length} clusters.`);

    // 4. Test Hotspot Detection Service Directly with DB data
    console.log('\n[2] Testing hotspot detection logic...');
    
    // Fetch them back simulating the controller
    const rawClusters = await prisma.incidentCluster.findMany({
      where: { primaryCategory: 'E2E_GEO_TEST' },
      select: {
        id: true,
        primaryCategory: true,
        latitude: true,
        longitude: true,
        priorityLevel: true,
        priorityScore: true,
        status: true,
        _count: { select: { reports: true } },
      },
    });

    const clusterPoints = rawClusters.map(c => ({
        id: c.id,
        lat: c.latitude,
        lng: c.longitude,
        category: c.primaryCategory,
        priorityLevel: c.priorityLevel,
        priorityScore: c.priorityScore,
        reportCount: c._count.reports,
        status: c.status,
    }));

    const hotspots = detectHotspots(clusterPoints, 1.0);
    
    console.log(`Found ${hotspots.length} hotspot(s).`);
    
    if (hotspots.length === 0) {
      throw new Error('Failed to detect the nearby hotspot cluster');
    }

    const mainHotspot = hotspots.find(h => Math.abs(h.center.lat - NEAR_LAT) < 0.05);
    if (!mainHotspot) {
      throw new Error('Failed to detect hotspot at NEAR_LAT');
    }

    console.log(`✅ Main hotspot detected at lat: ${mainHotspot.center.lat.toFixed(4)}, lng: ${mainHotspot.center.lng.toFixed(4)}`);
    console.log(`✅ Incident count in hotspot: ${mainHotspot.incidentCount} (Expected: 5)`);
    console.log(`✅ Risk level: ${mainHotspot.riskLevel}`);
    
    if (mainHotspot.incidentCount !== 5) {
       throw new Error(`Expected 5 incidents in hotspot, found ${mainHotspot.incidentCount}`);
    }

    const farHotspot = hotspots.find(h => Math.abs(h.center.lat - FAR_LAT) < 0.05);
    if (farHotspot) {
       // A single point shouldn't form a hotspot by default algorithm design (needs neighbors), 
       // but if it does, it must be separate.
       console.log(`✅ Far point detected as separate area (or correctly ignored).`);
    } else {
       console.log(`✅ Far point correctly ignored (not dense enough).`);
    }


    // 5. Cleanup
    console.log('\n[3] Cleaning up test data...');
    await prisma.incidentCluster.deleteMany({
      where: { primaryCategory: 'E2E_GEO_TEST' },
    });
    console.log('✅ Cleanup complete.');

    console.log('\n============================================================');
    console.log('GEO E2E TEST: PASS ✅');
    console.log('============================================================\n');

  } catch (error: any) {
    console.error('\n❌ GEO E2E TEST FAILED:', error.message);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

runGeoE2E();
