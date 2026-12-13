import mongoose from 'mongoose'

export default async function connectDB() {
  const { MONGODB_URI } = process.env

  if (!MONGODB_URI) {
    throw new Error('MONGODB_URI is not set. Add it to server/.env before starting the API.')
  }

  mongoose.connection.on('disconnected', () => {
    console.warn('MongoDB disconnected.')
  })

  await mongoose.connect(MONGODB_URI)
  console.log(`MongoDB connected: ${mongoose.connection.host}/${mongoose.connection.name}`)
  return mongoose.connection
}
