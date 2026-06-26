import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App';

async function bootstrap() {
  if (import.meta.env.DEV) {
    await import('./mock/inject');
  }

  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
}

bootstrap();
