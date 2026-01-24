import React, { useState, useEffect, useRef } from 'react';
import { Product } from '../types';
import { useAuth } from '../context/AuthContext';
import { ArrowDownLeft, ArrowUpRight, RotateCcw, CheckCircle, AlertCircle, RefreshCw, ScanBarcode } from 'lucide-react';
import api from '../services/api';

const OperationsPage = () => {
  const { user } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Scanner state
  const [scanQuery, setScanQuery] = useState('');
  const qtyInputRef = useRef<HTMLInputElement>(null);

  const [formData, setFormData] = useState({
    productId: '',
    type: 'IN', // IN, OUT, RETURN, EXCHANGE
    quantity: '' as any,
    returnProductId: '', // For exchange
    outProductId: ''    // For exchange (maps to productId or separate field)
  });

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const data = await api.getAllProducts();
        setProducts(data);
      } catch (error) {
        console.error('Error fetching products:', error);
      }
    };
    fetchProducts();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      if (formData.type === 'EXCHANGE') {
        if (!formData.returnProductId || !formData.outProductId) {
           throw new Error('Please select both products for exchange');
        }
        // Unified API call for Exchange
        await api.createMovement({
          type: 'EXCHANGE',
          product_id: parseInt(formData.outProductId),      // To Product
          related_product_id: parseInt(formData.returnProductId), // From Product
          quantity: formData.quantity,
          userId: user.id,
          reason: 'Exchange'
        });
      } else {
        if (!formData.productId) {
            throw new Error('Please select a product');
        }
        await api.createMovement({
          product_id: parseInt(formData.productId),
          type: formData.type as 'IN' | 'OUT' | 'RETURN',
          quantity: formData.quantity,
          userId: user.id,
          reason: 'Manual Operation'
        });
      }

      setSuccess('Operation successful!');
      // Reset form but keep type
      setFormData(prev => ({
          ...prev,
          quantity: '',
          productId: '',
          returnProductId: '',
          outProductId: ''
      }));

      setTimeout(() => setSuccess(null), 3000);
    } catch (err: any) {
      console.error(err);
      setError(err.response?.data?.error || err.message || 'Operation failed');
    } finally {
      setLoading(false);
    }
  };

  const selectedProduct = products.find(p => p.id === parseInt(formData.productId));
  const selectedReturnProduct = products.find(p => p.id === parseInt(formData.returnProductId));
  const selectedOutProduct = products.find(p => p.id === parseInt(formData.outProductId));

  const handleScan = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const foundProduct = products.find(p => p.sku.toLowerCase() === scanQuery.toLowerCase());

      if (foundProduct) {
        setFormData(prev => ({ ...prev, productId: foundProduct.id.toString() }));
        setScanQuery('');
        // Focus quantity input
        if (qtyInputRef.current) {
          qtyInputRef.current.focus();
        }
      } else {
        setError(`Product with SKU "${scanQuery}" not found.`);
        setScanQuery('');
      }
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      <h1 className="text-2xl font-bold text-slate-800 mb-6">Inventory Control</h1>

      <div className="bg-white rounded-lg shadow-md overflow-hidden">
        <div className="p-6">
          {success && (
            <div className="mb-6 bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded flex items-center gap-2">
              <CheckCircle size={20} />
              {success}
            </div>
          )}

          {error && (
            <div className="mb-6 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded flex items-center gap-2">
              <AlertCircle size={20} />
              {error}
            </div>
          )}

          <div className="mb-8 p-4 bg-slate-50 border border-slate-200 rounded-lg">
            <label className="block text-sm font-medium text-slate-700 mb-2 flex items-center gap-2">
              <ScanBarcode size={18} />
              Scan Barcode / SKU
            </label>
            <input
              type="text"
              value={scanQuery}
              onChange={(e) => setScanQuery(e.target.value)}
              onKeyDown={handleScan}
              placeholder="Scan or type SKU and press Enter..."
              className="block w-full border border-slate-300 rounded-md shadow-sm py-3 px-4 focus:outline-none focus:ring-blue-500 focus:border-blue-500 text-lg"
              autoFocus
            />
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Operation Type</label>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <button
                  type="button"
                  onClick={() => setFormData({...formData, type: 'IN'})}
                  className={`flex flex-col items-center justify-center gap-2 p-3 rounded-lg border-2 transition-all ${
                    formData.type === 'IN'
                      ? 'border-green-500 bg-green-50 text-green-700 font-medium'
                      : 'border-slate-200 hover:border-slate-300 text-slate-600'
                  }`}
                >
                  <ArrowDownLeft size={20} />
                  Stock IN
                </button>
                <button
                  type="button"
                  onClick={() => setFormData({...formData, type: 'OUT'})}
                  className={`flex flex-col items-center justify-center gap-2 p-3 rounded-lg border-2 transition-all ${
                    formData.type === 'OUT'
                      ? 'border-blue-500 bg-blue-50 text-blue-700 font-medium'
                      : 'border-slate-200 hover:border-slate-300 text-slate-600'
                  }`}
                >
                  <ArrowUpRight size={20} />
                  Stock OUT
                </button>
                <button
                  type="button"
                  onClick={() => setFormData({...formData, type: 'RETURN'})}
                  className={`flex flex-col items-center justify-center gap-2 p-3 rounded-lg border-2 transition-all ${
                    formData.type === 'RETURN'
                      ? 'border-orange-500 bg-orange-50 text-orange-700 font-medium'
                      : 'border-slate-200 hover:border-slate-300 text-slate-600'
                  }`}
                >
                  <RotateCcw size={20} />
                  Return
                </button>
                <button
                  type="button"
                  onClick={() => setFormData({...formData, type: 'EXCHANGE'})}
                  className={`flex flex-col items-center justify-center gap-2 p-3 rounded-lg border-2 transition-all ${
                    formData.type === 'EXCHANGE'
                      ? 'border-purple-500 bg-purple-50 text-purple-700 font-medium'
                      : 'border-slate-200 hover:border-slate-300 text-slate-600'
                  }`}
                >
                  <RefreshCw size={20} />
                  Exchange
                </button>
              </div>
            </div>

            {formData.type === 'EXCHANGE' ? (
              <div className="space-y-4">
                 <div className="p-4 bg-purple-50 rounded-md border border-purple-100 text-sm text-purple-800 mb-4">
                   Exchange Mode: Return one product and take out another.
                 </div>

                 {/* From Product */}
                 <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">From Product (Stock -)</label>
                  <select
                    required={formData.type === 'EXCHANGE'}
                    value={formData.returnProductId}
                    onChange={(e) => setFormData({...formData, returnProductId: e.target.value})}
                    className="block w-full border border-slate-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-purple-500 focus:border-purple-500"
                  >
                    <option value="">-- Select product --</option>
                    {products.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.name} (SKU: {p.sku}) - Stock: {p.quantity}
                      </option>
                    ))}
                  </select>
                  {selectedReturnProduct && (
                     <p className="mt-1 text-xs text-slate-500">Current Stock: {selectedReturnProduct.quantity}</p>
                  )}
                </div>

                {/* To Product */}
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">To Product (Stock +)</label>
                  <select
                    required={formData.type === 'EXCHANGE'}
                    value={formData.outProductId}
                    onChange={(e) => setFormData({...formData, outProductId: e.target.value})}
                    className="block w-full border border-slate-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-purple-500 focus:border-purple-500"
                  >
                    <option value="">-- Select product --</option>
                    {products.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.name} (SKU: {p.sku}) - Stock: {p.quantity}
                      </option>
                    ))}
                  </select>
                  {selectedOutProduct && (
                     <p className="mt-1 text-xs text-slate-500">Available: {selectedOutProduct.quantity}</p>
                  )}
                </div>
              </div>
            ) : (
              // Standard Single Product Operation
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Select Product</label>
                <select
                  required={formData.type !== 'EXCHANGE'}
                  value={formData.productId}
                  onChange={(e) => setFormData({...formData, productId: e.target.value})}
                  className="block w-full border border-slate-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="">-- Select a product --</option>
                  {products.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name} (SKU: {p.sku}) - Current Stock: {p.quantity}
                    </option>
                  ))}
                </select>
                {selectedProduct && (
                  <div className="mt-2 text-sm text-slate-600 bg-slate-50 p-3 rounded">
                    <p><strong>Current Stock:</strong> {selectedProduct.quantity}</p>
                    <p><strong>SKU:</strong> {selectedProduct.sku}</p>
                  </div>
                )}
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Quantity</label>
              <input
                ref={qtyInputRef}
                type="number"
                min="1"
                required
                placeholder="0"
                value={formData.quantity}
                onChange={(e) => setFormData({...formData, quantity: e.target.value === '' ? '' : parseInt(e.target.value)})}
                className="block w-full border border-slate-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              />
            </div>

            <div className="pt-4">
              <button
                type="submit"
                disabled={loading || (formData.type === 'EXCHANGE' ? (!formData.returnProductId || !formData.outProductId) : !formData.productId)}
                className="w-full flex justify-center py-3 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-slate-900 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {loading ? 'Processing...' : 'Confirm Operation'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default OperationsPage;
