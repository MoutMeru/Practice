import { Router } from 'express';
import { db } from '../database';
import { authenticateToken } from '../middleware/auth';

const router = Router();

// List movements (Combined with Audit Logs)
router.get('/', authenticateToken, (req, res) => {
  try {
    // Combine standard movements and audit logs
    const movements = db.prepare(`
      SELECT
        m.id,
        m.type,
        m.quantity,
        m.reason,
        m.timestamp,
        p.name as product_name,
        p.sku as product_sku,
        u.username as user_name,
        'movement' as record_type
      FROM movements m
      LEFT JOIN products p ON m.product_id = p.id
      LEFT JOIN users u ON m.user_id = u.id

      UNION ALL

      SELECT
        a.id,
        a.action as type,
        0 as quantity,
        a.details as reason,
        a.timestamp,
        CASE WHEN a.entity_type = 'product' THEN (SELECT name FROM products WHERE id = a.entity_id) ELSE NULL END as product_name,
        CASE WHEN a.entity_type = 'product' THEN (SELECT sku FROM products WHERE id = a.entity_id) ELSE NULL END as product_sku,
        u.username as user_name,
        'audit' as record_type
      FROM audit_logs a
      LEFT JOIN users u ON a.user_id = u.id

      ORDER BY timestamp DESC
    `).all();

    res.json(movements);
  } catch (error) {
    console.error('Fetch movements error:', error);
    res.status(500).json({ error: 'Failed to fetch movements' });
  }
});

// Create movement (IN/OUT/RETURN/EXCHANGE)
router.post('/', authenticateToken, (req, res) => {
  const { product_id, related_product_id, type, quantity, reason } = req.body;
  const user_id = req.user?.id;

  if (!type || !quantity || quantity <= 0) {
    return res.status(400).json({ error: 'Invalid movement data: Quantity must be positive' });
  }

  if (!['IN', 'OUT', 'RETURN', 'EXCHANGE'].includes(type)) {
    return res.status(400).json({ error: 'Invalid movement type' });
  }

  // Transaction for all movement types
  const processMovement = db.transaction(() => {
    if (type === 'EXCHANGE') {
      // EXCHANGE LOGIC (Updated: Transfer logic)
      // related_product_id = From Product (Source, Stock -)
      // product_id = To Product (Destination, Stock +)

      if (!product_id || !related_product_id) {
        throw new Error('Exchange requires both products (From and To)');
      }

      // 1. Handle From Product (Stock Decrease -> OUT)
      const fromProduct = db.prepare('SELECT quantity FROM products WHERE id = ?').get(related_product_id) as any;
      if (!fromProduct) throw new Error('From Product not found');

      if (fromProduct.quantity < quantity) throw new Error(`Insufficient stock for From Product (Stock: ${fromProduct.quantity})`);

      const fromResult = db.prepare(
        'INSERT INTO movements (product_id, user_id, type, quantity, reason) VALUES (?, ?, ?, ?, ?)'
      ).run(related_product_id, user_id, 'OUT', quantity, reason || 'Exchange From');

      db.prepare('UPDATE products SET quantity = ? WHERE id = ?').run(fromProduct.quantity - quantity, related_product_id);

      // 2. Handle To Product (Stock Increase -> IN)
      const toProduct = db.prepare('SELECT quantity FROM products WHERE id = ?').get(product_id) as any;
      if (!toProduct) throw new Error('To Product not found');

      db.prepare(
        'INSERT INTO movements (product_id, user_id, related_movement_id, type, quantity, reason) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(product_id, user_id, fromResult.lastInsertRowid, 'IN', quantity, reason || 'Exchange To');

      db.prepare('UPDATE products SET quantity = ? WHERE id = ?').run(toProduct.quantity + quantity, product_id);

    } else {
      // STANDARD LOGIC (IN, OUT, RETURN)
      if (!product_id) throw new Error('Product ID is required');

      const product = db.prepare('SELECT quantity FROM products WHERE id = ?').get(product_id) as any;
      if (!product) throw new Error('Product not found');

      if (type === 'OUT' && product.quantity < quantity) {
        throw new Error(`Insufficient stock (Current: ${product.quantity})`);
      }

      // Insert movement
      db.prepare(
        'INSERT INTO movements (product_id, user_id, type, quantity, reason) VALUES (?, ?, ?, ?, ?)'
      ).run(product_id, user_id, type, quantity, reason || 'Manual Operation');

      // Update stock
      const newQuantity = (type === 'IN' || type === 'RETURN') ? product.quantity + quantity : product.quantity - quantity;
      db.prepare('UPDATE products SET quantity = ? WHERE id = ?').run(newQuantity, product_id);
    }
  });

  try {
    processMovement();
    res.status(201).json({ message: 'Operation successful' });
  } catch (error: any) {
    console.error('Movement Error:', error.message);
    if (error.message.includes('not found')) return res.status(404).json({ error: error.message });
    if (error.message.includes('Insufficient stock') || error.message.includes('requires both')) return res.status(400).json({ error: error.message });
    res.status(500).json({ error: 'Failed to process operation' });
  }
});

export default router;
