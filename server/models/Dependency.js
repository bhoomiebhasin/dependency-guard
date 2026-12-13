import mongoose from 'mongoose'

const dependencySchema = new mongoose.Schema({
  projectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
  packageName: { type: String, required: true, trim: true, maxlength: 214 },
  // package.json contains a declared range, not proof of the installed version.
  declaredVersionRange: { type: String, trim: true, maxlength: 256 },
  installedVersion: { type: String, trim: true, default: null },
  lockfilePath: { type: String, trim: true, maxlength: 500, default: null },
  latestVersion: { type: String, trim: true, default: null },
  latestCompatibleVersion: { type: String, trim: true, default: null },
  analysisBasis: { type: String, enum: ['declared-range', 'installed-version', null], default: null },
  analyzedAt: { type: Date, default: null },
  vulnerabilityScanStatus: { type: String, enum: ['not-run', 'completed', 'failed', 'insufficient-version'], default: 'not-run' },
  vulnerabilityStatus: { type: String, enum: ['not-scanned', 'confirmed-vulnerable', 'potentially-affected', 'not-affected', 'scan-failed', 'insufficient-version'], default: 'not-scanned' },
  vulnerabilityScannedAt: { type: Date, default: null },
  dependencyType: { type: String, enum: ['production', 'development'], required: true },
  status: { type: String, enum: ['unknown', 'up-to-date', 'outdated', 'update-available', 'invalid-version', 'unable-to-retrieve', 'vulnerable'], required: true, default: 'unknown' },
}, { timestamps: true })

dependencySchema.index({ projectId: 1, packageName: 1, installedVersion: 1, dependencyType: 1 }, { unique: true })

export default mongoose.model('Dependency', dependencySchema)
