-- CreateEnum "AiStatus"
CREATE TYPE "AiStatus" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED');

-- CreateEnum "ClusterStatus"
CREATE TYPE "ClusterStatus" AS ENUM ('OPEN', 'MERGED', 'RESOLVED');

-- CreateEnum "PriorityLevel"
CREATE TYPE "PriorityLevel" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');

-- CreateTable "IncidentCluster"
CREATE TABLE "IncidentCluster" (
    "id" TEXT NOT NULL,
    "primaryCategory" TEXT NOT NULL,
    "status" "ClusterStatus" NOT NULL DEFAULT 'OPEN',
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "priorityScore" INTEGER,
    "priorityLevel" "PriorityLevel",
    "priorityFactors" JSONB,
    "priorityCalculatedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "IncidentCluster_pkey" PRIMARY KEY ("id")
);

-- AlterTable "Report" - Add AI analysis fields
ALTER TABLE "Report" ADD COLUMN "aiCategory" TEXT;
ALTER TABLE "Report" ADD COLUMN "aiSeverity" TEXT;
ALTER TABLE "Report" ADD COLUMN "aiConfidence" DOUBLE PRECISION;
ALTER TABLE "Report" ADD COLUMN "aiKeywords" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "Report" ADD COLUMN "aiEntities" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "Report" ADD COLUMN "aiRecommendedDepartment" TEXT;
ALTER TABLE "Report" ADD COLUMN "aiReasoning" TEXT;
ALTER TABLE "Report" ADD COLUMN "aiAnalysisStatus" "AiStatus" NOT NULL DEFAULT 'PENDING';
ALTER TABLE "Report" ADD COLUMN "aiModel" TEXT;
ALTER TABLE "Report" ADD COLUMN "aiProcessedAt" TIMESTAMP(3);

-- AlterTable "Report" - Add clustering fields
ALTER TABLE "Report" ADD COLUMN "clusterId" TEXT;
ALTER TABLE "Report" ADD COLUMN "similarityScore" DOUBLE PRECISION;
ALTER TABLE "Report" ADD COLUMN "clusteringReason" TEXT;
ALTER TABLE "Report" ADD COLUMN "embedding" DOUBLE PRECISION[] DEFAULT ARRAY[]::DOUBLE PRECISION[];

-- AddForeignKey
ALTER TABLE "Report" ADD CONSTRAINT "Report_clusterId_fkey" FOREIGN KEY ("clusterId") REFERENCES "IncidentCluster"("id") ON DELETE SET NULL ON UPDATE CASCADE;
