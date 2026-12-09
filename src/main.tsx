import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Bench } from './bench/Bench';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Bench />
  </StrictMode>,
);
