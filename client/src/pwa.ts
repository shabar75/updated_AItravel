// PWA and Service Worker management

export interface PWAInstallPrompt {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

declare global {
  interface WindowEventMap {
    beforeinstallprompt: Event & PWAInstallPrompt;
  }
}

let deferredPrompt: PWAInstallPrompt | null = null;

// Register service worker
export function registerServiceWorker(): void {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', async () => {
      try {
        const registration = await navigator.serviceWorker.register('/sw.js', {
          scope: '/'
        });
        
        console.log('ServiceWorker registration successful:', registration.scope);
        
        // Handle service worker updates
        registration.addEventListener('updatefound', () => {
          const newWorker = registration.installing;
          if (newWorker) {
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                // New content is available, notify user
                console.log('New content available, please refresh.');
                showUpdateAvailable();
              }
            });
          }
        });
        
        // Handle messages from service worker
        navigator.serviceWorker.addEventListener('message', (event) => {
          console.log('Message from service worker:', event.data);
        });
        
      } catch (error) {
        console.error('ServiceWorker registration failed:', error);
      }
    });
  }
}

// Handle install prompt
export function setupInstallPrompt(): void {
  window.addEventListener('beforeinstallprompt', (event) => {
    console.log('PWA install prompt triggered');
    event.preventDefault();
    deferredPrompt = event as PWAInstallPrompt;
    showInstallButton();
  });
  
  window.addEventListener('appinstalled', () => {
    console.log('PWA installed successfully');
    hideInstallButton();
    deferredPrompt = null;
  });
}

// Show install button (managed by React component)
function showInstallButton(): void {
  // Install button visibility is managed by React component
  window.dispatchEvent(new CustomEvent('pwa-install-available'));
}

// Hide install button (managed by React component)
function hideInstallButton(): void {
  // Install button visibility is managed by React component
  window.dispatchEvent(new CustomEvent('pwa-install-hidden'));
}

// Trigger install prompt
export async function installPWA(): Promise<boolean> {
  if (!deferredPrompt) {
    console.log('No install prompt available');
    return false;
  }
  
  try {
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    
    console.log(`Install prompt outcome: ${outcome}`);
    deferredPrompt = null;
    
    return outcome === 'accepted';
  } catch (error) {
    console.error('Error during PWA installation:', error);
    return false;
  }
}

// Check if app is installed
export function isPWAInstalled(): boolean {
  return window.matchMedia('(display-mode: standalone)').matches ||
         window.matchMedia('(display-mode: fullscreen)').matches ||
         (window.navigator as any).standalone === true;
}

// Show update available notification
function showUpdateAvailable(): void {
  // Create a simple notification
  const notification = document.createElement('div');
  notification.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    background: #4F46E5;
    color: white;
    padding: 12px 20px;
    border-radius: 8px;
    box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    z-index: 10000;
    font-family: system-ui, sans-serif;
    font-size: 14px;
    cursor: pointer;
  `;
  notification.innerHTML = `
    <div>New update available!</div>
    <div style="font-size: 12px; margin-top: 4px;">Click to refresh</div>
  `;
  
  notification.addEventListener('click', () => {
    window.location.reload();
  });
  
  document.body.appendChild(notification);
  
  // Auto-remove after 10 seconds
  setTimeout(() => {
    if (notification.parentNode) {
      notification.parentNode.removeChild(notification);
    }
  }, 10000);
}

// Request notification permission
export async function requestNotificationPermission(): Promise<boolean> {
  if (!('Notification' in window)) {
    console.log('This browser does not support notifications');
    return false;
  }
  
  if (Notification.permission === 'granted') {
    return true;
  }
  
  if (Notification.permission === 'denied') {
    return false;
  }
  
  const permission = await Notification.requestPermission();
  return permission === 'granted';
}

// Initialize PWA features
export function initializePWA(): void {
  registerServiceWorker();
  setupInstallPrompt();
  
  // Check if running as PWA
  if (isPWAInstalled()) {
    console.log('Running as installed PWA');
    // Add PWA-specific styling or behavior
    document.body.classList.add('pwa-installed');
  }
}

// Export for global use
(window as any).installPWA = installPWA;
(window as any).isPWAInstalled = isPWAInstalled;