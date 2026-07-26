import type { NextFunction, Request, Response } from 'express'
import { AppError } from '../../shared/errors/AppError.js'
import { ZodError } from 'zod'
import multer from 'multer'
import { env } from '../../config/env.js'

export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
) {
  if (error instanceof AppError) {
    return res.status(error.statusCode).json({ message: error.message })
  }

  if (error instanceof ZodError) {
    return res.status(400).json({ message: error.issues[0]?.message ?? 'Invalid request' })
  }

  if (error instanceof multer.MulterError) {
    return res.status(400).json({ message: error.message })
  }

  console.error(error)
  return res.status(500).json({ message: env.nodeEnv === 'production' ? 'Internal server error' : error instanceof Error ? error.message : 'Internal server error' })
}
