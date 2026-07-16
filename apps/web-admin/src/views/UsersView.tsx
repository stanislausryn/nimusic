import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api';
import { Trash2, UserPlus } from 'lucide-react';

export const UsersView = () => {
  const queryClient = useQueryClient();
  const [showAdd, setShowAdd] = useState(false);
  const [formData, setFormData] = useState({ username: '', password: '', displayName: '', role: 'user' });

  const { data: users, isLoading } = useQuery({
    queryKey: ['users'],
    queryFn: async () => {
      const res = await api.get('/users');
      return res.data.data;
    }
  });

  const addUser = useMutation({
    mutationFn: async (data: any) => {
      await api.post('/users', data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setShowAdd(false);
      setFormData({ username: '', password: '', displayName: '', role: 'user' });
    }
  });

  const deleteUser = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/users/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
    }
  });

  if (isLoading) return <div>Loading users...</div>;

  return (
    <div className="card">
      <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2>User Management</h2>
        <button className="btn btn-primary" onClick={() => setShowAdd(!showAdd)}>
          <UserPlus size={16} style={{ marginRight: '0.5rem' }} /> Add User
        </button>
      </div>

      {showAdd && (
        <div style={{ backgroundColor: 'var(--bg-elevated)', padding: '1.5rem', borderRadius: '8px', marginBottom: '1.5rem' }}>
          <h3>Create New User</h3>
          <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', marginTop: '1rem' }}>
            <div className="form-group" style={{ flex: '1 1 200px' }}>
              <label>Username</label>
              <input type="text" value={formData.username} onChange={e => setFormData({ ...formData, username: e.target.value })} />
            </div>
            <div className="form-group" style={{ flex: '1 1 200px' }}>
              <label>Password</label>
              <input type="password" value={formData.password} onChange={e => setFormData({ ...formData, password: e.target.value })} />
            </div>
            <div className="form-group" style={{ flex: '1 1 200px' }}>
              <label>Role</label>
              <select value={formData.role} onChange={e => setFormData({ ...formData, role: e.target.value })} style={{ width: '100%', padding: '0.75rem', background: 'var(--bg-dark)', color: 'var(--text-primary)', border: '1px solid var(--border-subtle)', borderRadius: '4px' }}>
                <option value="user">User</option>
                <option value="admin">Admin</option>
              </select>
            </div>
          </div>
          <button 
            className="btn btn-primary" 
            style={{ marginTop: '1rem' }}
            onClick={() => addUser.mutate(formData)}
            disabled={addUser.isPending || !formData.username || !formData.password}
          >
            {addUser.isPending ? 'Saving...' : 'Create User'}
          </button>
        </div>
      )}

      <table className="data-table">
        <thead>
          <tr>
            <th>Username</th>
            <th>Role</th>
            <th>Joined</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {users?.map((u: any) => (
            <tr key={u.id}>
              <td>{u.username}</td>
              <td><span style={{ padding: '0.25rem 0.5rem', backgroundColor: 'var(--bg-highlight)', borderRadius: '4px', fontSize: '0.875rem' }}>{u.role}</span></td>
              <td>{new Date(u.createdAt).toLocaleDateString()}</td>
              <td>
                <button 
                  className="btn btn-icon" 
                  style={{ color: '#ef4444' }} 
                  onClick={() => {
                    if (confirm(`Delete user ${u.username}?`)) deleteUser.mutate(u.id);
                  }}
                  title="Delete User"
                >
                  <Trash2 size={16} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
