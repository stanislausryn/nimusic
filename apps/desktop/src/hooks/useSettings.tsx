import { useState, useEffect } from 'react';

export type StreamingQuality = 'original' | '320' | '128';

interface AppSettings {
  streamingQuality: StreamingQuality;
  discordEnabled: boolean;
  discordShowPaused: boolean;
  discordServeImages: boolean;
  localFilesEnabled: boolean;
  localFilesDirs: string[];
}

const defaultSettings: AppSettings = {
  streamingQuality: 'original',
  discordEnabled: true,
  discordShowPaused: true,
  discordServeImages: false,
  localFilesEnabled: false,
  localFilesDirs: []
};

export const useSettings = () => {
  const [settings, setSettings] = useState<AppSettings>(defaultSettings);

  useEffect(() => {
    const saved = localStorage.getItem('nimusic_settings');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setSettings({ ...defaultSettings, ...parsed });
      } catch (e) {}
    }
  }, []);

  const updateSetting = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
    const newSettings = { ...settings, [key]: value };
    setSettings(newSettings);
    localStorage.setItem('nimusic_settings', JSON.stringify(newSettings));

    
    // Dispatch event so other instances of the hook can update
    window.dispatchEvent(new CustomEvent('nimusic:settings-updated', { detail: newSettings }));
  };

  useEffect(() => {
    const handleUpdate = (e: any) => setSettings(e.detail);
    window.addEventListener('nimusic:settings-updated', handleUpdate);
    return () => window.removeEventListener('nimusic:settings-updated', handleUpdate);
  }, []);

  return { settings, updateSetting };
};
