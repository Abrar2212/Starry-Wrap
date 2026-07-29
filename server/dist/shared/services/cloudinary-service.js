import { v2 as cloudinary } from 'cloudinary';
import { env } from '../../config/env.js';
function initCloudinary() {
    cloudinary.config({
        cloud_name: process.env.CLOUDINARY_CLOUD_NAME || env.cloudinaryCloudName || 'y6zvlxpp',
        api_key: process.env.CLOUDINARY_API_KEY || env.cloudinaryApiKey || '284466653989959',
        api_secret: process.env.CLOUDINARY_API_SECRET || env.cloudinaryApiSecret || 'OTesV-jbrFTUytA1LvKNHLvXtHA',
        secure: true,
    });
}
export async function uploadToCloudinary(fileInput, folder = 'starry-wrap') {
    initCloudinary();
    try {
        if (typeof fileInput === 'string') {
            const result = await cloudinary.uploader.upload(fileInput, {
                folder,
                resource_type: 'auto',
            });
            console.log('Cloudinary upload string success:', result.secure_url);
            return result.secure_url;
        }
        return new Promise((resolve, reject) => {
            const stream = cloudinary.uploader.upload_stream({ folder, resource_type: 'auto' }, (error, result) => {
                if (error || !result) {
                    console.error('Cloudinary stream upload error:', error);
                    return reject(error || new Error('Cloudinary upload stream failed'));
                }
                console.log('Cloudinary upload stream success:', result.secure_url);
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
