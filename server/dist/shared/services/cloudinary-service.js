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
            console.log('Cloudinary upload string success:', result.secure_url, result.public_id);
            return { secure_url: result.secure_url, public_id: result.public_id };
        }
        return new Promise((resolve, reject) => {
            const stream = cloudinary.uploader.upload_stream({ folder, resource_type: 'auto' }, (error, result) => {
                if (error || !result) {
                    console.error('Cloudinary stream upload error:', error);
                    return reject(error || new Error('Cloudinary upload stream failed'));
                }
                console.log('Cloudinary upload stream success:', result.secure_url, result.public_id);
                resolve({ secure_url: result.secure_url, public_id: result.public_id });
            });
            stream.end(fileInput);
        });
    }
    catch (error) {
        console.error('Cloudinary upload error:', error);
        throw error;
    }
}
export async function deleteFromCloudinary(publicId) {
    if (!publicId)
        return false;
    initCloudinary();
    try {
        const result = await cloudinary.uploader.destroy(publicId);
        console.log(`Cloudinary destroy public_id (${publicId}):`, result.result);
        return result.result === 'ok';
    }
    catch (error) {
        console.error('Cloudinary destroy error:', error);
        return false;
    }
}
