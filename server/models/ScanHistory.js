import mongoose from 'mongoose'

const scanHistorySchema = new mongoose.Schema({
  projectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
  totalDependencies: { type: Number, required: true, min: 0, default: 0 },
  outdatedCount: { type: Number, required: true, min: 0, default: 0 },
  vulnerabilityCount: { type: Number, required: true, min: 0, default: 0 },
  healthScore: { type: Number, required: true, min: 0, max: 100, default: 100 },
  scanDate: { type: Date, required: true, default: Date.now },
  scanStatus: { type: String, enum: ['completed', 'failed', 'in-progress'], required: true, default: 'completed' },
  vulnerabilityScanStatus: { type: String, enum: ['not-run', 'completed', 'partial', 'failed', 'insufficient-version'], default: 'not-run' },
}, { timestamps: true })

scanHistorySchema.index({ projectId: 1, scanDate: -1 })

export default mongoose.model('ScanHistory', scanHistorySchema)
