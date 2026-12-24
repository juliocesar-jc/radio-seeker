import { RouterProvider } from '@tanstack/react-router';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { openCatalog } from '@/catalog/client';
import { loadLocaleOrEnglish } from '@/i18n';
import { useSettings } from '@/settings/store';
import './globals.css';
import { watchErrors } from './errors';
import { watchInstall, watchLaunches } from './install';
import { keepCatalogOffline } from './offline';
import { router } from './router';
import { resumeAfterUpdate, watchUpdates } from './update';

// Start the only large download before React even renders.
openCatalog().catch(() => {});
keepCatalogOffline();
watchErrors();
watchUpdates();
watchInstall();
watchLaunches();

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root');
const show = () =>
  createRoot(root).render(
    <StrictMode>
      <RouterProvider router={router} />
    </StrictMode>,
  );
const language = loadLocaleOrEnglish(useSettings.getState().locale);
// With its page at hand, the first thing React draws is already whole: nothing blinks in between.
void Promise.all([language, router.load().catch(() => {})])
  .then(show)
  .then(resumeAfterUpdate);

// The globe is the heaviest page. Once the first one has settled, it gets ready in the background.
addEventListener('load', () => {
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
  if (connection?.saveData) return;
  setTimeout(() => void import('@/globe/globe-page').catch(() => {}), 2500);
});
