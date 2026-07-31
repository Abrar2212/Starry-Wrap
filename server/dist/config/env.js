export const env = {
    port: Number(process.env.PORT ?? 5000),
    nodeEnv: process.env.NODE_ENV ?? 'development',
    databaseUrl: process.env.DATABASE_URL ?? '',
    jwtSecret: process.env.JWT_ACCESS_SECRET ?? process.env.JWT_SECRET ?? 'starry_wrap_secret',
    clientUrl: process.env.CLIENT_URL ?? 'http://localhost:5173',
    uploadDir: process.env.UPLOAD_DIR ?? 'uploads',
    cloudinaryCloudName: process.env.CLOUDINARY_CLOUD_NAME ?? 'y6zvlxpp',
    cloudinaryApiKey: process.env.CLOUDINARY_API_KEY ?? '284466653989959',
    cloudinaryApiSecret: process.env.CLOUDINARY_API_SECRET ?? 'OTesV-jbrFTUytA1LvKNHLvXtHA',
};
