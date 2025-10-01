import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { ThemeProvider } from "./components/theme/theme-provider";
import ErrorBoundary from './components/error/ErrorBoundary';
import { initializePWA } from "./pwa";
import "./index.css";
import "./styles/mobile.css";

// Initialize PWA features
initializePWA();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <ThemeProvider defaultTheme="system" storageKey="ui-theme">
        <App />
      </ThemeProvider>
    </ErrorBoundary>
  </React.StrictMode>
);

