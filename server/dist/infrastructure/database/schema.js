import { pool } from './postgres.js';
export async function initializeDatabase() {
    // Single batched DDL round-trip to avoid ~25 sequential SSL round-trips on cold start
    await pool.query(`
    CREATE OR REPLACE FUNCTION update_updated_at_column()
    RETURNS TRIGGER AS $$
    BEGIN
      NEW.updated_at = CURRENT_TIMESTAMP;
      RETURN NEW;
    END;
    $$ language 'plpgsql';

    CREATE TABLE IF NOT EXISTS categories (
      id CHAR(36) PRIMARY KEY,
      name VARCHAR(100) NOT NULL UNIQUE,
      slug VARCHAR(120) NOT NULL UNIQUE,
      description TEXT NULL,
      user_id CHAR(36) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS brands (
      id CHAR(36) PRIMARY KEY,
      name VARCHAR(100) NOT NULL UNIQUE,
      logo VARCHAR(500) NULL,
      country VARCHAR(100) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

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
      user_id CHAR(36) NULL,
      image_url TEXT NULL,
      image_public_id VARCHAR(255) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS product_images (
      id CHAR(36) PRIMARY KEY,
      image_url TEXT NOT NULL,
      public_id VARCHAR(255) NULL,
      product_id CHAR(36) NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS stock_movements (
      id CHAR(36) PRIMARY KEY,
      product_id CHAR(36) NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      movement_type VARCHAR(20) NOT NULL CHECK (movement_type IN ('IN', 'OUT', 'ADJUSTMENT')),
      quantity INT NOT NULL,
      balance_after INT NULL,
      note TEXT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS users (
      id CHAR(36) PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      email VARCHAR(255) NOT NULL UNIQUE,
      password VARCHAR(255) NOT NULL,
      refresh_token_hash VARCHAR(255) NULL,
      is_email_verified BOOLEAN NOT NULL DEFAULT FALSE,
      verification_code VARCHAR(10) NULL,
      verification_expires_at TIMESTAMP NULL,
      role VARCHAR(10) NOT NULL DEFAULT 'ADMIN' CHECK (role IN ('ADMIN', 'STAFF')),
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    ALTER TABLE users ADD COLUMN IF NOT EXISTS refresh_token_hash VARCHAR(255) NULL;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS is_email_verified BOOLEAN NOT NULL DEFAULT FALSE;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS verification_code VARCHAR(10) NULL;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS verification_expires_at TIMESTAMP NULL;
    ALTER TABLE categories ADD COLUMN IF NOT EXISTS user_id CHAR(36) NULL;
    ALTER TABLE products ADD COLUMN IF NOT EXISTS user_id CHAR(36) NULL;
    ALTER TABLE products ADD COLUMN IF NOT EXISTS image_url TEXT NULL;
    ALTER TABLE products ADD COLUMN IF NOT EXISTS image_public_id VARCHAR(255) NULL;
    ALTER TABLE stock_movements ADD COLUMN IF NOT EXISTS balance_after INT NULL;

    DO $$
    DECLARE
      t TEXT;
    BEGIN
      FOREACH t IN ARRAY ARRAY['categories', 'brands', 'products', 'users']
      LOOP
        IF NOT EXISTS (
          SELECT 1 FROM pg_trigger WHERE tgname = 'update_' || t || '_updated_at'
        ) THEN
          EXECUTE format(
            'CREATE TRIGGER update_%I_updated_at BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION update_updated_at_column()',
            t, t
          );
        END IF;
      END LOOP;
    END
    $$;

    CREATE INDEX IF NOT EXISTS idx_products_active_user_name ON products (is_active, user_id, name);
    CREATE INDEX IF NOT EXISTS idx_products_category_id ON products (category_id);
    CREATE INDEX IF NOT EXISTS idx_product_images_product_id ON product_images (product_id);

    INSERT INTO categories (id, name, slug, description) VALUES
      (gen_random_uuid()::varchar(36), 'Keyrings', 'keyrings', 'Collectible and everyday keyrings'),
      (gen_random_uuid()::varchar(36), 'Ornaments', 'ornaments', 'Decorative ornaments and keepsakes'),
      (gen_random_uuid()::varchar(36), 'Plush Charms', 'plush-charms', 'Soft toy bag charms and mini plushies')
    ON CONFLICT (name) DO NOTHING;
  `);
}
