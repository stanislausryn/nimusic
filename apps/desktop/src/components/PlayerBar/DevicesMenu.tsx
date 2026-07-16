import React, { useEffect, useRef } from 'react';
import { Monitor, Smartphone, Laptop, X, Headphones, Cast, Radio } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client';
import './DevicesMenu.css';

interface DevicesMenuProps {
  isOpen: boolean;
  onClose: () => void;
  activeDeviceId: string | null;
  localDeviceId: string | null;
}

interface Device {
  id: string;
  name: string;
  type: string;
  isActive: boolean;
}

// We use the player and state passed via props.
export const DevicesMenu: React.FC<DevicesMenuProps & { player?: any, state?: any }> = ({ isOpen, onClose, activeDeviceId, localDeviceId, player, state }) => {
  const queryClient = useQueryClient();
  const menuRef = useRef<HTMLDivElement>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['devices'],
    queryFn: async () => {
      const res = await api.client.get('/me/devices');
      return res.data;
    },
    enabled: isOpen,
    refetchInterval: isOpen ? 5000 : false
  });

  const transferPlayback = useMutation({
    mutationFn: async (deviceId: string) => {
      await api.client.post('/me/devices/transfer', { deviceId, play: true });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['devices'] });
      // We don't close the menu immediately so they can see it become active
    }
  });

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const getIcon = (type: string, isActive: boolean) => {
    const props = { size: 24, className: isActive ? 'active-icon' : '' };
    if (type === 'mobile') return <Smartphone {...props} />;
    if (type === 'desktop') return <Laptop {...props} />;
    return <Monitor {...props} />;
  };

  const devices: Device[] = data?.devices || [];
  // Ensure the local device is always in the list even if server hasn't saved it yet
  if (localDeviceId && !devices.find(d => d.id === localDeviceId)) {
    devices.push({
      id: localDeviceId,
      name: 'This computer',
      type: 'desktop',
      isActive: true
    });
  }

  return (
    <div className="devices-menu-container" ref={menuRef}>
      <div className="devices-menu-header">
        <h3>Connect to a device</h3>
        <button onClick={onClose}><X size={16} /></button>
      </div>
      
      {isLoading ? (
        <div className="devices-loading">Loading devices...</div>
      ) : (
        <div className="devices-list">
          {devices.map(device => {
            const isLocal = device.id === localDeviceId;
            const isCurrentlyActive = device.id === activeDeviceId || (isLocal && !activeDeviceId);
            
            return (
              <button 
                key={device.id} 
                className={`device-item ${isCurrentlyActive ? 'active' : ''}`}
                onClick={() => {
                  if (!isCurrentlyActive) {
                    transferPlayback.mutate(device.id);
                  }
                }}
              >
                <div className="device-icon">
                  {getIcon(device.type, isCurrentlyActive)}
                </div>
                <div className="device-info">
                  <span className="device-name" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    {isLocal ? 'This device' : device.name}
                    {isLocal && (
                      <span style={{ fontSize: '10px', padding: '2px 6px', borderRadius: '4px', background: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}>
                        {state?.syncMode === 'play_along' ? 'Play Along' : state?.syncMode === 'independent' ? 'Independent' : 'Remote'}
                      </span>
                    )}
                  </span>
                  <span className="device-status">
                    {isCurrentlyActive ? 'Listening On' : 'Nimusic Connect'}
                  </span>
                </div>
                {isCurrentlyActive && (
                  <div className="device-active-indicator">
                    <Radio size={16} className="pulsing-radio" />
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}

      <div className="sync-mode-section">
        <h4>This Device's Mode</h4>
        <div className="mode-options">
          <button 
            className={`mode-btn ${state?.syncMode === 'remote' ? 'active' : ''}`}
            onClick={() => player?.setSyncMode('remote')}
          >
            <Cast size={16} /> Control Remote
          </button>
          <button 
            className={`mode-btn ${state?.syncMode === 'play_along' ? 'active' : ''}`}
            onClick={() => player?.setSyncMode('play_along')}
          >
            <Radio size={16} /> Play Along
          </button>
          <button 
            className={`mode-btn ${state?.syncMode === 'independent' ? 'active' : ''}`}
            onClick={() => player?.setSyncMode('independent')}
          >
            <Headphones size={16} /> Independent
          </button>
        </div>
      </div>
    </div>
  );
};
