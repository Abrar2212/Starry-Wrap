import pg from 'pg';
import { env } from '../../config/env.js';
const { Pool } = pg;
let poolInstance = null;
export function getPool() {
    if (!poolInstance) {
        poolInstance = new Pool({
            connectionString: env.databaseUrl,
            ssl: {
                rejectUnauthorized: false,
            },
        });
    }
    return poolInstance;
}
export const pool = new Proxy({}, {
    get(_target, prop) {
        const p = getPool();
        const val = p[prop];
        if (typeof val === 'function') {
            return val.bind(p);
        }
        return val;
    },
});
export async function pingDatabase() {
    await pool.query('SELECT 1');
}
