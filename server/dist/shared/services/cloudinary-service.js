import { v2 as cloudinary } from 'cloudinary';
import { env } from '../../config/env.js';
cloudinary.config({
    cloud_name: env.cloudinaryCloudName,
    api_key: env.cloudinaryApiKey,
    api_secret: env.cloudinaryApiSecret,
    secure: true,
});
export async function uploadToCloudinary(fileInput, folder = 'starry-wrap') {
    try {
        if (typeof fileInput === 'string') {
            const result = await cloudinary.uploader.upload(fileInput, {
                folder,
                resource_type: 'auto',
            });
            return result.secure_url;
        }
        return new Promise((resolve, reject) => {
            const stream = cloudinary.uploader.upload_stream({ folder, resource_type: 'auto' }, (error, result) => {
                if (error || !result)
                    return reject(error || new Error('Cloudinary upload stream failed'));
                resolve(result.secure_url);
            });
            stream.end(fileInput);
        });
    }
    catch (error) {
        console.error('Cloudinary upload error:', error);
        throw error;
    }
}
