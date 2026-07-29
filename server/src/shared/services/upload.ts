import multer from 'multer'
import { CloudinaryStorage } from 'multer-storage-cloudinary'
import cloudinary from './cloudinary.js'

const storage = new CloudinaryStorage({
  cloudinary,
  params: {
    folder: 'starry-wrap',
    allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
  } as Record<string, any>,
})

export const upload = multer({ storage })
