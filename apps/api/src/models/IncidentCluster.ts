import mongoose, { Schema } from 'mongoose';
import { IIncidentCluster } from '../types';

const incidentClusterSchema = new Schema<IIncidentCluster>({
  primaryCategory: {
    type: String,
    required: true,
  },
  status: {
    type: String,
    enum: ['Open', 'Merged', 'Resolved'],
    default: 'Open'
  },
  location: {
    lat: {
      type: Number,
      required: true,
    },
    long: {
      type: Number,
      required: true,
    }
  },
  reports: [{
    type: Schema.Types.ObjectId,
    ref: 'Report'
  }],
  resolutionNotes: {
    type: String,
  },
  priorityScore: {
    type: Number,
    min: 0,
    max: 100,
  },
  priorityLevel: {
    type: String,
    enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']
  },
  priorityFactors: {
    type: Schema.Types.Mixed
  }
}, {
  timestamps: true
});

// Geospatial indexing
incidentClusterSchema.index({ 'location.lat': 1, 'location.long': 1 });
incidentClusterSchema.index({ status: 1 });
incidentClusterSchema.index({ primaryCategory: 1 });

export default mongoose.model<IIncidentCluster>('IncidentCluster', incidentClusterSchema);
