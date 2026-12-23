import React, { useState } from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import ErrorBoundary from './components/ErrorBoundary';
import SplashIntro from './components/SplashIntro';
import WelcomeScreen from './components/WelcomeScreen';
import { isOnboarded } from './components/utils/backup';
import './index.css';

const Root: React.FC = () => {
  const [ready, setReady] = useState<boolean>(() => isOnboarded());
  return (
    <>
      <SplashIntro />
      {ready
        ? <App />
        : <WelcomeScreen onGuestEnter={() => setReady(true)} />}
    </>
  );
};

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <ErrorBoundary>
      <Root />
    </ErrorBoundary>
  </React.StrictMode>
);
