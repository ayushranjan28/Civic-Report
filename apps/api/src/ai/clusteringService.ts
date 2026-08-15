import Report from '../models/Report';
import IncidentCluster from '../models/IncidentCluster';
import { getAIProvider } from './index';
import { IReport } from '../types';

// Utility for cosine similarity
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

export const clusterReport = async (reportId: string): Promise<void> => {
  try {
    const report = await Report.findById(reportId);
    if (!report) return;

    const ai = getAIProvider();

    let embedding: number[] = [];
    try {
      embedding = await ai.generateEmbedding(report.description);
      report.embedding = embedding;
      await report.save();
    } catch (e) {
      console.warn('Failed to generate embedding, skipping clustering.', e);
      return;
    }

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const radiusKm = 0.2;
    const candidateClusters = await IncidentCluster.find({
      primaryCategory: report.category,
      status: 'Open',
      createdAt: { $gte: sevenDaysAgo },
      'location.lat': {
        $gte: report.location.lat - (radiusKm / 111),
        $lte: report.location.lat + (radiusKm / 111)
      },
      'location.long': {
        $gte: report.location.long - (radiusKm / (111 * Math.cos(report.location.lat * Math.PI / 180))),
        $lte: report.location.long + (radiusKm / (111 * Math.cos(report.location.lat * Math.PI / 180)))
      }
    }).populate<{reports: IReport[]}>('reports');

    let bestClusterId: any = null;
    let maxSimilarity = 0;
    let clusteringReason = '';

    for (const cluster of candidateClusters) {
      let highestSimilarityInCluster = 0;

      for (const existingReport of cluster.reports) {
        if (existingReport.embedding && existingReport.embedding.length > 0) {
          const sim = cosineSimilarity(embedding, existingReport.embedding);
          if (sim > highestSimilarityInCluster) {
            highestSimilarityInCluster = sim;
          }
        }
      }

      if (highestSimilarityInCluster > maxSimilarity) {
        maxSimilarity = highestSimilarityInCluster;
        bestClusterId = cluster._id;
      }
    }

    let resolvedClusterId = null;

    if (bestClusterId && maxSimilarity > 0.88) {
      resolvedClusterId = bestClusterId;
      clusteringReason = 'Stage 2: High semantic similarity';
    } else if (bestClusterId && maxSimilarity > 0.75) {
      const bestCluster = candidateClusters.find(c => c._id.toString() === bestClusterId.toString());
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
            clusteringReason = 'Stage 3: LLM Resolved (' + resolution.reasoning + ')';
          }
        } catch (e) {
          console.warn('LLM resolution failed.');
        }
      }
    }

    if (resolvedClusterId) {
      const clusterToUpdate = await IncidentCluster.findById(resolvedClusterId);
      if (clusterToUpdate) {
        clusterToUpdate.reports.push(report._id as any);
        await clusterToUpdate.save();

        report.clusterId = clusterToUpdate._id as any;
        report.similarityScore = maxSimilarity;
        report.clusteringReason = clusteringReason;
        await report.save();
        console.log(`[Clustering] Attached report ${reportId} to cluster ${clusterToUpdate._id}`);
      }
    } else {
      const newCluster = new IncidentCluster({
        primaryCategory: report.category,
        location: { lat: report.location.lat, long: report.location.long },
        reports: [report._id],
        status: 'Open'
      });
      await newCluster.save();

      report.clusterId = newCluster._id as any;
      report.similarityScore = 1.0;
      report.clusteringReason = 'Stage 1: No candidates found (New Incident)';
      await report.save();
      console.log(`[Clustering] Created new cluster ${newCluster._id} for report ${reportId}`);
    }
  } catch (error) {
    console.error(`[Clustering Error] Failed to process report ${reportId}:`, error);
  }
};
