import { v2 as cloudinary } from 'cloudinary'
import { env } from '../../config/env.js'

function initCloudinary() {
  delete process.env.CLOUDINARY_URL
  cloudinary.config({
    cloud_name: (process.env.CLOUDINARY_CLOUD_NAME || env.cloudinaryCloudName || 'y6zvlxpp').trim(),
    api_key: (process.env.CLOUDINARY_API_KEY || env.cloudinaryApiKey || '284466653989959').trim(),
    api_secret: (process.env.CLOUDINARY_API_SECRET || env.cloudinaryApiSecret || 'OTesV-jbrFTUytA1LvKNHLvXtHA').trim(),
    secure: true,
  })
}

export type CloudinaryUploadResult = {
  secure_url: string
  public_id: string
}

export async function uploadToCloudinary(
  fileInput: string | Buffer | { buffer: Buffer; mimetype?: string },
  folder = 'starry-wrap'
): Promise<CloudinaryUploadResult> {
  initCloudinary()
  try {
    let uploadStr: string = ''
    if (typeof fileInput === 'object' && fileInput !== null && 'buffer' in fileInput && Buffer.isBuffer((fileInput as any).buffer)) {
      const mime = (fileInput as any).mimetype || 'image/png'
      uploadStr = `data:${mime};base64,${(fileInput as any).buffer.toString('base64')}`
    } else if (Buffer.isBuffer(fileInput)) {
      uploadStr = `data:image/png;base64,${fileInput.toString('base64')}`
    } else {
      uploadStr = String(fileInput)
    }

    if (!uploadStr || uploadStr.trim() === '') {
      throw new Error('Empty image payload provided for Cloudinary upload')
    }

    const cloudName = (process.env.CLOUDINARY_CLOUD_NAME || env.cloudinaryCloudName || 'y6zvlxpp').trim()
    const apiKey = (process.env.CLOUDINARY_API_KEY || env.cloudinaryApiKey || '284466653989959').trim()
    const apiSecret = (process.env.CLOUDINARY_API_SECRET || env.cloudinaryApiSecret || 'OTesV-jbrFTUytA1LvKNHLvXtHA').trim()

    const result = await cloudinary.uploader.upload(uploadStr, {
      folder,
      resource_type: 'auto',
      cloud_name: cloudName,
      api_key: apiKey,
      api_secret: apiSecret,
    })
    console.log('Cloudinary upload success:', result.secure_url, result.public_id)
    return { secure_url: result.secure_url, public_id: result.public_id }
  } catch (error) {
    console.error('Cloudinary upload error:', error)
    throw error
  }
}

export async function deleteFromCloudinary(publicId: string): Promise<boolean> {
  if (!publicId) return false
  initCloudinary()
  try {
    const result = await cloudinary.uploader.destroy(publicId)
    console.log(`Cloudinary destroy public_id (${publicId}):`, result.result)
    return result.result === 'ok'
  } catch (error) {
    console.error('Cloudinary destroy error:', error)
    return false
  }
}
