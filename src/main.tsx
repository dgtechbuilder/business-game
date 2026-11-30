import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './fonts/poppins.css';
import './fonts/twemoji.css';
import './styles.css';

// the icon font starts loading at once, so the first emoji on screen is already the pack's
document.fonts?.load('16px "Biashara Icons"', '🥬').catch(() => {});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
