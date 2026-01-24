import { Product, Movement, User } from './types';

export interface Api {
  login: (credentials: { username: string; password: string }) => Promise<{ success: boolean; user?: User; message?: string }>;
  getAllProducts: () => Promise<Product[]>;
  addProduct: (product: Omit<Product, 'id'>) => Promise<any>;
  updateProduct: (product: Product) => Promise<any>;
  deleteProduct: (id: number) => Promise<any>;
  createMovement: (data: { productId: number; type: 'IN' | 'OUT' | 'RETURN'; quantity: number; userId: number }) => Promise<any>;
  getMovementLogs: () => Promise<Movement[]>;
}

declare global {
  interface Window {
    api: Api;
  }
}
