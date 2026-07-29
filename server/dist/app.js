import cookieParser from 'cookie-parser';
import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import path from 'node:path';
import { apiRouter } from './interfaces/routes/index.js';
import { healthRouter } from './interfaces/routes/health.js';
import { errorHandler } from './interfaces/middlewares/error-handler.js';
import { env } from './config/env.js';
dotenv.config();
export function createApp() {
    const app = express();
    app.use(helmet());
    app.use(cors({ origin: env.clientUrl, credentials: true }));
    app.use(cookieParser());
    app.use(express.json({ limit: '50mb' }));
    app.use(express.urlencoded({ extended: true, limit: '50mb' }));
    app.use(morgan('dev'));
    app.use('/uploads', express.static(path.join(process.cwd(), env.uploadDir)));
    app.use('/health', healthRouter);
    app.use('/api', apiRouter);
    app.use((_req, res) => {
        res.status(404).json({ message: 'Route not found' });
    });
    app.use(errorHandler);
    return app;
}
