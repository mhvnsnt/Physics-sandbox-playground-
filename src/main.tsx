import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

const originalConsoleError = console.error;
console.error = (...args: any[]) => {
  const argStr = args.map(a => (typeof a === 'string' ? a : (a && a.message) || String(a))).join(' ');
  if (argStr.includes('THREE.GLTFLoader') || argStr.includes('Could not load blob') || argStr.includes('Failed to fetch') || argStr.includes('InvalidBlob')) {
    return;
  }
  originalConsoleError(...args);
};

window.addEventListener('error', (event) => {
  const msg = event.message || (event.error && event.error.message) || String(event.error) || '';
  if (msg.includes('Could not load blob') || msg.includes('Failed to fetch') || msg.includes('InvalidBlob') || msg.includes('THREE.GLTFLoader')) {
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
  }
}, { capture: true });

window.addEventListener('unhandledrejection', (event) => {
  const msg = (event.reason && event.reason.message) || String(event.reason) || '';
  if (msg.includes('Could not load blob') || msg.includes('Failed to fetch') || msg.includes('InvalidBlob') || msg.includes('THREE.GLTFLoader')) {
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
  }
}, { capture: true });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

