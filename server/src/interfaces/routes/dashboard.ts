import { Router } from 'express'
import type { RowDataPacket } from 'mysql2'
import { pool } from '../../infrastructure/database/mysql.js'

type CountRow = RowDataPacket & { count: number }
type ProductRow = RowDataPacket & {
	id: string
	name: string
	description: string | null
	stock: number
	safetyStock: number
	price: string
	costPrice: string | null
	categoryName: string | null
	brandName: string | null
	imageUrl: string | null
}
type CategoryRow = RowDataPacket & {
	id: string
	name: string
	productCount: number
}
	type MovementRow = RowDataPacket & {
	dateTime: Date
	movementType: 'IN' | 'OUT' | 'ADJUSTMENT'
	quantity: number
	note: string | null
	productName: string
	balance: number
}

export const dashboardRouter = Router()

dashboardRouter.get('/', async (_req, res, next) => {
	try {
		const [[productCountRow]] = await pool.query<CountRow[]>('SELECT COUNT(*) AS count FROM products')
		const [[categoryCountRow]] = await pool.query<CountRow[]>('SELECT COUNT(*) AS count FROM categories')
		const [[brandCountRow]] = await pool.query<CountRow[]>('SELECT COUNT(*) AS count FROM brands')
		const [[stockMovementCountRow]] = await pool.query<CountRow[]>('SELECT COUNT(*) AS count FROM stock_movements')

		const [featuredRows] = await pool.query<ProductRow[]>(
			`
			SELECT
				p.id,
				p.name,
				p.description,
				p.stock,
				p.minimum_stock AS safetyStock,
				p.price,
				p.cost_price AS costPrice,
				c.name AS categoryName,
				b.name AS brandName,
				(
					SELECT pi.image_url
					FROM product_images pi
					WHERE pi.product_id = p.id
					ORDER BY pi.created_at ASC
					LIMIT 1
				) AS imageUrl
			FROM products p
			LEFT JOIN categories c ON c.id = p.category_id
			LEFT JOIN brands b ON b.id = p.brand_id
			ORDER BY p.created_at DESC
			LIMIT 1
			`,
		)

		const [categoryRows] = await pool.query<CategoryRow[]>(
			`
			SELECT
				c.id,
				c.name,
				COUNT(p.id) AS productCount
			FROM categories c
			LEFT JOIN products p ON p.category_id = c.id
			GROUP BY c.id, c.name
			ORDER BY c.name ASC
			`,
		)

		const [movementRows] = await pool.query<MovementRow[]>(
			`
			SELECT
				sm.created_at AS dateTime,
				sm.movement_type AS movementType,
				sm.quantity,
				sm.note,
				p.name AS productName,
				COALESCE(sm.balance_after, p.stock) AS balance
			FROM stock_movements sm
			INNER JOIN products p ON p.id = sm.product_id
			ORDER BY sm.created_at DESC
			LIMIT 8
			`,
		)

		res.json({
			overview: {
				products: Number(productCountRow.count),
				categories: Number(categoryCountRow.count),
				brands: Number(brandCountRow.count),
				stockMovements: Number(stockMovementCountRow.count),
			},
			featuredProduct: featuredRows[0]
				? {
						id: featuredRows[0].id,
						name: featuredRows[0].name,
						description: featuredRows[0].description,
						stock: featuredRows[0].stock,
						safetyStock: featuredRows[0].safetyStock,
						price: String(featuredRows[0].price),
						costPrice: featuredRows[0].costPrice ? String(featuredRows[0].costPrice) : '0.00',
						categoryName: featuredRows[0].categoryName ?? 'Uncategorized',
						brandName: featuredRows[0].brandName ?? 'Unbranded',
						image: featuredRows[0].imageUrl
							? {
									url: featuredRows[0].imageUrl,
									altText: featuredRows[0].name,
								}
							: null,
					}
				: null,
			categories: categoryRows.map((category) => ({
				id: category.id,
				name: category.name,
				productCount: Number(category.productCount),
			})),
			movements: movementRows.map((movement) => ({
				dateTime: movement.dateTime.toISOString(),
				action: movement.note ?? `${movement.movementType} stock adjustment`,
				productName: movement.productName,
				quantity: movement.quantity,
				balance: movement.balance,
				type: movement.movementType,
			})),
		})
	} catch (error) {
		next(error)
	}
})
