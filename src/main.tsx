import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import ContractGate from './ContractGate.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ContractGate />
  </StrictMode>,
);
