import { NavLink, useNavigate } from 'react-router-dom';
import { Disc, Mic2, Music, Heart, Settings, FolderSearch, HardDrive, Users, LogOut, ListMusic, Library } from 'lucide-react';

export const Sidebar = () => {
  const navigate = useNavigate();
  let user: any = null;
  try {
    user = JSON.parse(localStorage.getItem('nim_admin_user') || 'null');
  } catch (e) {}
  
  const isAdmin = user?.role === 'admin';

  const handleLogout = () => {
    localStorage.removeItem('nim_admin_token');
    localStorage.removeItem('nim_admin_refresh_token');
    localStorage.removeItem('nim_admin_user');
    navigate('/login');
  };

  return (
    <aside className="admin-sidebar" style={{ display: 'flex', flexDirection: 'column', paddingBottom: '80px' }}>
      <div className="brand">
        <h1>Nimusic</h1>
      </div>
      <nav className="nav-menu" style={{ flex: 1 }}>
        <div style={{ marginTop: '1rem', marginBottom: '0.5rem', paddingLeft: '20px', fontSize: '0.75rem', fontWeight: 600, color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', letterSpacing: '1px' }}>
          Library
        </div>
        <NavLink to="/album" className={({ isActive }) => isActive ? 'nav-item active' : 'nav-item'}>
          <Disc size={20} />
          <span>Albums</span>
        </NavLink>
        <NavLink to="/artist" className={({ isActive }) => isActive ? 'nav-item active' : 'nav-item'}>
          <Mic2 size={20} />
          <span>Artists</span>
        </NavLink>
        <NavLink to="/track" className={({ isActive }) => isActive ? 'nav-item active' : 'nav-item'}>
          <Music size={20} />
          <span>Tracks</span>
        </NavLink>
        <NavLink to="/favorites" className={({ isActive }) => isActive ? 'nav-item active' : 'nav-item'}>
          <Heart size={20} />
          <span>Favorites</span>
        </NavLink>
        <NavLink to="/playlists" className={({ isActive }) => isActive ? 'nav-item active' : 'nav-item'}>
          <ListMusic size={20} />
          <span>Playlists</span>
        </NavLink>
        <NavLink to="/genres" className={({ isActive }) => isActive ? 'nav-item active' : 'nav-item'}>
          <Library size={20} />
          <span>Genres</span>
        </NavLink>
        
        {isAdmin && (
          <>
            <div style={{ marginTop: '1rem', marginBottom: '0.5rem', paddingLeft: '20px', fontSize: '0.75rem', fontWeight: 600, color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', letterSpacing: '1px' }}>
              Admin
            </div>
            <NavLink to="/directories" className={({ isActive }) => isActive ? 'nav-item active' : 'nav-item'}>
              <FolderSearch size={20} />
              <span>Directories</span>
            </NavLink>
            <NavLink to="/system" className={({ isActive }) => isActive ? 'nav-item active' : 'nav-item'}>
              <HardDrive size={20} />
              <span>System</span>
            </NavLink>
            <NavLink to="/users" className={({ isActive }) => isActive ? 'nav-item active' : 'nav-item'}>
              <Users size={20} />
              <span>Users</span>
            </NavLink>
          </>
        )}
        
        <div style={{ marginTop: '1rem', marginBottom: '0.5rem', paddingLeft: '20px', fontSize: '0.75rem', fontWeight: 600, color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', letterSpacing: '1px' }}>
          Preferences
        </div>
        <NavLink to="/settings" className={({ isActive }) => isActive ? 'nav-item active' : 'nav-item'}>
          <Settings size={20} />
          <span>Settings</span>
        </NavLink>
      </nav>
      <div style={{ padding: '20px' }}>
        <button 
          className="btn btn-icon" 
          onClick={handleLogout}
          style={{ width: '100%', justifyContent: 'center', background: 'rgba(255,255,255,0.05)', borderRadius: '8px' }}
        >
          <LogOut size={20} style={{ marginRight: '10px' }} />
          <span>Logout</span>
        </button>
      </div>
    </aside>
  );
};
