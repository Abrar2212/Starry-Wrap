import { Router } from 'express';
import { pool } from '../../infrastructure/database/postgres.js';
export const healthRouter = Router();
healthRouter.get('/', (_req, res) => {
    res.json({ status: 'ok', service: 'starry-wrap-api' });
});
healthRouter.get('/db', async (_req, res, next) => {
    try {
        await pool.query('SELECT 1');
        res.json({ status: 'ok', database: 'connected' });
    }
    catch (error) {
        next(error);
    }
});
