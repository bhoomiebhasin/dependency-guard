import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import User from '../models/User.js'
import { clearAuthCookie, cookieOptions } from '../middleware/requireAuth.js'

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const isRequestBody = (body) => body !== null && typeof body === 'object' && !Array.isArray(body)

function createSession(user, res) {
  const token = jwt.sign({ userId: user._id.toString() }, process.env.JWT_SECRET, { expiresIn: '7d' })
  res.cookie('dependencyguard_token', token, cookieOptions())
}

function publicUser(user) {
  return { id: user._id, name: user.name, email: user.email }
}

export async function register(req, res) {
  if (!isRequestBody(req.body)) return res.status(400).json({ message: 'Request body must be a JSON object.' })
  const name = typeof req.body.name === 'string' ? req.body.name.trim() : ''
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : ''
  const password = req.body.password

  if (name.length < 2 || name.length > 80) return res.status(400).json({ message: 'Name must be between 2 and 80 characters.' })
  if (!emailPattern.test(email) || email.length > 254) return res.status(400).json({ message: 'Enter a valid email address.' })
  if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) {
    return res.status(400).json({ message: 'Password must be at least 8 characters and no more than 72 UTF-8 bytes.' })
  }

  try {
    const existingUser = await User.findOne({ email })
    if (existingUser) return res.status(409).json({ message: 'An account with this email already exists.' })

    const hashedPassword = await bcrypt.hash(password, 12)
    const user = await User.create({ name, email, password: hashedPassword })
    createSession(user, res)
    return res.status(201).json({ user: publicUser(user) })
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'An account with this email already exists.' })
    if (error.name === 'ValidationError') return res.status(400).json({ message: 'Please check the submitted account details.' })
    return res.status(500).json({ message: 'Unable to create account right now.' })
  }
}

export async function login(req, res) {
  if (!isRequestBody(req.body)) return res.status(400).json({ message: 'Request body must be a JSON object.' })
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : ''
  const password = req.body.password
  if (!emailPattern.test(email) || typeof password !== 'string' || password.length === 0 || Buffer.byteLength(password, 'utf8') > 72) {
    return res.status(400).json({ message: 'Enter a valid email and a password no longer than 72 UTF-8 bytes.' })
  }

  try {
    const user = await User.findOne({ email }).select('+password')
    const passwordMatches = user && await bcrypt.compare(password, user.password)
    if (!passwordMatches) return res.status(401).json({ message: 'Email or password is incorrect.' })
    createSession(user, res)
    return res.status(200).json({ user: publicUser(user) })
  } catch {
    return res.status(500).json({ message: 'Unable to log in right now.' })
  }
}

export async function profile(req, res) {
  try {
    const user = await User.findById(req.userId)
    if (!user) return res.status(401).json({ message: 'Account no longer exists.' })
    return res.status(200).json({ user: publicUser(user) })
  } catch {
    return res.status(500).json({ message: 'Unable to load profile right now.' })
  }
}

export function logout(_req, res) {
  clearAuthCookie(res)
  return res.status(200).json({ message: 'Logged out.' })
}
