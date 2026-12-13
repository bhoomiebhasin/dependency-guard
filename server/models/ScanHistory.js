import mongoose from 'mongoose'

const scanHistorySchema = new mongoose.Schema({
  projectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
  totalDependencies: { type: Number, required: true, min: 0, default: 0 },
  outdatedCount: { type: Number, required: true, min: 0, default: 0 },
  vulnerabilityCount: { type: Number, required: true, min: 0, default: 0 },
  healthScore: { type: Number, min: 0, max: 100, default: null },
  scanDate: { type: Date, required: true, default: Date.now },
  scanType: { type: String, enum: ['dependency-analysis', 'vulnerability-analysis'], required: true },
  scanStatus: { type: String, enum: ['completed', 'partial', 'failed', 'in-progress'], required: true, default: 'in-progress' },
  versionAnalysisStatus: { type: String, enum: ['not-run', 'completed', 'partial', 'failed'], default: 'not-run' },
  vulnerabilityScanStatus: { type: String, enum: ['not-run', 'completed', 'partial', 'failed', 'insufficient-version'], default: 'not-run' },
  failedDependencyCount: { type: Number, required: true, min: 0, default: 0 },
}, { timestamps: true })

scanHistorySchema.index({ projectId: 1, scanDate: -1 })

export default mongoose.model('ScanHistory', scanHistorySchema)
