import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import App from './App';
import '@nimusic/ui/src/theme.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 0,
      refetchOnMount: 'always',
      refetchOnWindowFocus: true,
    },
  },
});

// Disable default browser context menu for a native app feel
document.addEventListener('contextmenu', e => {
  // @ts-ignore
  if (!import.meta.env.DEV) {
    e.preventDefault();
  } else {
    // In dev, you might still want it for inspecting, but let's disable it anyway 
    // to match production feel, unless they hold shift
    if (!e.shiftKey) e.preventDefault();
  }
});

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>
);
