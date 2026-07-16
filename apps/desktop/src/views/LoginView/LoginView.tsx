import React, { useState } from 'react';
import { Music, Server, User, Key, ArrowRight } from 'lucide-react';
import { setApiBaseUrl, setToken } from '../../api/client';
import './LoginView.css';

export const LoginView: React.FC = () => {
  const [serverUrl, setServerUrl] = useState(localStorage.getItem('nimusic_local_server') || 'http://localhost:3000');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      setApiBaseUrl(serverUrl.replace(/\/+$/, '')); // trim trailing slashes

      const res = await fetch(`${serverUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });

      if (!res.ok) {
        throw new Error('Invalid credentials or server unavailable');
      }

      const data = await res.json();
      
      const tokens = data.data.tokens;
      setToken(tokens.accessToken, tokens.refreshToken);
      localStorage.setItem('nimusic_desktop_user', JSON.stringify(data.data.user));
      window.dispatchEvent(new Event('nimusic:login'));
      
      // Force reload or redirect
      window.location.href = '/';
    } catch (err: any) {
      setError(err.message || 'Failed to login');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-view">
      <div className="login-card">
        <div className="login-header">
          <Music size={48} className="login-logo-icon" />
          <h1>Nimusic</h1>
          <p>Your Music. Every Device. One Experience.</p>
        </div>

        {error && <div className="login-error">{error}</div>}

        <form onSubmit={handleSubmit} className="login-form">
          <div className="form-group">
            <label>Server URL</label>
            <div className="input-with-icon">
              <Server size={18} />
              <input 
                type="text" 
                value={serverUrl}
                onChange={e => setServerUrl(e.target.value)}
                placeholder="http://localhost:3000"
                required
              />
            </div>
          </div>
          
          <div className="form-group">
            <label>Username</label>
            <div className="input-with-icon">
              <User size={18} />
              <input 
                type="text" 
                value={username}
                onChange={e => setUsername(e.target.value)}
                placeholder="admin"
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label>Password</label>
            <div className="input-with-icon">
              <Key size={18} />
              <input 
                type="password" 
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
                required
              />
            </div>
          </div>

          <button type="submit" className="login-button" disabled={loading}>
            {loading ? 'Connecting...' : 'Login'} <ArrowRight size={18} />
          </button>
        </form>
      </div>
    </div>
  );
};
