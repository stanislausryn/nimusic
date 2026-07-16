import React, { useEffect, useRef } from 'react';
import { Monitor, Smartphone, Laptop, Radio, Headphones, Cast } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api';
import './DevicesPanel.css';

interface DevicesPanelProps {
  isOpen: boolean;
  onClose: () => void;
  activeDeviceId: string | null;
  localDeviceId: string | null;
  player?: any;
  state?: any;
}

interface Device {
  id: string;
  name: string;
  type: string;
  isActive: boolean;
}

export const DevicesPanel: React.FC<DevicesPanelProps> = ({ isOpen, onClose, activeDeviceId, localDeviceId, player, state }) => {
  const queryClient = useQueryClient();
  const menuRef = useRef<HTMLDivElement>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['devices'],
    queryFn: async () => {
      const res = await api.get('/me/devices');
      return res.data.data;
    },
    enabled: isOpen,
    refetchInterval: isOpen ? 5000 : false
  });

  const transferPlayback = useMutation({
    mutationFn: async (deviceId: string) => {
      await api.post('/me/devices/transfer', { deviceId, play: true });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['devices'] });
    }
  });

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        const button = document.querySelector('.btn-icon.devices-btn');
        if (button && button.contains(e.target as Node)) return;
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
  if (localDeviceId && !devices.find(d => d.id === localDeviceId)) {
    devices.push({
      id: localDeviceId,
      name: 'This computer',
      type: 'desktop',
      isActive: true
    });
  }

  return (
    <div className="devices-panel-container" ref={menuRef}>
      <div className="devices-panel-header">
        <h3>Connect to a device</h3>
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
                      <span style={{ fontSize: '10px', padding: '2px 6px', borderRadius: '4px', background: 'var(--bg-surface)', color: 'var(--text-secondary)' }}>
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
