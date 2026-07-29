import mysql from 'mysql2/promise';
import { env } from '../../config/env.js';
let poolInstance = null;
export function getPool() {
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
