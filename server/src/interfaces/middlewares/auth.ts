import type { Request, Response, NextFunction } from 'express'
import jwt from 'jsonwebtoken'
import { AppError } from '../../shared/errors/AppError.js'

export type AuthenticatedRequest = Request & {
  user?: {
    id: string
    name: string
    email: string
    role: string
  }
}

const JWT_SECRET = process.env.JWT_ACCESS_SECRET || process.env.JWT_SECRET || 'starry-wrap-access-secret-key-2026'

export function requireAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(new AppError('Authentication required. Please log in.', 401))
  }

  const token = authHeader.split(' ')[1]
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as { id: string; name: string; email: string; role: string }
    req.user = decoded
    next()
  } catch {
    next(new AppError('Access token expired or invalid', 401))
  }
}
