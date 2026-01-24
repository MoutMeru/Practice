import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { db } from '../database';
import { authenticateToken, requireAdmin } from '../middleware/auth';

const router = Router();

// List all users
router.get('/', authenticateToken, requireAdmin, (req, res) => {
  try {
    const users = db.prepare('SELECT id, username, role, status, contact_info, remarks, joined_at, created_at FROM users').all();
    res.json(users);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

// Update user
router.put('/:id', authenticateToken, requireAdmin, (req, res) => {
  const userId = parseInt(req.params.id as string);
  const { password, contact_info, remarks, status } = req.body;

  if (isNaN(userId)) {
    return res.status(400).json({ error: 'Invalid user ID' });
  }

  try {
    const user = db.prepare('SELECT id FROM users WHERE id = ?').get(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    if (password) {
      const salt = bcrypt.genSaltSync(10);
      const hash = bcrypt.hashSync(password, salt);
      db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hash, userId);
    }

    if (status && ['active', 'inactive'].includes(status)) {
       // Prevent deactivating the only admin or yourself if needed, but for now simple update
       db.prepare('UPDATE users SET status = ? WHERE id = ?').run(status, userId);
    }

    db.prepare('UPDATE users SET contact_info = ?, remarks = ? WHERE id = ?')
      .run(contact_info || null, remarks || null, userId);

    res.json({ message: 'User updated successfully' });
  } catch (error) {
    console.error('Update user error:', error);
    res.status(500).json({ error: 'Failed to update user' });
  }
});

// Get user movement history
router.get('/:id/history', authenticateToken, requireAdmin, (req, res) => {
  const userId = parseInt(req.params.id as string);
  if (isNaN(userId)) {
    return res.status(400).json({ error: 'Invalid user ID' });
  }

  try {
    const movements = db.prepare(`
      SELECT m.*, p.name as product_name, p.sku as product_sku
      FROM movements m
      LEFT JOIN products p ON m.product_id = p.id
      WHERE m.user_id = ?
      ORDER BY m.timestamp DESC
    `).all(userId);
    res.json(movements);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch user history' });
  }
});

// Create user
router.post('/', authenticateToken, requireAdmin, (req, res) => {
  const { username, password, role, contact_info, remarks } = req.body;

  if (!username || !password || !role) {
    return res.status(400).json({ error: 'Username, password, and role are required' });
  }

  if (!['admin', 'user'].includes(role)) {
    return res.status(400).json({ error: 'Invalid role' });
  }

  try {
    const existingUser = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
    if (existingUser) {
      return res.status(400).json({ error: 'Username already exists' });
    }

    const salt = bcrypt.genSaltSync(10);
    const hash = bcrypt.hashSync(password, salt);

    const result = db.prepare(
      'INSERT INTO users (username, password_hash, role, contact_info, remarks) VALUES (?, ?, ?, ?, ?)'
    ).run(username, hash, role, contact_info || null, remarks || null);

    res.status(201).json({
      message: 'User created successfully',
      user: { id: result.lastInsertRowid, username, role, contact_info, remarks }
    });
  } catch (error) {
    console.error('Create user error:', error);
    res.status(500).json({ error: 'Failed to create user' });
  }
});

// Delete user
router.delete('/:id', authenticateToken, requireAdmin, (req, res) => {
  const userIdToDelete = parseInt(req.params.id as string);
  const currentUserId = req.user?.id;

  if (isNaN(userIdToDelete)) {
    return res.status(400).json({ error: 'Invalid user ID' });
  }

  if (userIdToDelete === currentUserId) {
    return res.status(400).json({ error: 'Cannot delete yourself' });
  }

  try {
    const result = db.prepare('DELETE FROM users WHERE id = ?').run(userIdToDelete);

    if (result.changes === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({ message: 'User deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete user' });
  }
});

export default router;
