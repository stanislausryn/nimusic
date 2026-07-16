import axios from 'axios';

// Create an Axios instance
export const api = axios.create({
  baseURL: '/api/v1',
});

// Add a request interceptor to attach the JWT token
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('nim_admin_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let isRefreshing = false;
let failedQueue: any[] = [];

const processQueue = (error: any, token: string | null = null) => {
  failedQueue.forEach(prom => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    
    if (error.response?.status === 401 && !originalRequest._retry) {
      if (isRefreshing) {
        return new Promise(function(resolve, reject) {
          failedQueue.push({ resolve, reject });
        }).then(token => {
          originalRequest.headers.Authorization = 'Bearer ' + token;
          return api(originalRequest);
        }).catch(err => {
          return Promise.reject(err);
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      const refreshToken = localStorage.getItem('nim_admin_refresh_token');
      if (!refreshToken) {
        isRefreshing = false;
        localStorage.removeItem('nim_admin_token');
        localStorage.removeItem('nim_admin_user');
        if (!window.location.pathname.includes('/login')) {
          window.location.href = '/app/login';
        }
        return Promise.reject(error);
      }

      try {
        const { data } = await axios.post('/api/v1/auth/refresh', { refreshToken });
        const newTokens = data.data.tokens;
        localStorage.setItem('nim_admin_token', newTokens.accessToken);
        localStorage.setItem('nim_admin_refresh_token', newTokens.refreshToken);
        
        processQueue(null, newTokens.accessToken);
        isRefreshing = false;
        
        originalRequest.headers.Authorization = `Bearer ${newTokens.accessToken}`;
        return api(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        isRefreshing = false;
        
        localStorage.removeItem('nim_admin_token');
        localStorage.removeItem('nim_admin_refresh_token');
        localStorage.removeItem('nim_admin_user');
        if (!window.location.pathname.includes('/login')) {
          window.location.href = '/app/login';
        }
        return Promise.reject(refreshError);
      }
    }
    
    return Promise.reject(error);
  }
);
