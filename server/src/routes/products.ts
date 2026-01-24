import { Router } from 'express';
import { db } from '../database';
import { authenticateToken, requireAdmin } from '../middleware/auth';

const router = Router();

// Public: List all products
router.get('/', authenticateToken, (req, res) => {
  try {
    const products = db.prepare('SELECT * FROM products ORDER BY name').all();
    res.json(products);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch products' });
  }
});

// Admin: Add product
router.post('/', authenticateToken, requireAdmin, (req, res) => {
  const { name, sku, quantity, location, description, minStock } = req.body;

  if (!name || !sku) {
    return res.status(400).json({ error: 'Name and SKU are required' });
  }

  try {
    const insertTransaction = db.transaction(() => {
      const result = db.prepare(
        'INSERT INTO products (name, sku, quantity, location, description, min_stock) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(name, sku, quantity || 0, location || '', description || '', minStock !== undefined ? minStock : 10);

      const productId = result.lastInsertRowid;

      // Record movement for initial stock
      // Use 'IN' type as it is consistent with adding stock and avoids constraint violations
      const userId = (req as any).user?.id;
      if (userId) {
        db.prepare(
          'INSERT INTO movements (product_id, user_id, type, quantity, reason) VALUES (?, ?, ?, ?, ?)'
        ).run(productId, userId, 'IN', quantity || 0, 'Initial stock on product creation');
      }

      return { id: productId, ...req.body };
    });

    const data = insertTransaction();
    res.status(201).json(data);
  } catch (error: any) {
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return res.status(409).json({ error: 'Product with this SKU already exists' });
    }
    console.error('Create product error:', error);
    res.status(500).json({ error: 'Failed to create product' });
  }
});

// Admin: Update product
router.put('/:id', authenticateToken, requireAdmin, (req, res) => {
  const { id } = req.params;
  const { name, sku, quantity, location, description, minStock } = req.body;

  try {
    const result = db.prepare(
      'UPDATE products SET name = ?, sku = ?, quantity = ?, location = ?, description = ?, min_stock = ? WHERE id = ?'
    ).run(name, sku, quantity, location, description, minStock !== undefined ? minStock : 10, id);

    if (result.changes === 0) {
      return res.status(404).json({ error: 'Product not found' });
    }

    res.json({ message: 'Product updated successfully' });
  } catch (error: any) {
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return res.status(409).json({ error: 'SKU already in use' });
    }
    res.status(500).json({ error: 'Failed to update product' });
  }
});

// Admin: Delete product
router.delete('/:id', authenticateToken, requireAdmin, (req, res) => {
  const { id } = req.params;

  try {
    const result = db.prepare('DELETE FROM products WHERE id = ?').run(id);

    if (result.changes === 0) {
      return res.status(404).json({ error: 'Product not found' });
    }

    res.json({ message: 'Product deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete product' });
  }
});

export default router;
