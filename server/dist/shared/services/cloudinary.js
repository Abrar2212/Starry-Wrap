import { v2 as cloudinary } from 'cloudinary';
import { env } from '../../config/env.js';
cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME || env.cloudinaryCloudName || 'y6zvlxpp',
    api_key: process.env.CLOUDINARY_API_KEY || env.cloudinaryApiKey || '284466653989959',
    api_secret: process.env.CLOUDINARY_API_SECRET || env.cloudinaryApiSecret || 'OTesV-jbrFTUytA1LvKNHLvXtHA',
    secure: true,
});
export default cloudinary;
