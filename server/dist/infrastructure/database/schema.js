import { pool } from './postgres.js';
export async function initializeDatabase() {
    // Create function for updating timestamps
    await pool.query(`
    CREATE OR REPLACE FUNCTION update_updated_at_column()
    RETURNS TRIGGER AS $$
    BEGIN
      NEW.updated_at = CURRENT_TIMESTAMP;
      RETURN NEW;
    END;
    $$ language 'plpgsql';
  `);
    // Helper to add trigger if it doesn't exist
    const addTrigger = async (tableName) => {
        await pool.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_trigger 
          WHERE tgname = 'update_${tableName}_updated_at'
        ) THEN
          CREATE TRIGGER update_${tableName}_updated_at
          BEFORE UPDATE ON ${tableName}
          FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
        END IF;
      END
      $$;
    `);
    };
    await pool.query(`
    CREATE TABLE IF NOT EXISTS categories (
      id CHAR(36) PRIMARY KEY,
      name VARCHAR(100) NOT NULL UNIQUE,
      slug VARCHAR(120) NOT NULL UNIQUE,
      description TEXT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
    await addTrigger('categories');
    await pool.query(`
    CREATE TABLE IF NOT EXISTS brands (
      id CHAR(36) PRIMARY KEY,
      name VARCHAR(100) NOT NULL UNIQUE,
      logo VARCHAR(500) NULL,
      country VARCHAR(100) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
    await addTrigger('brands');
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
      category_id CHAR(36) NULL REFERENCES categories(id) ON DELETE SET NULL,
      brand_id CHAR(36) NULL REFERENCES brands(id) ON DELETE SET NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
    await addTrigger('products');
    await pool.query(`
    CREATE TABLE IF NOT EXISTS product_images (
      id CHAR(36) PRIMARY KEY,
      image_url TEXT NOT NULL,
      public_id VARCHAR(255) NULL,
      product_id CHAR(36) NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
    await pool.query(`
    CREATE TABLE IF NOT EXISTS stock_movements (
      id CHAR(36) PRIMARY KEY,
      product_id CHAR(36) NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      movement_type VARCHAR(20) NOT NULL CHECK (movement_type IN ('IN', 'OUT', 'ADJUSTMENT')),
      quantity INT NOT NULL,
      balance_after INT NULL,
      note TEXT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
    await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id CHAR(36) PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      email VARCHAR(255) NOT NULL UNIQUE,
      password VARCHAR(255) NOT NULL,
      refresh_token_hash VARCHAR(255) NULL,
      role VARCHAR(10) NOT NULL DEFAULT 'ADMIN' CHECK (role IN ('ADMIN', 'STAFF')),
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
    await addTrigger('users');
    const checkColumn = async (table, column) => {
        const res = await pool.query("SELECT column_name FROM information_schema.columns WHERE table_name = $1 AND column_name = $2", [table, column]);
        return res.rows.length > 0;
    };
    if (!(await checkColumn('users', 'refresh_token_hash'))) {
        await pool.query('ALTER TABLE users ADD COLUMN refresh_token_hash VARCHAR(255) NULL');
    }
    if (!(await checkColumn('users', 'is_email_verified'))) {
        await pool.query('ALTER TABLE users ADD COLUMN is_email_verified BOOLEAN NOT NULL DEFAULT FALSE');
        await pool.query('ALTER TABLE users ADD COLUMN verification_code VARCHAR(10) NULL');
        await pool.query('ALTER TABLE users ADD COLUMN verification_expires_at TIMESTAMP NULL');
    }
    if (!(await checkColumn('categories', 'user_id'))) {
        await pool.query('ALTER TABLE categories ADD COLUMN user_id CHAR(36) NULL');
    }
    if (!(await checkColumn('products', 'user_id'))) {
        await pool.query('ALTER TABLE products ADD COLUMN user_id CHAR(36) NULL');
    }
    if (!(await checkColumn('products', 'image_url'))) {
        await pool.query('ALTER TABLE products ADD COLUMN image_url TEXT NULL');
        await pool.query('ALTER TABLE products ADD COLUMN image_public_id VARCHAR(255) NULL');
    }
    if (!(await checkColumn('stock_movements', 'balance_after'))) {
        await pool.query('ALTER TABLE stock_movements ADD COLUMN balance_after INT NULL');
    }
    try {
        await pool.query(`UPDATE products SET image_url = NULL WHERE image_url IS NOT NULL AND image_url NOT LIKE 'http://%' AND image_url NOT LIKE 'https://%' AND image_url NOT LIKE 'data:image/%'`);
        await pool.query(`DELETE FROM product_images WHERE image_url NOT LIKE 'http://%' AND image_url NOT LIKE 'https://%' AND image_url NOT LIKE 'data:image/%'`);
    }
    catch (err) {
        console.error('Image cleanup migration notice:', err);
    }
    await pool.query('CREATE INDEX IF NOT EXISTS idx_products_active_user_name ON products (is_active, user_id, name)');
    await pool.query('CREATE INDEX IF NOT EXISTS idx_products_category_id ON products (category_id)');
    await pool.query('CREATE INDEX IF NOT EXISTS idx_product_images_product_id ON product_images (product_id)');
    await pool.query(`
    INSERT INTO categories (id, name, slug, description) VALUES
      (gen_random_uuid()::varchar(36), 'Keyrings', 'keyrings', 'Collectible and everyday keyrings'),
      (gen_random_uuid()::varchar(36), 'Ornaments', 'ornaments', 'Decorative ornaments and keepsakes'),
      (gen_random_uuid()::varchar(36), 'Plush Charms', 'plush-charms', 'Soft toy bag charms and mini plushies')
    ON CONFLICT (name) DO NOTHING
  `);
}
