import prisma from '../utils/prisma';
import { getAIProvider } from './index';

/**
 * Cosine similarity between two vectors.
 */
function cosineSimilarity(vecA: number[], vecB: number[]): number {
  let dot = 0, normA = 0, normB = 0;
  for (let i = 0; i < vecA.length; i++) {
    dot += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

/**
 * Multi-stage clustering pipeline using Prisma.
 * Stage 1: Category + geo + time filter
 * Stage 2: Semantic similarity via embeddings
 * Stage 3: LLM resolution for ambiguous matches
 *
 * Reports are NEVER deleted or merged destructively.
 */
export const clusterReport = async (reportId: string): Promise<void> => {
  try {
    const report = await prisma.report.findUnique({ where: { id: reportId } });
    if (!report) return;

    const ai = getAIProvider();

    // Generate and cache embedding
    let embedding: number[];
    try {
      embedding = await ai.generateEmbedding(report.description);
      await prisma.report.update({
        where: { id: reportId },
        data: { embedding },
      });
    } catch (e: any) {
      console.warn(`[Clustering] Embedding failed for ${reportId}, skipping: ${e.message}`);
      return;
    }

    // Stage 1: Cheap filtering — same category, nearby, within 7 days
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const radiusKm = 0.2;
    const latDelta = radiusKm / 111;
    const lngDelta = radiusKm / (111 * Math.cos(report.latitude * Math.PI / 180));

    const candidateClusters = await prisma.incidentCluster.findMany({
      where: {
        primaryCategory: report.category,
        status: 'OPEN',
        createdAt: { gte: sevenDaysAgo },
        latitude: { gte: report.latitude - latDelta, lte: report.latitude + latDelta },
        longitude: { gte: report.longitude - lngDelta, lte: report.longitude + lngDelta },
      },
      include: {
        reports: {
          select: { id: true, description: true, embedding: true },
        },
      },
    });

    // Stage 2: Semantic similarity
    let bestClusterId: string | null = null;
    let maxSimilarity = 0;
    let clusteringReason = '';

    for (const cluster of candidateClusters) {
      for (const existingReport of cluster.reports) {
        if (existingReport.embedding && existingReport.embedding.length > 0) {
          const sim = cosineSimilarity(embedding, existingReport.embedding);
          if (sim > maxSimilarity) {
            maxSimilarity = sim;
            bestClusterId = cluster.id;
          }
        }
      }
    }

    let resolvedClusterId: string | null = null;

    if (bestClusterId && maxSimilarity > 0.88) {
      resolvedClusterId = bestClusterId;
      clusteringReason = 'Stage 2: High semantic similarity';
    } else if (bestClusterId && maxSimilarity > 0.75) {
      // Stage 3: LLM resolution for ambiguous cases
      const bestCluster = candidateClusters.find(c => c.id === bestClusterId);
      if (bestCluster) {
        let representativeText = '';
        let bestSim = 0;
        for (const existingReport of bestCluster.reports) {
          if (existingReport.embedding && existingReport.embedding.length > 0) {
            const sim = cosineSimilarity(embedding, existingReport.embedding);
            if (sim > bestSim) {
              bestSim = sim;
              representativeText = existingReport.description;
            }
          }
        }

        try {
          const resolution = await ai.resolveAmbiguity(report.description, representativeText);
          if (resolution.isSameIncident) {
            resolvedClusterId = bestClusterId;
            clusteringReason = `Stage 3: LLM Resolved (${resolution.reasoning})`;
          }
        } catch (e: any) {
          console.warn(`[Clustering] LLM resolution failed: ${e.message}`);
        }
      }
    }

    if (resolvedClusterId) {
      // Attach to existing cluster
      await prisma.report.update({
        where: { id: reportId },
        data: {
          clusterId: resolvedClusterId,
          similarityScore: maxSimilarity,
          clusteringReason,
        },
      });
      console.log(`[Clustering] Attached report ${reportId} to cluster ${resolvedClusterId}`);
    } else {
      // Create new cluster
      const newCluster = await prisma.incidentCluster.create({
        data: {
          primaryCategory: report.category,
          latitude: report.latitude,
          longitude: report.longitude,
          status: 'OPEN',
          reports: { connect: { id: reportId } },
        },
      });
      await prisma.report.update({
        where: { id: reportId },
        data: {
          similarityScore: 1.0,
          clusteringReason: 'New Incident (no matching candidates)',
        },
      });
      console.log(`[Clustering] Created new cluster ${newCluster.id} for report ${reportId}`);
    }
  } catch (error: any) {
    console.error(`[Clustering Error] Report ${reportId}: ${error.message}`);
  }
};
