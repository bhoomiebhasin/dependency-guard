import jwt from 'jsonwebtoken'

export default function requireAuth(req, res, next) {
  const token = req.cookies?.dependencyguard_token
  if (!token) return res.status(401).json({ message: 'Authentication required.' })

  try {
    req.userId = jwt.verify(token, process.env.JWT_SECRET).userId
    next()
  } catch {
    clearAuthCookie(res)
    return res.status(401).json({ message: 'Session expired. Please log in again.' })
  }
}

export function cookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  }
}

export function clearAuthCookie(res) {
  const { maxAge, expires, ...options } = cookieOptions()
  res.clearCookie('dependencyguard_token', options)
}
