import mysql from 'mysql2/promise'
import { env } from '../../config/env.js'
import { pool } from './mysql.js'
import type { RowDataPacket } from 'mysql2'

export async function initializeDatabase() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS categories (
      id CHAR(36) PRIMARY KEY,
      name VARCHAR(100) NOT NULL UNIQUE,
      slug VARCHAR(120) NOT NULL UNIQUE,
      description TEXT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB
  `)

  await pool.query(`
    CREATE TABLE IF NOT EXISTS brands (
      id CHAR(36) PRIMARY KEY,
      name VARCHAR(100) NOT NULL UNIQUE,
      logo VARCHAR(500) NULL,
      country VARCHAR(100) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB
  `)

  await pool.query(`
    CREATE TABLE IF NOT EXISTS products (
      id CHAR(36) PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      slug VARCHAR(255) NOT NULL UNIQUE,
      description TEXT NULL,
      sku VARCHAR(100) NOT NULL UNIQUE,
      barcode VARCHAR(100) NULL,
      price DECIMAL(10,2) NOT NULL DEFAULT 0,
      cost_price DECIMAL(10,2) NULL,
      stock INT NOT NULL DEFAULT 0,
      minimum_stock INT NOT NULL DEFAULT 5,
      weight DECIMAL(8,2) NULL,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      category_id CHAR(36) NULL,
      brand_id CHAR(36) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      CONSTRAINT fk_products_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL,
      CONSTRAINT fk_products_brand FOREIGN KEY (brand_id) REFERENCES brands(id) ON DELETE SET NULL
    ) ENGINE=InnoDB
  `)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS product_images (
      id CHAR(36) PRIMARY KEY,
      image_url LONGTEXT NOT NULL,
      public_id VARCHAR(255) NULL,
      product_id CHAR(36) NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT fk_images_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    ) ENGINE=InnoDB
  `)
  try {
    await pool.query(`ALTER TABLE product_images MODIFY COLUMN image_url LONGTEXT NOT NULL`)
  } catch (err) {
    // Column already LONGTEXT
  }
  await pool.query(`
    CREATE TABLE IF NOT EXISTS stock_movements (
      id CHAR(36) PRIMARY KEY,
      product_id CHAR(36) NOT NULL,
      movement_type ENUM('IN', 'OUT', 'ADJUSTMENT') NOT NULL,
      quantity INT NOT NULL,
      balance_after INT NULL,
      note TEXT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT fk_movements_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    ) ENGINE=InnoDB
  `)

  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id CHAR(36) PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      email VARCHAR(255) NOT NULL UNIQUE,
      password VARCHAR(255) NOT NULL,
      refresh_token_hash VARCHAR(255) NULL,
      role ENUM('ADMIN', 'STAFF') NOT NULL DEFAULT 'ADMIN',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB
  `)

  const [refreshTokenColumn] = await pool.query<RowDataPacket[]>('SHOW COLUMNS FROM users LIKE \'refresh_token_hash\'')
  if (refreshTokenColumn.length === 0) {
    await pool.query('ALTER TABLE users ADD COLUMN refresh_token_hash VARCHAR(255) NULL AFTER password')
  }

  const [verifiedCol] = await pool.query<RowDataPacket[]>('SHOW COLUMNS FROM users LIKE \'is_email_verified\'')
  if (verifiedCol.length === 0) {
    await pool.query('ALTER TABLE users ADD COLUMN is_email_verified BOOLEAN NOT NULL DEFAULT FALSE AFTER refresh_token_hash')
    await pool.query('ALTER TABLE users ADD COLUMN verification_code VARCHAR(10) NULL AFTER is_email_verified')
    await pool.query('ALTER TABLE users ADD COLUMN verification_expires_at TIMESTAMP NULL AFTER verification_code')
  }

  const [catUserCol] = await pool.query<RowDataPacket[]>('SHOW COLUMNS FROM categories LIKE \'user_id\'')
  if (catUserCol.length === 0) {
    await pool.query('ALTER TABLE categories ADD COLUMN user_id CHAR(36) NULL AFTER description')
  }

  const [prodUserCol] = await pool.query<RowDataPacket[]>('SHOW COLUMNS FROM products LIKE \'user_id\'')
  if (prodUserCol.length === 0) {
    await pool.query('ALTER TABLE products ADD COLUMN user_id CHAR(36) NULL AFTER brand_id')
  }

  const [prodImgUrlCol] = await pool.query<RowDataPacket[]>('SHOW COLUMNS FROM products LIKE \'image_url\'')
  if (prodImgUrlCol.length === 0) {
    await pool.query('ALTER TABLE products ADD COLUMN image_url LONGTEXT NULL AFTER description')
    await pool.query('ALTER TABLE products ADD COLUMN image_public_id VARCHAR(255) NULL AFTER image_url')
  }

  const [balanceColumn] = await pool.query<RowDataPacket[]>('SHOW COLUMNS FROM stock_movements LIKE \'balance_after\'')
  if (balanceColumn.length === 0) {
    await pool.query('ALTER TABLE stock_movements ADD COLUMN balance_after INT NULL AFTER quantity')
  } else if (balanceColumn[0].Null !== 'YES') {
    await pool.query('ALTER TABLE stock_movements MODIFY COLUMN balance_after INT NULL DEFAULT NULL')
    await pool.query('UPDATE stock_movements SET balance_after = NULL WHERE balance_after = 0')
  }

  try {
    await pool.query(`UPDATE products SET image_url = NULL WHERE image_url IS NOT NULL AND image_url NOT LIKE 'http://%' AND image_url NOT LIKE 'https://%' AND image_url NOT LIKE 'data:image/%'`)
    await pool.query(`DELETE FROM product_images WHERE image_url NOT LIKE 'http://%' AND image_url NOT LIKE 'https://%' AND image_url NOT LIKE 'data:image/%'`)
  } catch (err) {
    console.error('Image cleanup migration notice:', err)
  }

  // Create performance indexes if missing
  const addIndex = async (table: string, idxName: string, sql: string) => {
    try {
      const [rows] = await pool.query<RowDataPacket[]>(
        `SELECT INDEX_NAME FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?`,
        [table, idxName]
      )
      if (rows.length === 0) {
        await pool.query(sql)
      }
    } catch (e) {
      // Ignore index creation error
    }
  }

  await addIndex('products', 'idx_products_active_user_name', 'CREATE INDEX idx_products_active_user_name ON products (is_active, user_id, name)')
  await addIndex('products', 'idx_products_category_id', 'CREATE INDEX idx_products_category_id ON products (category_id)')
  await addIndex('product_images', 'idx_product_images_product_id', 'CREATE INDEX idx_product_images_product_id ON product_images (product_id)')

  await pool.query(`
    INSERT IGNORE INTO categories (id, name, slug, description) VALUES
      (UUID(), 'Keyrings', 'keyrings', 'Collectible and everyday keyrings'),
      (UUID(), 'Ornaments', 'ornaments', 'Decorative ornaments and keepsakes'),
      (UUID(), 'Plush Charms', 'plush-charms', 'Soft toy bag charms and mini plushies')
  `)
}
