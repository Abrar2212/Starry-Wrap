import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { existsSync } from 'node:fs';
import { z } from 'zod';
import { pool } from '../../infrastructure/database/postgres.js';
import { AppError } from '../../shared/errors/AppError.js';
import { requireAuth } from '../middlewares/auth.js';
import { uploadToCloudinary, deleteFromCloudinary } from '../../shared/services/cloudinary-service.js';
import { upload } from '../../shared/services/upload.js';
async function processImageUploads(files) {
    if (!files || files.length === 0)
        return [];
    const promises = files.map(async (file) => {
        if (!file)
            return null;
        if (file.path || file.secure_url) {
            return {
                url: file.path || file.secure_url,
                publicId: file.filename || file.public_id || '',
            };
        }
        if (file.buffer && file.buffer.length > 0) {
            const mime = file.mimetype || 'image/png';
            const dataUri = `data:${mime};base64,${file.buffer.toString('base64')}`;
            try {
                const cRes = await uploadToCloudinary({ buffer: file.buffer, mimetype: mime });
                if (cRes && cRes.secure_url) {
                    return { url: cRes.secure_url, publicId: cRes.public_id };
                }
            }
            catch (err) {
                console.error('Cloudinary buffer upload error, using Data URI fallback:', err);
            }
            return { url: dataUri, publicId: '' };
        }
        return null;
    });
    const results = await Promise.all(promises);
    return results.filter((r) => r !== null);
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
function isValidImageUrl(url) {
    if (!url || typeof url !== 'string')
        return false;
    const trimmed = url.trim();
    if (trimmed === '')
        return false;
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('data:image/')) {
        return true;
    }
    if (trimmed.startsWith('/uploads/') || trimmed.startsWith('uploads/')) {
        const cleanPath = trimmed.startsWith('/') ? trimmed.slice(1) : trimmed;
        const fullPath = join(process.cwd(), cleanPath);
        const serverPath = join(process.cwd(), 'server', cleanPath);
        return existsSync(fullPath) || existsSync(serverPath);
    }
    return false;
}
function cleanImageUrls(imageUrlsStr) {
    if (!imageUrlsStr)
        return [];
    const rawUrls = imageUrlsStr.split('|');
    return rawUrls.filter(isValidImageUrl);
}
export const inventoryRouter = Router();
inventoryRouter.use(requireAuth);
inventoryRouter.get('/products', async (req, res, next) => {
    try {
        const userId = req.user?.id;
        const page = Math.max(1, parseInt(req.query.page) || 1);
        const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 50));
        const offset = (page - 1) * limit;
        const search = req.query.search || req.query.q || '';
        const categoryId = req.query.categoryId || req.query.category || '';
        const stockStatus = req.query.stockStatus || '';
        const whereClauses = ['p.is_active = TRUE', '(p.user_id = $1 OR p.user_id IS NULL)'];
        const params = [userId];
        if (search) {
            whereClauses.push(`(p.name ILIKE $${params.length + 1} OR c.name ILIKE $${params.length + 2})`);
            const searchPattern = `%${String(search).trim()}%`;
            params.push(searchPattern, searchPattern);
        }
        if (categoryId) {
            whereClauses.push(`p.category_id = $${params.length + 1}`);
            params.push(categoryId);
        }
        if (stockStatus === 'STOCK') {
            whereClauses.push('p.stock > p.minimum_stock');
        }
        else if (stockStatus === 'RESTOCK') {
            whereClauses.push('p.stock <= p.minimum_stock AND p.stock > 0');
        }
        else if (stockStatus === 'STOCK_OUT') {
            whereClauses.push('p.stock <= 0');
        }
        const whereSql = whereClauses.join(' AND ');
        const { rows: countRows } = await pool.query(`SELECT COUNT(*) AS total FROM products p LEFT JOIN categories c ON c.id = p.category_id WHERE ${whereSql}`, params);
        const total = Number(countRows[0]?.total || 0);
        const limitIdx = params.length + 1;
        const offsetIdx = params.length + 2;
        const { rows: products } = await pool.query(`SELECT p.id, p.name, p.price, p.stock, p.minimum_stock AS "minimumStock",
              p.image_url,
              (SELECT pi.image_url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.created_at ASC LIMIT 1) AS fallback_image_url,
              p.category_id AS "categoryId", c.name AS "categoryName"
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       WHERE ${whereSql}
       ORDER BY p.name ASC
       LIMIT $${limitIdx} OFFSET $${offsetIdx}`, [...params, limit, offset]);
        res.setHeader('X-Total-Count', total.toString());
        res.setHeader('X-Page', page.toString());
        res.setHeader('X-Limit', limit.toString());
        res.setHeader('X-Total-Pages', Math.ceil(total / limit).toString());
        const formattedProducts = products.map((p) => {
            const rawUrl = p.image_url || p.fallback_image_url;
            const primaryUrl = isValidImageUrl(rawUrl) ? rawUrl : null;
            return {
                id: p.id,
                name: p.name,
                description: null,
                stock: Number(p.stock),
                minimumStock: Number(p.minimumStock),
                price: String(p.price),
                categoryId: p.categoryId || null,
                categoryName: p.categoryName || null,
                brandName: null,
                image_url: primaryUrl,
                image_public_id: null,
                images: primaryUrl ? [primaryUrl] : [],
            };
        });
        res.json(formattedProducts);
    }
    catch (error) {
        next(error);
    }
});
inventoryRouter.get('/products/:id', async (req, res, next) => {
    try {
        const userId = req.user?.id;
        const { rows } = await pool.query(`SELECT p.id, p.name, p.description, p.sku, p.barcode, p.price, p.cost_price, p.stock,
              p.minimum_stock AS "minimumStock", p.is_active, p.image_url, p.image_public_id,
              p.category_id AS "categoryId", c.name AS "categoryName", p.brand_id AS "brandId", b.name AS "brandName",
              p.created_at, p.updated_at
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       LEFT JOIN brands b ON b.id = p.brand_id
       WHERE p.id = $1 AND (p.user_id = $2 OR p.user_id IS NULL)`, [req.params.id, userId]);
        const product = rows[0];
        if (!product)
            throw new AppError('Product not found', 404);
        const { rows: imageRows } = await pool.query('SELECT image_url FROM product_images WHERE product_id = $1 ORDER BY created_at ASC', [req.params.id]);
        const dbImages = imageRows.map((r) => r.image_url).filter((u) => u && (u.startsWith('http://') || u.startsWith('https://')));
        const primaryUrl = (product.image_url && (product.image_url.startsWith('http://') || product.image_url.startsWith('https://')))
            ? product.image_url
            : (dbImages[0] || null);
        const allImages = primaryUrl && !dbImages.includes(primaryUrl)
            ? [primaryUrl, ...dbImages]
            : (dbImages.length > 0 ? dbImages : (primaryUrl ? [primaryUrl] : []));
        res.json({
            ...product,
            stock: Number(product.stock),
            minimumStock: Number(product.minimumStock),
            price: String(product.price),
            image_url: primaryUrl,
            images: allImages,
        });
    }
    catch (error) {
        next(error);
    }
});
inventoryRouter.get('/categories', async (req, res, next) => {
    try {
        const userId = req.user?.id;
        const { rows } = await pool.query('SELECT id, name, slug, description FROM categories WHERE user_id = $1 ORDER BY name', [userId]);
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
        const { rows: existing } = await pool.query('SELECT id, name, slug FROM categories WHERE LOWER(name) = LOWER($1) AND user_id = $2', [input.name, userId]);
        if (existing.length > 0) {
            return res.status(200).json({ message: 'Category already exists', id: existing[0].id, name: existing[0].name, slug: existing[0].slug });
        }
        const id = randomUUID();
        const slug = input.slug || `${input.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')}-${id.slice(0, 6)}`;
        await pool.query('INSERT INTO categories (id, name, slug, description, user_id) VALUES ($1, $2, $3, $4, $5)', [id, input.name, slug, input.description ?? null, userId]);
        res.status(201).json({ message: 'Category created successfully!', id, name: input.name, slug });
    }
    catch (error) {
        next(error);
    }
});
inventoryRouter.post('/products', upload.array('images', 10), async (req, res, next) => {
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
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`, [id, input.name, slug, `ITEM-${id.slice(0, 8).toUpperCase()}`, input.description ?? null, input.price, finalStock, minStock, input.categoryId ?? null, userId, primaryUrl, primaryPublicId]);
        if (finalStock > 0) {
            await pool.query('INSERT INTO stock_movements (id, product_id, movement_type, quantity, balance_after, note) VALUES (gen_random_uuid()::varchar(36), $1, $2, $3, $4, $5)', [id, 'IN', finalStock, finalStock, 'Initial stock entry']);
        }
        if (uploadedImages.length > 0) {
            await Promise.all(uploadedImages.map((img) => pool.query('INSERT INTO product_images (id, image_url, public_id, product_id) VALUES (gen_random_uuid()::varchar(36), $1, $2, $3)', [img.url, img.publicId || null, id])));
        }
        res.status(201).json({
            message: 'Product added successfully!',
            id,
            stock: finalStock,
            minimumStock: minStock,
            image_url: primaryUrl,
            image_public_id: primaryPublicId,
            images: uploadedImages.map((i) => i.url),
        });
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
        const { rows: existingRows } = await pool.query('SELECT * FROM products WHERE id = $1 AND (user_id = $2 OR user_id IS NULL)', [req.params.id, userId]);
        const existing = existingRows[0];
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
         name = COALESCE($1, name),
         description = COALESCE($2, description),
         price = COALESCE($3, price),
         stock = $4,
         minimum_stock = $5,
         category_id = $6
       WHERE id = $7 AND (user_id = $8 OR user_id IS NULL)`, [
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
    try {
        const input = adjustmentSchema.parse(req.body);
        const userId = req.user?.id;
        const change = input.type === 'OUT' ? -input.quantity : input.quantity;
        // Single atomic SQL round-trip instead of 5 sequential SSL round-trips
        const { rows } = await pool.query(`WITH target AS (
         SELECT id, stock FROM products WHERE id = $2 AND (user_id = $3 OR user_id IS NULL) FOR UPDATE
       ),
       updated AS (
         UPDATE products p
         SET stock = p.stock + $1
         FROM target t
         WHERE p.id = t.id AND (t.stock + $1) >= 0
         RETURNING p.id, p.stock
       ),
       logged AS (
         INSERT INTO stock_movements (id, product_id, movement_type, quantity, balance_after, note)
         SELECT gen_random_uuid()::varchar(36), u.id, $4, $1, u.stock, $5 FROM updated u
       )
       SELECT
         (SELECT COUNT(*) FROM target) AS found_count,
         (SELECT stock FROM updated) AS new_stock`, [change, req.params.id, userId, input.type, input.note ?? null]);
        const row = rows[0];
        if (!row || Number(row.found_count) === 0)
            throw new AppError('Product not found', 404);
        if (row.new_stock === null || row.new_stock === undefined) {
            throw new AppError('Stock cannot go below zero', 422);
        }
        res.json({ message: 'Stock updated', stock: Number(row.new_stock) });
    }
    catch (error) {
        next(error);
    }
});
inventoryRouter.post('/upload', upload.single('image'), async (req, res, next) => {
    try {
        const file = req.file;
        if (!file)
            throw new AppError('Choose an image to upload', 400);
        const images = await processImageUploads([file]);
        const img = images[0];
        res.json({
            imageUrl: img?.url || '',
            publicId: img?.publicId || '',
        });
    }
    catch (error) {
        next(error);
    }
});
inventoryRouter.post('/products/:id/images', upload.array('images', 10), async (req, res, next) => {
    try {
        const userId = req.user?.id;
        const { rows: productRows } = await pool.query('SELECT id, image_url FROM products WHERE id = $1 AND (user_id = $2 OR user_id IS NULL)', [req.params.id, userId]);
        const product = productRows[0];
        if (!product)
            throw new AppError('Product not found', 404);
        const files = req.files;
        if (!files?.length)
            throw new AppError('Choose at least one image', 400);
        const uploadedImages = await processImageUploads(files);
        if (uploadedImages.length > 0) {
            const primary = uploadedImages[0];
            if (!product.image_url || !isValidImageUrl(product.image_url)) {
                await pool.query('UPDATE products SET image_url = $1, image_public_id = $2 WHERE id = $3', [primary.url, primary.publicId || null, req.params.id]);
            }
            await Promise.all(uploadedImages.map((img) => pool.query('INSERT INTO product_images (id, image_url, public_id, product_id) VALUES (gen_random_uuid()::varchar(36), $1, $2, $3)', [img.url, img.publicId || null, req.params.id])));
        }
        res.status(201).json({ message: 'Photos uploaded', images: uploadedImages.map((i) => i.url) });
    }
    catch (error) {
        next(error);
    }
});
inventoryRouter.delete('/products/:id/images', async (req, res, next) => {
    try {
        const userId = req.user?.id;
        const imageUrl = req.body?.imageUrl;
        if (!imageUrl)
            throw new AppError('Image URL required', 400);
        const cleanUrl = String(imageUrl).trim();
        const { rows: imgRows } = await pool.query('SELECT public_id FROM product_images WHERE product_id = $1 AND (image_url = $2 OR image_url LIKE $3)', [req.params.id, cleanUrl, `%${cleanUrl}%`]);
        const imgRow = imgRows[0];
        if (imgRow?.public_id) {
            void deleteFromCloudinary(imgRow.public_id).catch((err) => console.error('Background destroy error:', err));
        }
        await pool.query('DELETE FROM product_images WHERE product_id = $1 AND (image_url = $2 OR image_url LIKE $3)', [req.params.id, cleanUrl, `%${cleanUrl}%`]);
        const { rows: prodRows } = await pool.query('SELECT image_url FROM products WHERE id = $1 AND (user_id = $2 OR user_id IS NULL)', [req.params.id, userId]);
        const prod = prodRows[0];
        if (prod?.image_url === cleanUrl || !isValidImageUrl(prod?.image_url)) {
            const { rows: nextImgRows } = await pool.query('SELECT image_url, public_id FROM product_images WHERE product_id = $1 ORDER BY created_at ASC LIMIT 1', [req.params.id]);
            const nextImg = nextImgRows[0];
            await pool.query('UPDATE products SET image_url = $1, image_public_id = $2 WHERE id = $3', [nextImg?.image_url || null, nextImg?.public_id || null, req.params.id]);
        }
        res.status(200).json({ message: 'Photo deleted successfully' });
    }
    catch (error) {
        next(error);
    }
});
inventoryRouter.delete('/products/:id', async (req, res, next) => {
    try {
        const userId = req.user?.id;
        const { rows: images } = await pool.query('SELECT public_id FROM product_images WHERE product_id = $1 AND public_id IS NOT NULL', [req.params.id]);
        const { rows: deletedRows } = await pool.query('DELETE FROM products WHERE id = $1 AND (user_id = $2 OR user_id IS NULL) RETURNING image_public_id', [req.params.id, userId]);
        if (deletedRows.length === 0)
            throw new AppError('Product not found', 404);
        // Respond immediately; destroy remote Cloudinary assets asynchronously in background
        const publicIds = new Set();
        if (deletedRows[0]?.image_public_id)
            publicIds.add(deletedRows[0].image_public_id);
        for (const img of images) {
            if (img.public_id)
                publicIds.add(img.public_id);
        }
        if (publicIds.size > 0) {
            void Promise.all([...publicIds].map((pid) => deleteFromCloudinary(pid))).catch((err) => console.error('Background Cloudinary cleanup error:', err));
        }
        res.status(204).end();
    }
    catch (error) {
        next(error);
    }
});
