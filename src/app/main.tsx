import { RouterProvider } from '@tanstack/react-router';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { openCatalog } from '@/catalog/client';
import { loadLocale } from '@/i18n';
import { useSettings } from '@/settings/store';
import './globals.css';
import { keepCatalogOffline } from './offline';
import { router } from './router';
import { watchUpdates } from './update';

// Start the only large download before React even renders.
openCatalog().catch(() => {});
keepCatalogOffline();
watchUpdates();

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root');
const show = () =>
  createRoot(root).render(
    <StrictMode>
      <RouterProvider router={router} />
    </StrictMode>,
  );
loadLocale(useSettings.getState().locale).then(show, () => {
  // Without a network the other language may still be here.
  useSettings.getState().update({ locale: 'en' });
  return loadLocale('en').then(show);
});

// The globe is the heaviest page. Once the first one has settled, it gets ready in the background.
addEventListener('load', () => {
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
  if (connection?.saveData) return;
  setTimeout(() => void import('@/globe/globe-page').catch(() => {}), 2500);
});
