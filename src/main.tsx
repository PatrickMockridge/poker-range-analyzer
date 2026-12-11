import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { loadCore } from './wasm/core';
import './styles/app.css';

// Instantiate the engine before the first render so the synchronous belief
// conditioning path can use WASM. If loading fails, the TypeScript engine is
// used and the app renders normally.
void loadCore().finally(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});
