import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { initTheme } from './lib/theme';
import { clearLegacyBackendCooldown } from './lib/backend';

clearLegacyBackendCooldown();
initTheme();

createRoot(document.getElementById("root")!).render(<App />);
