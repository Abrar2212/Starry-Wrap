import cookieParser from 'cookie-parser';
import compression from 'compression';
import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import fs from 'node:fs';
import path from 'node:path';
import { apiRouter } from './interfaces/routes/index.js';
import { healthRouter } from './interfaces/routes/health.js';
import { errorHandler } from './interfaces/middlewares/error-handler.js';
import { env } from './config/env.js';
dotenv.config();
export function createApp() {
    const app = express();
    app.set('trust proxy', 1);
    app.use(compression());
    app.use(helmet());
    const allowedOrigins = (env.clientUrl || 'http://localhost:5173')
        .split(',')
        .map((url) => url.trim().replace(/\/$/, ''));
    app.use(cors({
        origin: (origin, callback) => {
            if (!origin)
                return callback(null, true);
            const cleanOrigin = origin.replace(/\/$/, '');
            if (allowedOrigins.includes(cleanOrigin) || allowedOrigins.includes('*')) {
                return callback(null, true);
            }
            // Fallback for subdomains on render or vercel
            if (cleanOrigin.endsWith('.onrender.com') || cleanOrigin.endsWith('.vercel.app')) {
                return callback(null, true);
            }
            return callback(null, true);
        },
        credentials: true,
    }));
    app.use(cookieParser());
    app.use(express.json({ limit: '50mb' }));
    app.use(express.urlencoded({ extended: true, limit: '50mb' }));
    app.use(morgan('dev'));
    const uploadDirectories = [
        path.resolve(process.cwd(), env.uploadDir),
        path.resolve(process.cwd(), 'uploads'),
        path.resolve(process.cwd(), 'server/uploads'),
        path.resolve(process.cwd(), '../uploads'),
    ];
    uploadDirectories.forEach((dir) => {
        if (fs.existsSync(dir)) {
            app.use('/uploads', express.static(dir));
        }
    });
    app.use('/health', healthRouter);
    app.use('/api', apiRouter);
    const clientDistPath = path.join(process.cwd(), '../client/dist');
    const localClientDistPath = path.join(process.cwd(), 'client/dist');
    const distPath = fs.existsSync(clientDistPath) ? clientDistPath : fs.existsSync(localClientDistPath) ? localClientDistPath : null;
    if (distPath) {
        app.use(express.static(distPath));
        app.get('*', (req, res, next) => {
            if (req.path.startsWith('/api') || req.path.startsWith('/uploads') || req.path.startsWith('/health')) {
                return next();
            }
            res.sendFile(path.join(distPath, 'index.html'));
        });
    }
    else {
        app.use((_req, res) => {
            res.status(404).json({ message: 'Route not found' });
        });
    }
    app.use(errorHandler);
    return app;
}
