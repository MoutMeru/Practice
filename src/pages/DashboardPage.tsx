import React, { useEffect, useState } from 'react';
import { Package, AlertTriangle, Box, BarChart2 } from 'lucide-react';
import api from '../services/api';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

interface DashboardStats {
  totalSku: number;
  totalQuantity: number;
  lowStockCount: number;
  lowStockItems: any[];
}

type Period = 'day' | 'week' | 'month' | 'year';

const DashboardPage = () => {
  const [stats, setStats] = useState<DashboardStats>({
    totalSku: 0,
    totalQuantity: 0,
    lowStockCount: 0,
    lowStockItems: []
  });
  const [trendsData, setTrendsData] = useState<any[]>([]);
  const [period, setPeriod] = useState<Period>('day');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const statsData = await api.getDashboardStats();
        if (statsData) {
          setStats(statsData);
        }
      } catch (error) {
        console.error('Error fetching dashboard stats:', error);
      }
    };

    fetchDashboardData();
  }, []);

  useEffect(() => {
    const fetchTrends = async () => {
      try {
        const data = await api.getMovementTrends(period);
        setTrendsData(data || []);
      } catch (error) {
        console.error('Error fetching trends:', error);
        setTrendsData([]);
      } finally {
        setLoading(false);
      }
    };

    fetchTrends();
  }, [period]);

  const formatXAxis = (tickItem: string) => {
    if (!tickItem) return '';

    if (period === 'week') {
      if (tickItem.includes('W')) {
        const parts = tickItem.split('W');
        if (parts.length === 2) {
            return `Week ${parts[1]}`;
        }
      }
      // Fallback for old format or if split fails
      if (tickItem.includes('-')) {
        const parts = tickItem.split('-');
        if (parts.length === 2) {
          return `Week ${parts[1]}`;
        }
      }
    }

    if (period === 'month' && tickItem.includes('-')) {
        // Format "YYYY-MM" to "YYYY-MM" (keep as is or simplify)
        return tickItem;
    }

    // For day, keep "YYYY-MM-DD" or maybe simplify if needed
    return tickItem;
  };

  if (loading && !stats.totalSku) {
    return <div className="p-8 text-center text-slate-500">Loading dashboard...</div>;
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-800 mb-6">Dashboard</h1>

      {/* Top Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        {/* Total SKUs */}
        <div className="bg-white rounded-lg shadow p-6 flex items-center">
          <div className="p-3 rounded-full bg-blue-100 text-blue-600 mr-4">
            <Package size={24} />
          </div>
          <div>
            <p className="text-sm font-medium text-slate-500">Total SKUs</p>
            <p className="text-2xl font-bold text-slate-900">{stats.totalSku}</p>
            <p className="text-xs text-slate-400">Unique Products</p>
          </div>
        </div>

        {/* Total Inventory */}
        <div className="bg-white rounded-lg shadow p-6 flex items-center">
          <div className="p-3 rounded-full bg-green-100 text-green-600 mr-4">
            <Box size={24} />
          </div>
          <div>
            <p className="text-sm font-medium text-slate-500">Total Inventory</p>
            <p className="text-2xl font-bold text-slate-900">{stats.totalQuantity}</p>
            <p className="text-xs text-slate-400">Total Items in Stock</p>
          </div>
        </div>

        {/* Low Stock Alerts */}
        <div className="bg-white rounded-lg shadow p-6 flex items-center">
          <div className="p-3 rounded-full bg-red-100 text-red-600 mr-4">
            <AlertTriangle size={24} />
          </div>
          <div>
            <p className="text-sm font-medium text-slate-500">Low Stock Alerts</p>
            <p className="text-2xl font-bold text-slate-900">{stats.lowStockCount}</p>
            <p className="text-xs text-red-500">Products below min stock</p>
          </div>
        </div>
      </div>

      {/* Trends Chart */}
      <div className="bg-white rounded-lg shadow p-6 mb-8">
        <div className="flex justify-between items-center mb-6">
          <div className="flex items-center gap-2">
            <BarChart2 className="text-slate-500" size={20} />
            <h2 className="text-lg font-medium text-slate-800">Inventory Movement Trends</h2>
          </div>
          <div className="flex bg-slate-100 rounded-lg p-1">
            {(['day', 'week', 'month', 'year'] as Period[]).map((p) => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                className={`px-3 py-1 rounded-md text-sm font-medium transition-colors ${
                  period === p
                    ? 'bg-white text-slate-800 shadow-sm'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                {p.charAt(0).toUpperCase() + p.slice(1)}
              </button>
            ))}
          </div>
        </div>

        <div className="h-80 w-full">
          {!trendsData || trendsData.length === 0 ? (
            <div className="h-full flex items-center justify-center text-slate-400">
              No data for this period
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trendsData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="date"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 12, fill: '#64748b' }}
                  tickFormatter={formatXAxis}
                  tickMargin={10}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 12, fill: '#64748b' }}
                />
                <Tooltip
                  contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                  labelFormatter={(label) => formatXAxis(label)}
                />
                <Legend />
                <Bar dataKey="in" name="In Stock" fill="#22c55e" radius={[4, 4, 0, 0]} barSize={30} />
                <Bar dataKey="out" name="Out Stock" fill="#f97316" radius={[4, 4, 0, 0]} barSize={30} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Low Stock List */}
      {stats.lowStockItems && stats.lowStockItems.length > 0 && (
        <div className="bg-white rounded-lg shadow overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center gap-2">
             <AlertTriangle className="text-red-500" size={20} />
             <h2 className="text-lg font-medium text-slate-900">Critical Stock Warnings</h2>
          </div>
          <table className="min-w-full divide-y divide-slate-200">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase">SKU</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase">Product</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase">Current</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase">Min</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-slate-200">
              {stats.lowStockItems.map((item) => (
                <tr key={item.id} className="bg-red-50">
                   <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-slate-900">{item.sku}</td>
                   <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-800">{item.name}</td>
                   <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-red-700">{item.quantity}</td>
                   <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">{item.min_stock}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default DashboardPage;
