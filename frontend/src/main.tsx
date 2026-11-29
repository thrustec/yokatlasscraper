import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, MemoryRouter } from 'react-router';
import { App, SON_YOL } from './App';
import { OturumSaglayici } from './auth/OturumContext';
import './styles/unirota.css';
import './styles/sayfalar.css';

// Önizleme dosyası (tek HTML) bir alt adreste açıldığı için adres çubuğunu değiştirmeyen yönlendirici kullanır.
const hafizada = import.meta.env.VITE_ROUTER === 'hafiza';
let ilkYol = '/';
if (hafizada) {
  try {
    ilkYol = sessionStorage.getItem(SON_YOL) ?? '/';
    sessionStorage.removeItem(SON_YOL);
  } catch {
    /* depolama kapalı */
  }
}

// Veri isteklerini sayfa kodu inerken başlat.
void import('./api/katalog').then((k) => k.onYukle(hafizada ? ilkYol : window.location.pathname));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {hafizada ? (
      <MemoryRouter initialEntries={[ilkYol]}>
        <OturumSaglayici>
          <App />
        </OturumSaglayici>
      </MemoryRouter>
    ) : (
      <BrowserRouter>
        <OturumSaglayici>
          <App />
        </OturumSaglayici>
      </BrowserRouter>
    )}
  </StrictMode>,
);
