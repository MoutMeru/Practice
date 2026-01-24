export interface Product {
  id: number;
  name: string;
  sku: string;
  quantity: number;
  location?: string;
  description?: string;
  min_stock?: number;
}

export interface Movement {
  id: number;
  type: 'IN' | 'OUT' | 'RETURN' | 'EXCHANGE';
  quantity: number;
  product_id: number;
  related_movement_id?: number;
  reason?: string;
  timestamp: string;

  // Joined fields
  product_name?: string;
  product_sku?: string;
  user_id?: number;
  user_name?: string;
}

export interface User {
  id: number;
  username: string;
  role: 'admin' | 'user';
  status: 'active' | 'inactive';
  contact_info?: string;
  remarks?: string;
  joined_at?: string;
  created_at?: string;
}

export interface DashboardStats {
  lowStockItems: Product[];
  todaySummary: {
    in: number;
    out: number;
  };
  topPerformers: {
    username: string;
    count: number;
  }[];
}

export interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
}
