import { API_BASE_URL } from '../config/constants';
import type {
  ApiResponse,
  ProductWithSeller,
  Product,
  Message,
  ConversationItem,
  Report,
  ReportWithReporter,
  Announcement,
  AdminStats,
  User,
} from '../types';

// Request cancellation controller
const controllers = new Map<string, AbortController>();

// Get authentication headers
const getAuthHeaders = (): HeadersInit => {
  const token = localStorage.getItem('token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

// Handle API errors
const handleApiError = (error: any): never => {
  if (error.response) {
    // The request was made and the server responded with a status code
    // that falls out of the range of 2xx
    const errorData = error.response.data;
    console.error('API Error:', errorData);
    
    // Handle specific error codes
    switch (errorData.error?.code) {
      case 'UNAUTHORIZED':
      case 'TOKEN_EXPIRED':
        // Clear token and redirect to login
        localStorage.removeItem('token');
        window.location.href = '/login';
        break;
      case 'INSUFFICIENT_PERMISSIONS':
        // Handle permission errors
        break;
      default:
        // Handle other errors
    }
    
    throw new Error(errorData.error?.message || 'API request failed');
  } else if (error.request) {
    // The request was made but no response was received
    console.error('API Request Error:', error.request);
    throw new Error('No response received from server');
  } else {
    // Something happened in setting up the request that triggered an Error
    console.error('API Error:', error.message);
    throw new Error('Failed to make API request');
  }
};

// API fetch with error handling and retry
const apiFetch = async <T>(url: string, options?: RequestInit): Promise<ApiResponse<T>> => {
  const controller = new AbortController();
  const requestKey = `${options?.method || 'GET'}_${url}`;
  
  // Cancel previous request with the same key
  if (controllers.has(requestKey)) {
    controllers.get(requestKey)?.abort();
  }
  controllers.set(requestKey, controller);

  try {
    const response = await fetch(`${API_BASE_URL}${url}`, {
      ...options,
      headers: {
        ...getAuthHeaders(),
        ...(options?.headers || {}),
      },
      signal: controller.signal,
    });

    // Remove controller from map after request completes
    controllers.delete(requestKey);

    // Check if response is ok
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw {
        response: { data: errorData },
        message: `HTTP error! status: ${response.status}`,
      };
    }

    return response.json() as Promise<ApiResponse<T>>;
  } catch (error) {
    // Remove controller from map on error
    controllers.delete(requestKey);
    handleApiError(error);
    throw error; // This line is unreachable but TypeScript requires it
  }
};

// Cancel all pending requests
export const cancelAllRequests = (): void => {
  controllers.forEach(controller => controller.abort());
  controllers.clear();
};

// Products
export const apiGetProducts = (params?: {
  category?: string;
  search?: string;
  sortBy?: string;
  limit?: number;
  offset?: number;
}) => {
  const query = new URLSearchParams();
  if (params?.category) query.set('category', params.category);
  if (params?.search) query.set('search', params.search);
  if (params?.sortBy) query.set('sortBy', params.sortBy);
  if (params?.limit) query.set('limit', String(params.limit));
  if (params?.offset) query.set('offset', String(params.offset));
  const qs = query.toString();
  return apiFetch<ProductWithSeller[]>(`/api/products${qs ? '?' + qs : ''}`);
};

export const apiGetProduct = (id: string) =>
  apiFetch<ProductWithSeller>(`/api/products/${id}`);

export const apiGetMyProducts = () =>
  apiFetch<ProductWithSeller[]>('/api/products/my');

export const apiCreateProduct = (data: Record<string, unknown>) =>
  apiFetch<Product>('/api/products', { method: 'POST', body: JSON.stringify(data) });

export const apiUpdateProduct = (id: string, data: Record<string, unknown>) =>
  apiFetch<Product>(`/api/products/${id}`, { method: 'PUT', body: JSON.stringify(data) });

export const apiDeleteProduct = (id: string) =>
  apiFetch<{ message: string }>(`/api/products/${id}`, { method: 'DELETE' });

export const apiToggleFavorite = (id: string) =>
  apiFetch<{ favorited: boolean }>(`/api/products/${id}/favorite`, { method: 'POST' });

export const apiGetFavorites = () =>
  apiFetch<string[]>('/api/products/favorites');

export const apiGetFavoriteProducts = () =>
  apiFetch<ProductWithSeller[]>('/api/products/favorites/detail');

export const apiGetFeaturedProducts = (limit?: number) => {
  const qs = limit ? `?limit=${limit}` : '';
  return apiFetch<ProductWithSeller[]>(`/api/products/featured${qs}`);
};

export const apiGetTopViewedProducts = (limit?: number) => {
  const qs = limit ? `?limit=${limit}` : '';
  return apiFetch<ProductWithSeller[]>(`/api/products/top-viewed${qs}`);
};

// Messages
export const apiGetConversations = () =>
  apiFetch<ConversationItem[]>('/api/messages/conversations');

export const apiGetConversation = (userId: string, productId?: string) => {
  const qs = productId ? `?productId=${productId}` : '';
  return apiFetch<Message[]>(`/api/messages/${userId}${qs}`);
};

export const apiSendMessage = (data: { receiverId: string; content: string; productId?: string }) =>
  apiFetch<Message>('/api/messages', { method: 'POST', body: JSON.stringify(data) });

export const apiGetUnreadCount = () =>
  apiFetch<{ count: number }>('/api/messages/unread');

// Reports
export const apiCreateReport = (data: {
  productId?: string;
  reportedUserId?: string;
  reason: string;
  description?: string;
}) => apiFetch<Report>('/api/reports', { method: 'POST', body: JSON.stringify(data) });

// Announcements (public)
export const apiGetAnnouncements = () =>
  apiFetch<Announcement[]>('/api/announcements');

// Admin
export const apiAdminGetStats = () =>
  apiFetch<AdminStats>('/api/admin/stats');

export const apiAdminGetProducts = (status?: string) => {
  const qs = status ? `?status=${status}` : '';
  return apiFetch<ProductWithSeller[]>(`/api/admin/products${qs}`);
};

export const apiAdminReviewProduct = (id: string, action: 'approve' | 'reject', rejectReason?: string) =>
  apiFetch<Product>(`/api/admin/products/${id}/review`, {
    method: 'PUT',
    body: JSON.stringify({ action, rejectReason }),
  });

export const apiAdminGetReports = (status?: string) => {
  const qs = status ? `?status=${status}` : '';
  return apiFetch<ReportWithReporter[]>(`/api/admin/reports${qs}`);
};

export const apiAdminResolveReport = (id: string, status: string, adminNote?: string) =>
  apiFetch<Report>(`/api/admin/reports/${id}`, {
    method: 'PUT',
    body: JSON.stringify({ status, adminNote }),
  });

export const apiAdminGetUsers = () =>
  apiFetch<User[]>('/api/admin/users');

export const apiAdminBanUser = (id: string, isBanned: boolean) =>
  apiFetch<User>(`/api/admin/users/${id}/ban`, {
    method: 'PUT',
    body: JSON.stringify({ isBanned }),
  });

export const apiAdminGetAnnouncements = () =>
  apiFetch<Announcement[]>('/api/admin/announcements');

export const apiAdminCreateAnnouncement = (data: { title: string; content: string }) =>
  apiFetch<Announcement>('/api/admin/announcements', {
    method: 'POST',
    body: JSON.stringify(data),
  });

export const apiAdminUpdateAnnouncement = (id: string, data: Partial<{ title: string; content: string; isActive: boolean }>) =>
  apiFetch<Announcement>(`/api/admin/announcements/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });

export const apiAdminDeleteAnnouncement = (id: string) =>
  apiFetch<{ message: string }>(`/api/admin/announcements/${id}`, { method: 'DELETE' });

// Auth
export const apiGetMe = () =>
  apiFetch<{ user: User }>('/api/auth/me');

export const apiUpdateProfile = (data: Partial<User>) =>
  apiFetch<User>('/api/auth/me', { method: 'PUT', body: JSON.stringify(data) });

export const apiLogin = (data: { email: string; password: string }) =>
  apiFetch<{ token: string; user: User }>('/api/auth/login', { 
    method: 'POST', 
    body: JSON.stringify(data) 
  });

export const apiSignup = (data: { email: string; password: string; confirmPassword: string; name: string }) =>
  apiFetch<{ token: string; user: User }>('/api/auth/signup', { 
    method: 'POST', 
    body: JSON.stringify(data) 
  });

// Health check
export const apiHealthCheck = () =>
  apiFetch<{ status: string; timestamp: string }>('/health');
