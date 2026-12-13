import jwt from 'jsonwebtoken'

export default function requireAuth(req, res, next) {
  const token = req.cookies?.dependencyguard_token
  if (!token) return res.status(401).json({ message: 'Authentication required.' })

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] })
    if (typeof payload.userId !== 'string' || !payload.userId) throw new Error('Invalid token subject.')
    req.userId = payload.userId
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
