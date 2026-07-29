import dotenv from 'dotenv';
dotenv.config({ override: true });
export const env = {
    port: Number(process.env.PORT ?? 5000),
    nodeEnv: process.env.NODE_ENV ?? 'development',
    dbHost: process.env.DB_HOST ?? 'localhost',
    dbPort: Number(process.env.DB_PORT ?? 3306),
    dbUser: process.env.DB_USER ?? 'root',
    dbPassword: process.env.DB_PASSWORD ?? '',
    dbName: process.env.DB_NAME ?? 'starry_wrap',
    jwtSecret: process.env.JWT_ACCESS_SECRET ?? process.env.JWT_SECRET ?? 'starry_wrap_secret',
    clientUrl: process.env.CLIENT_URL ?? 'http://localhost:5173',
    uploadDir: process.env.UPLOAD_DIR ?? 'uploads',
};
