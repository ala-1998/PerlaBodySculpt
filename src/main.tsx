import {StrictMode, lazy, Suspense} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

const MedicalFormPage = lazy(() =>
  import('./components/MedicalFormPage').then((module) => ({ default: module.MedicalFormPage })),
);
const Page = window.location.pathname.replace(/\/+$/, '') === '/fiche-medicale'
  ? MedicalFormPage
  : App;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Suspense fallback={<div />}>
      <Page />
    </Suspense>
  </StrictMode>,
);
