import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { readFileSync, existsSync } from 'node:fs';
import multer from 'multer';
import { z } from 'zod';
import { pool } from '../../infrastructure/database/mysql.js';
import { AppError } from '../../shared/errors/AppError.js';
import { requireAuth } from '../middlewares/auth.js';
import { uploadToCloudinary, deleteFromCloudinary } from '../../shared/services/cloudinary-service.js';
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { files: 10, fileSize: 50 * 1024 * 1024 },
    fileFilter: (_req, file, callback) => {
        if (!file.originalname || file.originalname.trim() === '') {
            return callback(null, false);
        }
        callback(null, true);
    },
});
function fileToDataUrl(file) {
    try {
        if (file.buffer) {
            return `data:${file.mimetype || 'image/jpeg'};base64,${file.buffer.toString('base64')}`;
        }
        if (file.path && existsSync(file.path)) {
            const buffer = readFileSync(file.path);
            return `data:${file.mimetype || 'image/jpeg'};base64,${buffer.toString('base64')}`;
        }
    }
    catch (err) {
        console.error('fileToDataUrl error:', err);
    }
    return '';
}
async function processImageUploads(files) {
    if (!files || files.length === 0)
        return [];
    const results = [];
    for (const file of files) {
        if (!file || file.size <= 0)
            continue;
        const dataUrl = fileToDataUrl(file);
        try {
            const inputToUpload = file.buffer ?? file.path ?? dataUrl;
            if (inputToUpload) {
                const cRes = await uploadToCloudinary(inputToUpload);
                if (cRes && cRes.secure_url) {
                    results.push({ url: cRes.secure_url, publicId: cRes.public_id });
                    continue;
                }
            }
        }
        catch (err) {
            console.error('Cloudinary upload error, using Data URI fallback:', err);
        }
        if (dataUrl) {
            results.push({ url: dataUrl, publicId: '' });
        }
    }
    return results;
}
const productSchema = z.object({
    name: z.string().trim().min(2, 'Item name must be at least 2 characters').max(255),
    description: z.string().trim().max(2000).optional().nullable(),
    price: z.coerce.number().min(0, 'Price must be 0 or greater'),
    stock: z.coerce.number().int().min(0, 'Stock quantity must be 0 or greater').default(0),
    stockStatus: z.enum(['STOCK', 'STOCK_OUT', 'RESTOCK']).default('STOCK').optional(),
    minimumStock: z.coerce.number().int().min(0).default(5).optional(),
    categoryId: z.preprocess((val) => (!val || val === 'null' || val === 'undefined' || val === '' ? null : val), z.string().uuid('Invalid category selection').nullable()).optional(),
});
const updateProductSchema = z.object({
    name: z.string().trim().min(2).max(255).optional(),
    description: z.string().trim().max(2000).optional().nullable(),
    price: z.coerce.number().min(0).optional(),
    stock: z.coerce.number().int().min(0).optional(),
    stockStatus: z.enum(['STOCK', 'STOCK_OUT', 'RESTOCK']).optional(),
    minimumStock: z.coerce.number().int().min(0).optional(),
    categoryId: z.preprocess((val) => (!val || val === 'null' || val === 'undefined' || val === '' ? null : val), z.string().uuid().nullable()).optional(),
});
const adjustmentSchema = z.object({
    type: z.enum(['IN', 'OUT', 'ADJUSTMENT']),
    quantity: z.coerce.number().int().positive(),
    note: z.string().trim().max(1000).optional(),
});
const categorySchema = z.object({
    name: z.string().trim().min(2, 'Category name must be at least 2 characters').max(100),
    slug: z.string().trim().max(150).optional(),
    description: z.string().trim().max(2000).optional(),
});
function cleanImageUrls(imageUrlsStr) {
    if (!imageUrlsStr)
        return [];
    const rawUrls = imageUrlsStr.split('|');
    return rawUrls.filter((url) => {
        if (!url || url.trim() === '')
            return false;
        if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
            return true;
        }
        const cleanPath = url.startsWith('/') ? url.slice(1) : url;
        const fullPath = join(process.cwd(), cleanPath);
        const serverPath = join(process.cwd(), 'server', cleanPath);
        return existsSync(fullPath) || existsSync(serverPath);
    });
}
export const inventoryRouter = Router();
inventoryRouter.use(requireAuth);
inventoryRouter.get('/products', async (req, res, next) => {
    try {
        const userId = req.user?.id;
        const [rows] = await pool.query(`
      SELECT p.id, p.name, p.description, p.stock, p.minimum_stock AS minimumStock,
             p.price, p.image_url, p.image_public_id, p.category_id AS categoryId, c.name AS categoryName, b.name AS brandName,
             GROUP_CONCAT(pi.image_url ORDER BY pi.created_at SEPARATOR '|') AS imageUrls
      FROM products p LEFT JOIN categories c ON c.id = p.category_id
      LEFT JOIN brands b ON b.id = p.brand_id
      LEFT JOIN product_images pi ON pi.product_id = p.id
      WHERE p.is_active = TRUE AND p.user_id = ?
      GROUP BY p.id, p.name, p.description, p.stock, p.minimum_stock, p.price, p.image_url, p.image_public_id, p.category_id, c.name, b.name
      ORDER BY p.name ASC`, [userId]);
        res.json(rows.map((product) => {
            const cleanImgs = cleanImageUrls(product.imageUrls);
            const primaryUrl = product.image_url || cleanImgs[0] || null;
            const finalImages = primaryUrl && !cleanImgs.includes(primaryUrl) ? [primaryUrl, ...cleanImgs] : cleanImgs;
            return {
                ...product,
                image_url: primaryUrl,
                image_public_id: product.image_public_id,
                stock: Number(product.stock),
                minimumStock: Number(product.minimumStock),
                price: String(product.price),
                images: finalImages,
            };
        }));
    }
    catch (error) {
        next(error);
    }
});
inventoryRouter.get('/categories', async (req, res, next) => {
    try {
        const userId = req.user?.id;
        const [rows] = await pool.query('SELECT id, name, slug, description FROM categories WHERE user_id = ? ORDER BY name', [userId]);
        res.json(rows);
    }
    catch (error) {
        next(error);
    }
});
inventoryRouter.post('/categories', async (req, res, next) => {
    try {
        const input = categorySchema.parse(req.body);
        const userId = req.user?.id;
        const [existing] = await pool.query('SELECT id, name, slug FROM categories WHERE LOWER(name) = LOWER(?) AND user_id = ?', [input.name, userId]);
        if (existing.length > 0) {
            return res.status(200).json({ message: 'Category already exists', id: existing[0].id, name: existing[0].name, slug: existing[0].slug });
        }
        const id = randomUUID();
        const slug = input.slug || `${input.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')}-${id.slice(0, 6)}`;
        await pool.query('INSERT INTO categories (id, name, slug, description, user_id) VALUES (?, ?, ?, ?, ?)', [id, input.name, slug, input.description ?? null, userId]);
        res.status(201).json({ message: 'Category created successfully!', id, name: input.name, slug });
    }
    catch (error) {
        next(error);
    }
});
inventoryRouter.post('/products', upload.array('images', 5), async (req, res, next) => {
    try {
        const input = productSchema.parse({
            ...req.body,
            categoryId: req.body.categoryId || null,
            description: req.body.description || null,
        });
        const userId = req.user?.id;
        if (!userId)
            throw new AppError('Authentication required', 401);
        const id = randomUUID();
        const slug = `${input.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')}-${id.slice(0, 8)}`;
        let finalStock = input.stock;
        let minStock = 0;
        if (input.stockStatus === 'STOCK_OUT') {
            finalStock = 0;
            minStock = 5;
        }
        else if (input.stockStatus === 'RESTOCK') {
            minStock = Math.max(finalStock, 5);
        }
        else {
            // 'STOCK' (In Stock)
            minStock = input.minimumStock && input.minimumStock < finalStock ? input.minimumStock : Math.max(0, finalStock - 1);
        }
        const files = req.files ?? [];
        const uploadedImages = await processImageUploads(files);
        const primary = uploadedImages[0];
        const primaryUrl = primary ? primary.url : null;
        const primaryPublicId = primary ? primary.publicId : null;
        await pool.query(`INSERT INTO products (id, name, slug, sku, description, price, stock, minimum_stock, category_id, user_id, image_url, image_public_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [id, input.name, slug, `ITEM-${id.slice(0, 8).toUpperCase()}`, input.description ?? null, input.price, finalStock, minStock, input.categoryId ?? null, userId, primaryUrl, primaryPublicId]);
        if (finalStock > 0) {
            await pool.query('INSERT INTO stock_movements (id, product_id, movement_type, quantity, balance_after, note) VALUES (UUID(), ?, ?, ?, ?, ?)', [id, 'IN', finalStock, finalStock, 'Initial stock entry']);
        }
        if (uploadedImages.length > 0) {
            await Promise.all(uploadedImages.map((img) => pool.query('INSERT INTO product_images (id, image_url, public_id, product_id) VALUES (UUID(), ?, ?, ?)', [img.url, img.publicId || null, id])));
        }
        res.status(201).json({ message: 'Product added successfully!', id, image_url: primaryUrl, image_public_id: primaryPublicId, images: uploadedImages.map((i) => i.url) });
    }
    catch (error) {
        next(error);
    }
});
inventoryRouter.patch('/products/:id', async (req, res, next) => {
    try {
        const input = updateProductSchema.parse(req.body);
        const userId = req.user?.id;
        if (!userId)
            throw new AppError('Authentication required', 401);
        const [[existing]] = await pool.query('SELECT * FROM products WHERE id = ? AND user_id = ?', [req.params.id, userId]);
        if (!existing)
            throw new AppError('Product not found', 404);
        let newStock = input.stock !== undefined ? input.stock : existing.stock;
        let newMinStock = input.minimumStock !== undefined ? input.minimumStock : existing.minimum_stock;
        if (input.stockStatus === 'STOCK_OUT') {
            newStock = 0;
            newMinStock = 5;
        }
        else if (input.stockStatus === 'RESTOCK') {
            newMinStock = Math.max(newStock, 5);
        }
        else if (input.stockStatus === 'STOCK') {
            if (newStock <= 0)
                newStock = 10;
            newMinStock = Math.max(0, newStock - 1);
        }
        await pool.query(`UPDATE products SET
         name = COALESCE(?, name),
         description = COALESCE(?, description),
         price = COALESCE(?, price),
         stock = ?,
         minimum_stock = ?,
         category_id = ?
       WHERE id = ? AND user_id = ?`, [
            input.name ?? null,
            input.description ?? null,
            input.price ?? null,
            newStock,
            newMinStock,
            input.categoryId !== undefined ? input.categoryId : existing.category_id,
            req.params.id,
            userId,
        ]);
        res.json({ message: 'Product updated successfully', id: req.params.id, stock: newStock, minimumStock: newMinStock });
    }
    catch (error) {
        next(error);
    }
});
inventoryRouter.post('/products/:id/stock', async (req, res, next) => {
    const connection = await pool.getConnection();
    try {
        const input = adjustmentSchema.parse(req.body);
        const userId = req.user?.id;
        await connection.beginTransaction();
        const [[product]] = await connection.query('SELECT stock FROM products WHERE id = ? AND (user_id = ? OR user_id IS NULL) FOR UPDATE', [req.params.id, userId]);
        if (!product)
            throw new AppError('Product not found', 404);
        const change = input.type === 'OUT' ? -input.quantity : input.quantity;
        if (product.stock + change < 0)
            throw new AppError('Stock cannot go below zero', 422);
        await connection.query('UPDATE products SET stock = stock + ? WHERE id = ?', [change, req.params.id]);
        const balanceAfter = product.stock + change;
        await connection.query('INSERT INTO stock_movements (id, product_id, movement_type, quantity, balance_after, note) VALUES (UUID(), ?, ?, ?, ?, ?)', [req.params.id, input.type, change, balanceAfter, input.note ?? null]);
        await connection.commit();
        res.json({ message: 'Stock updated', stock: balanceAfter });
    }
    catch (error) {
        await connection.rollback();
        next(error);
    }
    finally {
        connection.release();
    }
});
inventoryRouter.post('/products/:id/images', upload.array('images', 5), async (req, res, next) => {
    try {
        const userId = req.user?.id;
        const [[product]] = await pool.query('SELECT id FROM products WHERE id = ? AND (user_id = ? OR user_id IS NULL)', [req.params.id, userId]);
        if (!product)
            throw new AppError('Product not found', 404);
        const files = req.files;
        if (!files?.length)
            throw new AppError('Choose at least one image', 400);
        await pool.query("DELETE FROM product_images WHERE product_id = ? AND image_url LIKE '/uploads/%'", [req.params.id]);
        const uploadedImages = await processImageUploads(files);
        if (uploadedImages.length > 0) {
            const primary = uploadedImages[0];
            await pool.query('UPDATE products SET image_url = ?, image_public_id = ? WHERE id = ?', [primary.url, primary.publicId || null, req.params.id]);
            await Promise.all(uploadedImages.map((img) => pool.query('INSERT INTO product_images (id, image_url, public_id, product_id) VALUES (UUID(), ?, ?, ?)', [img.url, img.publicId || null, req.params.id])));
        }
        res.status(201).json({ message: 'Photos uploaded', images: uploadedImages.map((i) => i.url) });
    }
    catch (error) {
        next(error);
    }
});
inventoryRouter.delete('/products/:id', async (req, res, next) => {
    try {
        const userId = req.user?.id;
        const [[prod]] = await pool.query('SELECT image_public_id FROM products WHERE id = ? AND (user_id = ? OR user_id IS NULL)', [req.params.id, userId]);
        if (prod?.image_public_id) {
            await deleteFromCloudinary(prod.image_public_id);
        }
        const [images] = await pool.query('SELECT public_id FROM product_images WHERE product_id = ? AND public_id IS NOT NULL', [req.params.id]);
        if (images.length > 0) {
            await Promise.all(images.map((img) => img.public_id && deleteFromCloudinary(img.public_id)));
        }
        const [result] = await pool.query('DELETE FROM products WHERE id = ? AND (user_id = ? OR user_id IS NULL)', [req.params.id, userId]);
        if (result.affectedRows === 0)
            throw new AppError('Product not found', 404);
        res.status(204).end();
    }
    catch (error) {
        next(error);
    }
});
