import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import '@fontsource-variable/inter';
import './index.css';

import { App } from './App';
import { applySavedTheme } from './components/theme/themes';
import { getDatabase } from './db/appDatabase';
import { handleAndroidBackButton } from './native/androidBackButton';
import { refreshReminder } from './native/weighInReminder';

applySavedTheme();
handleAndroidBackButton();
refreshReminder().catch((error: unknown) => {
  console.error('Reminder not refreshed', error);
});

// Opens and updates the database right away, so the first screen does not
// wait for it.
getDatabase().catch((error: unknown) => {
  console.error('Database unavailable', error);
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
