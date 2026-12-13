import mongoose from 'mongoose'

const projectSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 1, maxlength: 100 },
  description: { type: String, trim: true, maxlength: 500, default: '' },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  repositoryName: { type: String, trim: true, maxlength: 200 },
}, { timestamps: true })

projectSchema.index({ owner: 1, name: 1 })

export default mongoose.model('Project', projectSchema)
