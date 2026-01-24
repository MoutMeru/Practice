import Database from 'better-sqlite3';
import path from 'path';
import bcrypt from 'bcryptjs';
import fs from 'fs';

// Ensure data directory exists
const dataDir = path.join(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir);
}

const dbPath = path.join(dataDir, 'warehouse.db');
const db = new Database(dbPath);

// Enable foreign keys
db.pragma('foreign_keys = ON');

export function initDatabase() {
  // Users table
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT CHECK(role IN ('admin', 'user')) NOT NULL DEFAULT 'user',
      contact_info TEXT,
      remarks TEXT,
      status TEXT CHECK(status IN ('active', 'inactive')) NOT NULL DEFAULT 'active',
      joined_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Products table
  db.exec(`
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      sku TEXT UNIQUE NOT NULL,
      quantity INTEGER DEFAULT 0 CHECK(quantity >= 0),
      location TEXT,
      description TEXT,
      min_stock INTEGER DEFAULT 10,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Movements table
  db.exec(`
    CREATE TABLE IF NOT EXISTS movements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      user_id INTEGER,
      related_movement_id INTEGER,
      type TEXT CHECK(type IN ('IN', 'OUT', 'RETURN')) NOT NULL,
      quantity INTEGER NOT NULL CHECK(quantity > 0),
      reason TEXT,
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
      FOREIGN KEY (related_movement_id) REFERENCES movements(id) ON DELETE SET NULL
    )
  `);

  // Audit Logs table
  db.exec(`
    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id INTEGER,
      details TEXT,
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    )
  `);

  // Check and apply migrations (simple version for this task)
  // Check if columns exist and add them if not (SQLite doesn't support IF NOT EXISTS for columns in ALTER TABLE easily,
  // but we can check PRAGMA table_info)

  const userColumns = db.pragma('table_info(users)') as any[];
  if (!userColumns.find(c => c.name === 'role')) {
    console.log('Migrating: Adding role to users');
    db.prepare("ALTER TABLE users ADD COLUMN role TEXT CHECK(role IN ('admin', 'user')) NOT NULL DEFAULT 'user'").run();
    // Update existing admin to have role admin
    db.prepare("UPDATE users SET role = 'admin' WHERE username = 'admin'").run();
  }
  if (!userColumns.find(c => c.name === 'contact_info')) {
    console.log('Migrating: Adding contact_info to users');
    db.prepare("ALTER TABLE users ADD COLUMN contact_info TEXT").run();
  }
  if (!userColumns.find(c => c.name === 'remarks')) {
    console.log('Migrating: Adding remarks to users');
    db.prepare("ALTER TABLE users ADD COLUMN remarks TEXT").run();
  }
  if (!userColumns.find(c => c.name === 'joined_at')) {
    console.log('Migrating: Adding joined_at to users');
    db.prepare("ALTER TABLE users ADD COLUMN joined_at DATETIME DEFAULT CURRENT_TIMESTAMP").run();
  }
  if (!userColumns.find(c => c.name === 'status')) {
    console.log('Migrating: Adding status to users');
    db.prepare("ALTER TABLE users ADD COLUMN status TEXT CHECK(status IN ('active', 'inactive')) NOT NULL DEFAULT 'active'").run();
  }

  const movementColumns = db.pragma('table_info(movements)') as any[];
  if (!movementColumns.find(c => c.name === 'user_id')) {
    console.log('Migrating: Adding user_id to movements');
    db.prepare('ALTER TABLE movements ADD COLUMN user_id INTEGER REFERENCES users(id) ON DELETE SET NULL').run();
  }
  if (!movementColumns.find(c => c.name === 'related_movement_id')) {
    console.log('Migrating: Adding related_movement_id to movements');
    db.prepare('ALTER TABLE movements ADD COLUMN related_movement_id INTEGER REFERENCES movements(id) ON DELETE SET NULL').run();
  }

  const productColumns = db.pragma('table_info(products)') as any[];
  if (!productColumns.find(c => c.name === 'location')) {
    console.log('Migrating: Adding location to products');
    db.prepare('ALTER TABLE products ADD COLUMN location TEXT').run();
  }
  if (!productColumns.find(c => c.name === 'min_stock')) {
    console.log('Migrating: Adding min_stock to products');
    db.prepare('ALTER TABLE products ADD COLUMN min_stock INTEGER DEFAULT 10').run();
  }

  // Insert default admin user if not exists
  const adminExists = db.prepare('SELECT id FROM users WHERE username = ?').get('admin');
  if (!adminExists) {
    console.log('Admin user not found. Creating default admin user...');
    const salt = bcrypt.genSaltSync(10);
    const hash = bcrypt.hashSync('admin123', salt);

    db.prepare('INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)')
      .run('admin', hash, 'admin');
    console.log('Default admin user created successfully (admin/admin123).');
  } else {
    console.log('Admin user check passed: User "admin" exists.');
  }
}

export { db };
