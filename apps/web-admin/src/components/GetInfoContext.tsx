import React, { createContext, useContext, useState } from 'react';
import { GetInfoModal } from './GetInfoModal';
import { useNavigate } from 'react-router-dom';

export type GetInfoType = 'track' | 'album' | 'artist' | 'playlist';

interface GetInfoContextType {
  showInfo: (type: GetInfoType, item: any) => void;
}

const GetInfoContext = createContext<GetInfoContextType | null>(null);

export const useGetInfo = () => {
  const ctx = useContext(GetInfoContext);
  if (!ctx) throw new Error('useGetInfo must be used within GetInfoProvider');
  return ctx;
};

export const GetInfoProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [modalItem, setModalItem] = useState<{ type: GetInfoType; item: any } | null>(null);
  const navigate = useNavigate();

  const handleNavigate = (type: 'album' | 'artist', id: string) => {
    navigate(`/${type}/${id}`);
  };

  return (
    <GetInfoContext.Provider value={{ showInfo: (type, item) => setModalItem({ type, item }) }}>
      {children}
      {modalItem && (
        <GetInfoModal
          type={modalItem.type}
          item={modalItem.item}
          onClose={() => setModalItem(null)}
          onNavigate={handleNavigate}
        />
      )}
    </GetInfoContext.Provider>
  );
};
