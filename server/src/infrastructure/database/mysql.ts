import mysql from 'mysql2/promise'
import { env } from '../../config/env.js'

let poolInstance: mysql.Pool | null = null

export function getPool(): mysql.Pool {
  if (!poolInstance) {
poolInstance = mysql.createPool({
  host: env.dbHost,
  port: env.dbPort,
  user: env.dbUser,
  password: env.dbPassword,
  database: env.dbName,

  waitForConnections: true,
  connectionLimit: 10,
  namedPlaceholders: true,

  ssl: {
    rejectUnauthorized: false,
  },
})
  }
  return poolInstance
}

export const pool = new Proxy({} as mysql.Pool, {
  get(_target, prop) {
    const p = getPool() as any
    const val = p[prop]
    if (typeof val === 'function') {
      return val.bind(p)
    }
    return val
  },
})

export async function pingDatabase() {
  await pool.query('SELECT 1')
}