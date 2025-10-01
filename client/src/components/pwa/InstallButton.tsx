import React, { useState, useEffect } from 'react';
import { Button } from '../ui/button';
import { Download, Smartphone } from 'lucide-react';
import { installPWA, isPWAInstalled } from '../../pwa';

export default function InstallButton() {
  const [showInstall, setShowInstall] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isInstalling, setIsInstalling] = useState(false);

  useEffect(() => {
    // Check if already installed
    setIsInstalled(isPWAInstalled());
    
    // Listen for PWA events from main PWA module
    const handleInstallAvailable = () => {
      setShowInstall(true);
    };
    
    const handleInstallHidden = () => {
      setShowInstall(false);
    };
    
    const handleAppInstalled = () => {
      setIsInstalled(true);
      setShowInstall(false);
    };
    
    window.addEventListener('pwa-install-available', handleInstallAvailable);
    window.addEventListener('pwa-install-hidden', handleInstallHidden);
    window.addEventListener('appinstalled', handleAppInstalled);
    
    return () => {
      window.removeEventListener('pwa-install-available', handleInstallAvailable);
      window.removeEventListener('pwa-install-hidden', handleInstallHidden);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstall = async () => {
    setIsInstalling(true);
    try {
      const installed = await installPWA();
      if (installed) {
        setIsInstalled(true);
        setShowInstall(false);
      }
    } catch (error) {
      console.error('Error installing PWA:', error);
    } finally {
      setIsInstalling(false);
    }
  };

  // Don't show if already installed or install prompt not available
  if (isInstalled || !showInstall) {
    return null;
  }

  return (
    <div className="fixed bottom-4 right-4 z-50">
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg border p-4 max-w-sm">
        <div className="flex items-start space-x-3">
          <div className="flex-shrink-0">
            <Smartphone className="h-6 w-6 text-blue-600" />
          </div>
          <div className="flex-1">
            <h3 className="text-sm font-medium text-gray-900 dark:text-gray-100">
              Install TravelAI App
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              Get quick access and offline features
            </p>
            <div className="flex space-x-2 mt-3">
              <Button
                size="sm"
                onClick={handleInstall}
                disabled={isInstalling}
                className="flex items-center space-x-1"
              >
                <Download className="h-3 w-3" />
                <span>{isInstalling ? 'Installing...' : 'Install'}</span>
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setShowInstall(false)}
                className="text-xs"
              >
                Later
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}