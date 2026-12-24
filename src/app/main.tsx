import { RouterProvider } from '@tanstack/react-router';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { openCatalog } from '@/catalog/client';
import './globals.css';
import { keepCatalogOffline } from './offline';
import { router } from './router';

// Start the only large download before React even renders.
openCatalog().catch(() => {});
keepCatalogOffline();

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root');
createRoot(root).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
