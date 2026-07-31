import 'dotenv/config';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { pingDatabase, pool } from './infrastructure/database/postgres.js';
import { initializeDatabase } from './infrastructure/database/schema.js';
console.log("Backend version: SMTP Debug v2");
async function main() {
    const app = createApp();
    const server = app.listen(env.port, '0.0.0.0', () => {
        console.log(`Server listening on http://0.0.0.0:${env.port}`);
    });
    try {
        await initializeDatabase();
        await pingDatabase();
        console.log('Database connected successfully');
        // Keep the Aiven database awake by pinging it periodically
        setInterval(async () => {
            try {
                await pingDatabase();
            }
            catch (err) {
                console.error('Keep-alive ping failed:', err);
            }
        }, 1000 * 60 * 14); // Ping every 14 minutes
    }
    catch (error) {
        console.error('Database connection error:', error);
        process.exit(1);
    }
    const shutdown = async () => {
        server.close(async () => {
            await pool.end();
            process.exit(0);
        });
    };
    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
}
void main().catch((error) => {
    console.error(error);
    process.exit(1);
});
