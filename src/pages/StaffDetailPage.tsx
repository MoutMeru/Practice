import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { User, Movement } from '../types';
import api from '../services/api';
import { ArrowLeft, User as UserIcon, Mail, Calendar, Activity } from 'lucide-react';
import { format } from 'date-fns';

const StaffDetailPage = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [history, setHistory] = useState<Movement[]>([]);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      if (!id) return;
      try {
        setLoading(true);
        const users = await api.getUsers();
        const foundUser = users.find((u: User) => u.id === parseInt(id));
        setUser(foundUser || null);

        const historyData = await api.getUserHistory(parseInt(id));
        setHistory(historyData);
      } catch (error) {
        console.error('Error fetching staff details:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [id]);

  if (loading) return <div className="p-8 text-center text-slate-500">Loading staff details...</div>;
  if (!user) return <div className="p-8 text-center text-red-500">Staff member not found</div>;

  return (
    <div className="max-w-6xl mx-auto">
      <button
        onClick={() => navigate('/staff')}
        className="flex items-center gap-2 text-slate-500 hover:text-slate-800 mb-6 transition-colors"
      >
        <ArrowLeft size={20} />
        Back to Staff List
      </button>

      <div className="bg-white rounded-lg shadow overflow-hidden mb-8">
        <div className="p-6 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="p-4 bg-blue-100 rounded-full text-blue-600">
              <UserIcon size={32} />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">{user.username}</h1>
              <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                user.role === 'admin' ? 'bg-purple-100 text-purple-800' : 'bg-green-100 text-green-800'
              }`}>
                {user.role}
              </span>
            </div>
          </div>
          <div className="text-right text-sm text-slate-500">
            <p>ID: #{user.id}</p>
            <p>Status: {user.status || 'Active'}</p>
          </div>
        </div>

        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-8">
          <div>
            <h3 className="text-sm font-medium text-slate-500 uppercase tracking-wider mb-4">Contact & Info</h3>
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <Mail className="text-slate-400 mt-0.5" size={18} />
                <div>
                  <p className="text-sm font-medium text-slate-900">Contact Information</p>
                  <p className="text-sm text-slate-600">{user.contact_info || 'Not provided'}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Calendar className="text-slate-400 mt-0.5" size={18} />
                <div>
                  <p className="text-sm font-medium text-slate-900">Joined Date</p>
                  <p className="text-sm text-slate-600">
                    {user.created_at ? format(new Date(user.created_at), 'PPP') : 'Unknown'}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div>
             <h3 className="text-sm font-medium text-slate-500 uppercase tracking-wider mb-4">Remarks</h3>
             <div className="bg-slate-50 p-4 rounded-lg border border-slate-100 min-h-[100px]">
               <p className="text-sm text-slate-700 italic">
                 {user.remarks || 'No remarks added.'}
               </p>
             </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center gap-2">
          <Activity className="text-slate-400" size={20} />
          <h2 className="text-lg font-medium text-slate-900">Activity History</h2>
        </div>
        <div className="divide-y divide-slate-200">
          {history.length === 0 ? (
            <div className="p-8 text-center text-slate-500">No activity recorded for this user.</div>
          ) : (
            history.map((item) => (
              <div key={item.id} className="p-4 hover:bg-slate-50 transition-colors">
                <div className="flex justify-between items-start">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`px-2 py-0.5 text-xs font-bold rounded uppercase ${
                        item.type === 'IN' ? 'bg-green-100 text-green-700' :
                        item.type === 'OUT' ? 'bg-blue-100 text-blue-700' :
                        item.type === 'RETURN' ? 'bg-yellow-100 text-yellow-700' :
                        item.type === 'CREATE_PRODUCT' ? 'bg-purple-100 text-purple-700' :
                        item.type === 'UPDATE_PRODUCT' ? 'bg-indigo-100 text-indigo-700' :
                        'bg-slate-100 text-slate-700'
                      }`}>
                        {item.type}
                      </span>
                      <span className="text-sm font-medium text-slate-900">
                        {item.product_name || `Item #${item.product_id}`}
                      </span>
                    </div>
                    <p className="text-sm text-slate-600">{item.reason || 'No details provided'}</p>
                  </div>
                  <div className="text-right">
                    <span className="text-sm text-slate-500 block">
                      {format(new Date(item.timestamp), 'PP p')}
                    </span>
                    {item.quantity > 0 && (
                      <span className="text-sm font-mono font-medium text-slate-700">
                        {item.type === 'IN' || item.type === 'RETURN' ? '+' : '-'}{item.quantity}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default StaffDetailPage;
