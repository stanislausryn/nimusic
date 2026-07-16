let activeApiBaseUrl = 'http://localhost:3000';

export function getApiBaseUrl(): string {
  return activeApiBaseUrl;
}

export async function checkServerConnections() {
  if (typeof window === 'undefined') return;
  const local = localStorage.getItem('nimusic_local_server') || 'http://localhost:3000';
  const publicUrl = localStorage.getItem('nimusic_public_server') || '';

  // Function to ping a server
  const ping = async (url: string) => {
    try {
      // Fetch with timeout
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 2000);
      const res = await fetch(`${url}/api/v1/health`, { signal: controller.signal });
      clearTimeout(timeoutId);
      return res.ok;
    } catch {
      return false;
    }
  };

  // Try local first
  if (await ping(local)) {
    activeApiBaseUrl = local;
    return;
  }

  // Fallback to public
  if (publicUrl && await ping(publicUrl)) {
    activeApiBaseUrl = publicUrl;
    return;
  }

  // Default to local if both fail so it at least tries somewhere
  activeApiBaseUrl = local;
}

export function setApiBaseUrl(url: string) {
  activeApiBaseUrl = url;
  localStorage.setItem('nimusic_local_server', url);
}

export function getToken() {
  return localStorage.getItem('nimusic_desktop_token');
}

export function setToken(token: string, refreshToken?: string) {
  localStorage.setItem('nimusic_desktop_token', token);
  if (refreshToken) localStorage.setItem('nimusic_desktop_refresh_token', refreshToken);
}

export function clearToken() {
  localStorage.removeItem('nimusic_desktop_token');
  localStorage.removeItem('nimusic_desktop_refresh_token');
  localStorage.removeItem('nimusic_desktop_user');
  window.dispatchEvent(new Event('nimusic:logout'));
}

// Initial check on load
checkServerConnections();

let isRefreshing = false;
let failedQueue: any[] = [];

const processQueue = (error: any, token: string | null = null) => {
  failedQueue.forEach(prom => {
    if (error) prom.reject(error);
    else prom.resolve(token);
  });
  failedQueue = [];
};

export async function fetchJson<T>(endpoint: string, options: RequestInit = {}, _retry = false): Promise<T> {
  const url = `${activeApiBaseUrl}/api/v1${endpoint}`;
  
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> || {})
  };

  const token = getToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(url, { ...options, headers });

  if (response.status === 401 && !_retry) {
    if (isRefreshing) {
      return new Promise<string>((resolve, reject) => {
        failedQueue.push({ resolve, reject });
      })
      .then(token => {
        const newHeaders = { ...headers, 'Authorization': `Bearer ${token}` };
        return fetch(url, { ...options, headers: newHeaders });
      })
      .then(async res => {
        if (!res.ok) throw new Error('Retry failed');
        const d = await res.json();
        return d.data !== undefined ? d.data : d;
      });
    }

    isRefreshing = true;
    const refreshToken = localStorage.getItem('nimusic_desktop_refresh_token');
    
    if (!refreshToken) {
      isRefreshing = false;
      clearToken();
      throw new Error('Unauthorized');
    }

    try {
      const refreshRes = await fetch(`${activeApiBaseUrl}/api/v1/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken })
      });

      if (!refreshRes.ok) throw new Error('Refresh failed');
      
      const refreshData = await refreshRes.json();
      const newTokens = refreshData.data.tokens;
      setToken(newTokens.accessToken, newTokens.refreshToken);
      
      processQueue(null, newTokens.accessToken);
      isRefreshing = false;
      
      // Retry original request
      return fetchJson<T>(endpoint, options, true);
    } catch (err) {
      processQueue(err, null);
      isRefreshing = false;
      clearToken();
      throw new Error('Unauthorized');
    }
  }

  if (response.status === 401) {
    clearToken();
    throw new Error('Unauthorized');
  }

  if (!response.ok) {
    const errorBody = await response.text().catch(() => '');
    throw new Error(`API Error ${response.status}: ${errorBody}`);
  }

  const data = await response.json();
  return data.data !== undefined ? data.data : data; 
}

export const api = {
  client: {
    get: async (endpoint: string) => {
      const data = await fetchJson<any>(endpoint, { method: 'GET' });
      return { data };
    },
    post: async (endpoint: string, body: any) => {
      const data = await fetchJson<any>(endpoint, { method: 'POST', body: JSON.stringify(body) });
      return { data };
    },
    put: async (endpoint: string, body: any) => {
      const data = await fetchJson<any>(endpoint, { method: 'PUT', body: JSON.stringify(body) });
      return { data };
    },
    delete: async (endpoint: string) => {
      const data = await fetchJson<any>(endpoint, { method: 'DELETE' });
      return { data };
    }
  },
  getAlbums: (page = 1, limit = 50) => 
    fetchJson<any>(`/albums?page=${page}&limit=${limit}`),
    
  getAlbum: (id: string) => 
    fetchJson<any>(`/albums/${id}`),
    
  getArtists: (page = 1, limit = 50) => 
    fetchJson<any>(`/artists?page=${page}&limit=${limit}`),
    
  getArtist: (id: string) => 
    fetchJson<any>(`/artists/${id}`),
    
  search: (query: string) => 
    fetchJson<any>(`/search?q=${encodeURIComponent(query)}`),

  getFavorites: () =>
    fetchJson<string[]>(`/me/tracks/favorites`),
    
  toggleFavorite: (id: string, isFavorite: boolean) =>
    fetchJson<any>(`/me/tracks/${id}/favorite`, { method: 'POST', body: JSON.stringify({ isFavorite }) }),

  getFavoriteAlbums: () =>
    fetchJson<string[]>(`/me/albums/favorites`),
    
  getFavoriteAlbumsFull: () =>
    fetchJson<any[]>(`/me/albums/favorites?full=true`),
    
  toggleFavoriteAlbum: (id: string, isFavorite: boolean) =>
    fetchJson<any>(`/me/albums/${id}/favorite`, { method: 'POST', body: JSON.stringify({ isFavorite }) }),

  getFavoriteArtists: () =>
    fetchJson<string[]>(`/me/artists/favorites`),
    
  getFavoriteArtistsFull: () =>
    fetchJson<any[]>(`/me/artists/favorites?full=true`),
    
  toggleFavoriteArtist: (id: string, isFavorite: boolean) =>
    fetchJson<any>(`/me/artists/${id}/favorite`, { method: 'POST', body: JSON.stringify({ isFavorite }) }),
};
