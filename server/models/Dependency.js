import mongoose from 'mongoose'

const dependencySchema = new mongoose.Schema({
  projectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
  packageName: { type: String, required: true, trim: true, maxlength: 214 },
  installedVersion: { type: String, required: true, trim: true },
  latestVersion: { type: String, required: true, trim: true },
  dependencyType: { type: String, enum: ['production', 'development'], required: true },
  status: { type: String, enum: ['up-to-date', 'outdated', 'vulnerable'], required: true, default: 'up-to-date' },
}, { timestamps: true })

dependencySchema.index({ projectId: 1, packageName: 1 }, { unique: true })

export default mongoose.model('Dependency', dependencySchema)
