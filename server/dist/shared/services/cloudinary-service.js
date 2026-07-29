import { v2 as cloudinary } from 'cloudinary';
import { env } from '../../config/env.js';
cloudinary.config({
    cloud_name: env.cloudinaryCloudName,
    api_key: env.cloudinaryApiKey,
    api_secret: env.cloudinaryApiSecret,
    secure: true,
});
export async function uploadToCloudinary(filePath, folder = 'starry-wrap') {
    try {
        const result = await cloudinary.uploader.upload(filePath, {
            folder,
            resource_type: 'auto',
        });
        return result.secure_url;
    }
    catch (error) {
        console.error('Cloudinary upload error:', error);
        throw error;
    }
}
