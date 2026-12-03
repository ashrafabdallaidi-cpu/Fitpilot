import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/archivo';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/barlow-condensed/800.css';
import './styles.css';

// `npm run build:web` builds the Render dashboard; every other build is the Android app
const entry = import.meta.env.VITE_TARGET === 'web' ? import('./dashboard') : import('./App');
const root = createRoot(document.getElementById('root')!);
entry.then((m) => root.render(<StrictMode><m.default /></StrictMode>));
