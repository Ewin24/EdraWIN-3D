import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './app/i18n';
import '@fontsource-variable/familjen-grotesk/wght.css';
import '@fontsource-variable/shantell-sans/wght.css';
import './index.css';
import App from './App';

// Registered by hand so that a new version never reloads the page in the middle of a drawing.
if (import.meta.env.PROD) void navigator.serviceWorker?.register('/sw.js').catch(() => {}); // only offline use is lost

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
