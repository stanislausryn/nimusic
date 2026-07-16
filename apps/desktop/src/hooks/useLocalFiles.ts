import { useState, useEffect, useCallback } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { useSettings } from './useSettings';
import { localDB, LocalAlbumData, LocalTrackData } from '../services/localFilesDB';

export const useLocalFiles = () => {
  const { settings } = useSettings();
  const [albums, setAlbums] = useState<LocalAlbumData[]>([]);
  const [isScanning, setIsScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState<string>('');

  const loadAlbums = useCallback(async () => {
    try {
      const data = await localDB.getAlbums();
      setAlbums(data);
    } catch (e) {
      console.error('Failed to load local albums from DB', e);
    }
  }, []);

  useEffect(() => {
    if (settings.localFilesEnabled) {
      loadAlbums();
    } else {
      setAlbums([]);
    }
  }, [settings.localFilesEnabled, loadAlbums]);

  const rescan = async () => {
    if (!settings.localFilesEnabled || isScanning) return;
    
    setIsScanning(true);
    setScanProgress('Starting scan...');
    
    try {
      // We will completely clear and rescan for simplicity and consistency
      await localDB.clearAll();
      
      const dirs = settings.localFilesDirs || [];
      let totalTracksScanned = 0;
      
      for (const dir of dirs) {
        setScanProgress(`Scanning ${dir}...`);
        try {
          const tracks: LocalTrackData[] = await invoke('scan_local_directory', { path: dir });
          if (tracks && tracks.length > 0) {
            await localDB.addTracks(tracks);
            totalTracksScanned += tracks.length;
          }
        } catch (e) {
          console.error(`Failed to scan directory ${dir}:`, e);
        }
      }
      
      setScanProgress(`Scan complete. Found ${totalTracksScanned} tracks.`);
      await loadAlbums();
    } catch (e) {
      console.error('Rescan failed:', e);
      setScanProgress('Scan failed.');
    } finally {
      setIsScanning(false);
      setTimeout(() => setScanProgress(''), 3000);
    }
  };

  const getAlbumTracks = useCallback(async (albumKey: string) => {
    return localDB.getAlbum(albumKey);
  }, []);

  return {
    albums,
    isScanning,
    scanProgress,
    rescan,
    getAlbumTracks
  };
};
