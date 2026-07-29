import { v2 as cloudinary } from 'cloudinary';
import { env } from '../../config/env.js';
delete process.env.CLOUDINARY_URL;
cloudinary.config({
    cloud_name: (process.env.CLOUDINARY_CLOUD_NAME || env.cloudinaryCloudName || 'y6zvlxpp').trim(),
    api_key: (process.env.CLOUDINARY_API_KEY || env.cloudinaryApiKey || '284466653989959').trim(),
    api_secret: (process.env.CLOUDINARY_API_SECRET || env.cloudinaryApiSecret || 'OTesV-jbrFTUytA1LvKNHLvXtHA').trim(),
    secure: true,
});
export default cloudinary;
