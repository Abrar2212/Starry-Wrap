import { Router } from 'express'
import { randomUUID } from 'node:crypto'
import { extname, join } from 'node:path'
import { mkdirSync } from 'node:fs'
import multer from 'multer'
import type { ResultSetHeader, RowDataPacket } from 'mysql2'
import { z } from 'zod'
import { pool } from '../../infrastructure/database/mysql.js'
import { AppError } from '../../shared/errors/AppError.js'
import { env } from '../../config/env.js'

type ProductRow = RowDataPacket & {
  id: string; name: string; description: string | null; stock: number
  minimumStock: number; price: string; categoryName: string | null; brandName: string | null; imageUrls: string | null
}

const uploadDirectory = join(process.cwd(), env.uploadDir, 'products')
mkdirSync(uploadDirectory, { recursive: true })
const upload = multer({
  storage: multer.diskStorage({ destination: uploadDirectory, filename: (_req, file, callback) => callback(null, `${randomUUID()}${extname(file.originalname).toLowerCase()}`) }),
  limits: { files: 5, fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, callback) => callback(null, file.mimetype.startsWith('image/')),
})

const productSchema = z.object({
  name: z.string().trim().min(2).max(255),
  description: z.string().trim().max(2000).optional(), price: z.coerce.number().min(0),
  minimumStock: z.coerce.number().int().min(0).default(5), categoryId: z.string().uuid().nullable().optional(),
})
const adjustmentSchema = z.object({
  type: z.enum(['IN', 'OUT', 'ADJUSTMENT']), quantity: z.coerce.number().int().positive(),
  note: z.string().trim().max(1000).optional(),
})

export const inventoryRouter = Router()

inventoryRouter.get('/products', async (_req, res, next) => {
  try {
    const [rows] = await pool.query<ProductRow[]>(`
      SELECT p.id, p.name, p.description, p.stock, p.minimum_stock AS minimumStock,
             p.price, c.name AS categoryName, b.name AS brandName,
             GROUP_CONCAT(pi.image_url ORDER BY pi.created_at SEPARATOR '|') AS imageUrls
      FROM products p LEFT JOIN categories c ON c.id = p.category_id
      LEFT JOIN brands b ON b.id = p.brand_id
      LEFT JOIN product_images pi ON pi.product_id = p.id
      WHERE p.is_active = TRUE
      GROUP BY p.id, p.name, p.description, p.stock, p.minimum_stock, p.price, c.name, b.name
      ORDER BY p.name ASC`)
    res.json(rows.map((product) => ({ ...product, stock: Number(product.stock), minimumStock: Number(product.minimumStock), price: String(product.price), images: product.imageUrls ? product.imageUrls.split('|') : [] })))
  } catch (error) { next(error) }
})

inventoryRouter.get('/categories', async (_req, res, next) => {
  try {
    const [rows] = await pool.query<RowDataPacket[]>('SELECT id, name FROM categories ORDER BY name')
    res.json(rows)
  } catch (error) { next(error) }
})

inventoryRouter.post('/products', upload.array('images', 5), async (req, res, next) => {
  try {
    const input = productSchema.parse({ ...req.body, categoryId: req.body.categoryId || null })
    const id = randomUUID()
    const slug = `${input.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')}-${id.slice(0, 8)}`
    await pool.query<ResultSetHeader>(`INSERT INTO products (id, name, slug, sku, description, price, minimum_stock, category_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`, [id, input.name, slug, `ITEM-${id.slice(0, 8).toUpperCase()}`, input.description ?? null, input.price, input.minimumStock, input.categoryId ?? null])
    const files = (req.files as Express.Multer.File[] | undefined) ?? []
    const images = files.map((file) => `/uploads/products/${file.filename}`)
    await Promise.all(images.map((imageUrl) => pool.query('INSERT INTO product_images (id, image_url, product_id) VALUES (UUID(), ?, ?)', [imageUrl, id])))
    res.status(201).json({ message: 'Product added', id, images })
  } catch (error) { next(error) }
})

inventoryRouter.post('/products/:id/stock', async (req, res, next) => {
  const connection = await pool.getConnection()
  try {
    const input = adjustmentSchema.parse(req.body)
    await connection.beginTransaction()
    const [[product]] = await connection.query<(RowDataPacket & { stock: number })[]>('SELECT stock FROM products WHERE id = ? FOR UPDATE', [req.params.id])
    if (!product) throw new AppError('Product not found', 404)
    const change = input.type === 'OUT' ? -input.quantity : input.quantity
    if (product.stock + change < 0) throw new AppError('Stock cannot go below zero', 422)
    await connection.query('UPDATE products SET stock = stock + ? WHERE id = ?', [change, req.params.id])
    const balanceAfter = product.stock + change
    await connection.query('INSERT INTO stock_movements (id, product_id, movement_type, quantity, balance_after, note) VALUES (UUID(), ?, ?, ?, ?, ?)', [req.params.id, input.type, change, balanceAfter, input.note ?? null])
    await connection.commit()
    res.json({ message: 'Stock updated', stock: balanceAfter })
  } catch (error) { await connection.rollback(); next(error) } finally { connection.release() }
})

inventoryRouter.post('/products/:id/images', upload.array('images', 5), async (req, res, next) => {
  try {
    const [[product]] = await pool.query<RowDataPacket[]>('SELECT id FROM products WHERE id = ?', [req.params.id])
    if (!product) throw new AppError('Product not found', 404)
    const files = req.files as Express.Multer.File[]
    if (!files?.length) throw new AppError('Choose at least one image', 400)
    await Promise.all(files.map((file) => pool.query('INSERT INTO product_images (id, image_url, product_id) VALUES (UUID(), ?, ?)', [`/uploads/products/${file.filename}`, req.params.id])))
    res.status(201).json({ message: 'Photos uploaded', images: files.map((file) => `/uploads/products/${file.filename}`) })
  } catch (error) { next(error) }
})

inventoryRouter.delete('/products/:id', async (req, res, next) => {
  try {
    const [result] = await pool.query<ResultSetHeader>('DELETE FROM products WHERE id = ?', [req.params.id])
    if (result.affectedRows === 0) throw new AppError('Product not found', 404)
    res.status(204).end()
  } catch (error) { next(error) }
})
