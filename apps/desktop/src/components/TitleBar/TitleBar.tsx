import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { Minus, Square, X, ChevronLeft, ChevronRight } from 'lucide-react';
import './TitleBar.css';

// @ts-ignore - TypeScript doesn't know about .ico files
import appIcon from '../../assets/icon.ico';

export const TitleBar: React.FC = () => {
  const [isMaximized, setIsMaximized] = useState(false);
  const appWindow = getCurrentWindow();
  const navigate = useNavigate();

  useEffect(() => {
    // Check initial state
    appWindow.isMaximized().then(setIsMaximized);

    // Listen for window resize to update maximize state
    const unlisten = appWindow.onResized(async () => {
      const maximized = await appWindow.isMaximized();
      setIsMaximized(maximized);
    });

    return () => {
      unlisten.then((fn) => fn());
    };
  }, [appWindow]);

  return (
    <div data-tauri-drag-region className="nim-titlebar">
      {/* Left Icon / Spacer */}
      <div className="nim-titlebar-icon-container" data-tauri-drag-region style={{ display: 'flex', alignItems: 'center', paddingLeft: '1rem' }}>
        <img src={appIcon} alt="Nimusic Icon" className="nim-titlebar-app-icon" style={{ marginRight: '1rem' }} />
        <div style={{ display: 'flex', gap: '4px', position: 'relative', zIndex: 10 }}>
          <button className="nim-titlebar-btn" onClick={() => navigate(-1)} title="Go Back" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '28px', height: '28px', borderRadius: '50%' }}>
            <ChevronLeft size={18} />
          </button>
          <button className="nim-titlebar-btn" onClick={() => navigate(1)} title="Go Forward" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '28px', height: '28px', borderRadius: '50%' }}>
            <ChevronRight size={18} />
          </button>
        </div>
      </div>
      
      {/* Center Title */}
      <div className="nim-titlebar-text" data-tauri-drag-region>
        Nimusic
      </div>

      {/* Right Controls */}
      <div className="nim-titlebar-controls">
        <button 
          className="nim-titlebar-btn" 
          onClick={() => appWindow.minimize()}
          title="Minimize"
        >
          <Minus size={16} />
        </button>
        <button 
          className="nim-titlebar-btn" 
          onClick={() => appWindow.toggleMaximize()}
          title={isMaximized ? "Restore" : "Maximize"}
        >
          <Square size={14} />
        </button>
        <button 
          className="nim-titlebar-btn nim-titlebar-close" 
          onClick={() => appWindow.close()}
          title="Close"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
};
