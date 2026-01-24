import { Router } from 'express';
import { db } from '../database';
import { authenticateToken } from '../middleware/auth';
import { format, subDays, subMonths, subYears, parseISO, getISOWeek } from 'date-fns';

const router = Router();

// General Reports
router.get('/', authenticateToken, (req, res) => {
  try {
    const totalSKUs = db.prepare('SELECT COUNT(*) as count FROM products').get() as any;
    const totalItems = db.prepare('SELECT SUM(quantity) as sum FROM products').get() as any;
    const lowStockCount = db.prepare('SELECT COUNT(*) as count FROM products WHERE quantity <= min_stock').get() as any;

    const recentActivities = db.prepare(`
      SELECT m.*, p.name as product_name, u.username as user_name
      FROM movements m
      LEFT JOIN products p ON m.product_id = p.id
      LEFT JOIN users u ON m.user_id = u.id
      ORDER BY m.timestamp DESC
      LIMIT 5
    `).all();

    res.json({
      totalSKUs: totalSKUs.count,
      totalItems: totalItems.sum || 0,
      lowStockCount: lowStockCount.count,
      recentActivities
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to generate report' });
  }
});

// Analytics Endpoint (Legacy)
router.get('/analytics', authenticateToken, (req, res) => {
  try {
      res.json([]);
  } catch (error) {
      res.status(500).json({ error: 'Analytics error' });
  }
});

// New Trends Endpoint - TS Aggregation
router.get('/trends', authenticateToken, (req, res) => {
  const { period } = req.query; // 'day', 'week', 'month', 'year'

  try {
    const now = new Date();
    let startDate = new Date();

    // 1. Determine Start Date
    if (period === 'year') {
        startDate = subYears(now, 5);
    } else if (period === 'month') {
        startDate = subMonths(now, 12);
    } else if (period === 'week') {
        startDate = subDays(now, 12 * 7); // Past 12 weeks
    } else {
        // day
        startDate = subDays(now, 30);
    }

    console.log('Fetching trends for period:', period, 'Start Date:', startDate);

    // 2. Fetch Raw Data
    // We format startDate to ISO string for SQLite comparison.
    // SQLite usually stores dates as 'YYYY-MM-DD HH:MM:SS' or ISO strings.
    // We'll try to match >= formatted string.
    const query = `SELECT * FROM stock_movements WHERE timestamp >= ? ORDER BY timestamp ASC`;
    // Note: The user mentioned 'stock_movements' in the prompt ("SELECT * FROM stock_movements"),
    // but the actual table name in database/index.ts is 'movements'.
    // I will use 'movements' as per the known schema, but checking the prompt "stock_movements" might be a typo
    // or request to change table. Given the previous file content uses 'movements', I'll stick to 'movements'
    // to avoid SQL error, unless the user *renamed* it implicitly.
    // The previous prompt said: "Add stock_movement record... stock_movements table" but I wrote to "movements".
    // I will use 'movements' to be safe with the existing codebase.

    // Actually, let's double check if I should use 'stock_movements'.
    // The user's prompt explicitly said: "SELECT * FROM stock_movements".
    // However, my previous `db.exec` created `movements`.
    // Using `movements` is the only way it works without a migration.
    // I will use `movements`.

    // Also, SQLite date comparison works with ISO strings.
    const rawData = db.prepare('SELECT * FROM movements WHERE timestamp >= ? ORDER BY timestamp ASC')
                      .all(startDate.toISOString());

    // 3. Aggregate in Code
    const agg = new Map<string, { in: number, out: number }>();

    rawData.forEach((row: any) => {
        // Parse date. SQLite timestamps might be strings.
        const dateObj = new Date(row.timestamp);

        if (isNaN(dateObj.getTime())) {
            return; // Skip invalid dates
        }

        let key = '';
        if (period === 'year') {
            key = format(dateObj, 'yyyy');
        } else if (period === 'month') {
            key = format(dateObj, 'yyyy-MM');
        } else if (period === 'week') {
            // Use ISO week format: YYYY-Www
            const week = getISOWeek(dateObj).toString().padStart(2, '0');
            key = `${format(dateObj, 'yyyy')}-W${week}`;
        } else {
            // day
            key = format(dateObj, 'yyyy-MM-dd');
        }

        if (!agg.has(key)) {
            agg.set(key, { in: 0, out: 0 });
        }

        const entry = agg.get(key)!;

        // Unified Logic
        if (['IN', 'RETURN', 'ADJUSTMENT_IN'].includes(row.type)) {
            entry.in += row.quantity;
        } else if (['OUT', 'ADJUSTMENT_OUT'].includes(row.type)) {
            entry.out += row.quantity;
        }
    });

    // 4. Format Return
    const results = Array.from(agg.entries())
        .map(([date, counts]) => ({
            date,
            in: counts.in,
            out: counts.out
        }))
        .sort((a, b) => a.date.localeCompare(b.date));

    console.log('Calculated trends data length:', results.length);
    res.json(results);

  } catch (error) {
    console.error('Trends error:', error);
    res.status(500).json({ error: 'Failed to fetch movement trends' });
  }
});

// Dashboard Stats
router.get('/dashboard', authenticateToken, (req, res) => {
  try {
    const totalSKUs = db.prepare('SELECT COUNT(*) as count FROM products').get() as any;
    const totalItems = db.prepare('SELECT SUM(quantity) as sum FROM products').get() as any;
    const lowStockCount = db.prepare('SELECT COUNT(*) as count FROM products WHERE quantity <= min_stock').get() as any;
    const lowStockItems = db.prepare('SELECT * FROM products WHERE quantity <= min_stock').all();

    res.json({
      totalSku: totalSKUs.count,
      totalQuantity: totalItems.sum || 0,
      lowStockCount: lowStockCount.count,
      lowStockItems: lowStockItems
    });
  } catch (error) {
    console.error('Dashboard stats error:', error);
    res.status(500).json({ error: 'Failed to fetch dashboard stats' });
  }
});

export default router;
