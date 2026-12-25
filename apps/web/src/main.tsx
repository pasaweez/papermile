import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { App } from './app.tsx';
import './index.css';

const root = document.getElementById('root')!;
const page = (
  <StrictMode>
    <App />
  </StrictMode>
);
// The build puts the page in index.html, so it shows before this script runs. The dev server does not.
if (root.hasChildNodes()) hydrateRoot(root, page);
else createRoot(root).render(page);
