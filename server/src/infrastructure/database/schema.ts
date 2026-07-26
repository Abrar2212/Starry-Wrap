import { pool } from './mysql.js'
import type { RowDataPacket } from 'mysql2'

/** Creates the local inventory schema without changing existing records. */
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
      image_url VARCHAR(1000) NOT NULL,
      public_id VARCHAR(255) NULL,
      product_id CHAR(36) NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT fk_images_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    ) ENGINE=InnoDB
  `)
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

  const [balanceColumn] = await pool.query<RowDataPacket[]>('SHOW COLUMNS FROM stock_movements LIKE \'balance_after\'')
  if (balanceColumn.length === 0) {
    await pool.query('ALTER TABLE stock_movements ADD COLUMN balance_after INT NULL AFTER quantity')
  } else if (balanceColumn[0].Null !== 'YES') {
    await pool.query('ALTER TABLE stock_movements MODIFY COLUMN balance_after INT NULL DEFAULT NULL')
    await pool.query('UPDATE stock_movements SET balance_after = NULL WHERE balance_after = 0')
  }

  await pool.query(`
    INSERT IGNORE INTO categories (id, name, slug, description) VALUES
      (UUID(), 'Keyrings', 'keyrings', 'Collectible and everyday keyrings'),
      (UUID(), 'Ornaments', 'ornaments', 'Decorative ornaments and keepsakes'),
      (UUID(), 'Plush Charms', 'plush-charms', 'Soft toy bag charms and mini plushies')
  `)
}
