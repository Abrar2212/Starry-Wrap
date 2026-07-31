import pg from 'pg'
import { env } from '../../config/env.js'

const { Pool } = pg

let poolInstance: pg.Pool | null = null

export function getPool(): pg.Pool {
  if (!poolInstance) {
    poolInstance = new Pool({
      connectionString: env.databaseUrl,
      ssl: {
        rejectUnauthorized: false,
      },
    })
  }
  return poolInstance
}

export const pool = new Proxy({} as pg.Pool, {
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
