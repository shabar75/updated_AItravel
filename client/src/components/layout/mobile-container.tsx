
import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { useIsMobile } from "@/hooks/use-mobile";
import { useMobileOptimization } from "@/hooks/use-mobile-optimization";

interface MobileContainerProps {
  children: React.ReactNode;
  className?: string;
  fullWidth?: boolean;
  noPadding?: boolean;
  useBottomNav?: boolean;
  safeAreaTop?: boolean;
  safeAreaBottom?: boolean;
  preventScroll?: boolean;
  style?: React.CSSProperties;
}

export function MobileContainer({ 
  children, 
  className = "", 
  fullWidth = false,
  noPadding = false,
  useBottomNav = false,
  safeAreaTop = false,
  safeAreaBottom = false,
  preventScroll = false,
  style = {}
}: MobileContainerProps) {
  const isMobile = useIsMobile();
  const deviceInfo = useMobileOptimization();
  
  // Determine device-specific classes
  const deviceClasses = [];
  
  if (isMobile) {
    deviceClasses.push('mobile-container');
    
    if (useBottomNav) {
      deviceClasses.push('has-bottom-nav');
    }
    
    if (preventScroll) {
      deviceClasses.push('overflow-hidden');
    }
  }
  
  // Add safe area classes for modern iOS devices
  const safeAreaClasses = [];
  if (safeAreaTop && deviceInfo.isIOS) {
    safeAreaClasses.push('pt-[var(--safe-area-inset-top)]');
  }
  
  if (safeAreaBottom && deviceInfo.isIOS) {
    safeAreaClasses.push('pb-[var(--safe-area-inset-bottom)]');
  }
  
  return (
    <div 
      className={`
        ${isMobile ? 'max-w-full' : (fullWidth ? 'max-w-full' : 'max-w-7xl')} 
        ${!noPadding ? (isMobile ? 'px-4' : 'px-6 lg:px-8') : ''}
        mx-auto w-full
        ${deviceClasses.join(' ')}
        ${safeAreaClasses.join(' ')}
        ${className}
      `}
      style={{
        ...style,
        ...(isMobile && {
          minHeight: deviceInfo.isIOS ? 'calc(100 * var(--vh))' : '100vh'
        })
      }}
    >
      {children}
    </div>
  );
}

/**
 * Mobile page container that automatically handles safe areas and device-specific styling
 */
export function MobilePage({ 
  children, 
  className = "",
  fullWidth = false,
  hasBottomNav = true
}: {
  children: React.ReactNode;
  className?: string;
  fullWidth?: boolean;
  hasBottomNav?: boolean;
}) {
  const deviceInfo = useMobileOptimization();
  
  return (
    <MobileContainer 
      className={`mobile-page ${className}`}
      fullWidth={fullWidth}
      useBottomNav={hasBottomNav}
      safeAreaTop
      safeAreaBottom
    >
      {children}
    </MobileContainer>
  );
}

/**
 * Mobile bottom navigation component that respects safe areas on iOS devices
 */
export function MobileNavigation({ children }: { children: React.ReactNode }) {
  const deviceInfo = useMobileOptimization();
  
  return (
    <nav 
      aria-label="Primary navigation"
      className={`
        mobile-menu
        ${deviceInfo.isIOS ? 'ios-fixed-fix' : ''}
      `}
    >
      {children}
    </nav>
  );
}

/**
 * Mobile navigation item component
 */
export function MobileNavigationItem({ 
  icon, 
  label, 
  isActive, 
  onClick 
}: { 
  icon: React.ReactNode;
  label: string;
  isActive?: boolean;
  onClick?: () => void;
}) {
  const deviceInfo = useMobileOptimization();
  
  return (
    <button 
      className={`
        mobile-menu-item 
        ${isActive ? 'active' : ''}
        ${deviceInfo.isAndroid ? 'android-ripple' : ''}
        min-h-[48px]
        focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2
      `}
      onClick={onClick}
      aria-label={label}
      aria-current={isActive ? 'page' : undefined}
      type="button"
    >
      <div className="mobile-menu-item-icon">{icon}</div>
      <div>{label}</div>
    </button>
  );
}

/**
 * Mobile-optimized bottom sheet component
 */
export function MobileBottomSheet({ 
  children, 
  isOpen, 
  onClose 
}: { 
  children: React.ReactNode;
  isOpen: boolean;
  onClose: () => void;
}) {
  const deviceInfo = useMobileOptimization();
  const sheetRef = React.useRef<HTMLDivElement>(null);
  const previousFocusRef = React.useRef<HTMLElement | null>(null);
  
  // Prevent body scroll and manage focus when sheet is open
  useEffect(() => {
    if (isOpen) {
      // Store the currently focused element
      previousFocusRef.current = document.activeElement as HTMLElement;
      
      // Prevent body scroll
      document.body.style.overflow = 'hidden';
      
      // Hide background content from screen readers properly
      // Since the modal is portaled to document.body, we can safely hide #root
      const appRoot = document.getElementById('root');
      if (appRoot) {
        if ('inert' in appRoot) {
          (appRoot as any).inert = true;
        }
        appRoot.setAttribute('aria-hidden', 'true');
      }
      
      // Focus the sheet after animation
      setTimeout(() => {
        if (sheetRef.current) {
          const firstFocusable = sheetRef.current.querySelector(
            'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
          ) as HTMLElement;
          
          if (firstFocusable) {
            firstFocusable.focus();
          } else {
            sheetRef.current.focus();
          }
        }
      }, 100);
    } else {
      // Restore body scroll
      document.body.style.overflow = '';
      
      // Show background content to screen readers
      const appRoot = document.getElementById('root');
      if (appRoot) {
        if ('inert' in appRoot) {
          (appRoot as any).inert = false;
        }
        appRoot.removeAttribute('aria-hidden');
      }
      
      // Restore focus to the previously focused element
      if (previousFocusRef.current) {
        previousFocusRef.current.focus();
        previousFocusRef.current = null;
      }
    }
    
    return () => {
      document.body.style.overflow = '';
      const appRoot = document.getElementById('root');
      if (appRoot) {
        // Cleanup: Restore #root
        if ('inert' in appRoot) {
          (appRoot as any).inert = false;
        }
        appRoot.removeAttribute('aria-hidden');
      }
    };
  }, [isOpen]);
  
  // Handle keyboard events and focus containment for accessibility
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!isOpen || !sheetRef.current) return;
      
      if (event.key === 'Escape') {
        onClose();
        return;
      }
      
      // Focus trap - handle Tab and Shift+Tab
      if (event.key === 'Tab') {
        const focusableElements = sheetRef.current.querySelectorAll(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        ) as NodeListOf<HTMLElement>;
        
        if (focusableElements.length === 0) return;
        
        const firstElement = focusableElements[0];
        const lastElement = focusableElements[focusableElements.length - 1];
        
        if (event.shiftKey) {
          // Shift + Tab - moving backwards
          if (document.activeElement === firstElement) {
            event.preventDefault();
            lastElement.focus();
          }
        } else {
          // Tab - moving forwards
          if (document.activeElement === lastElement) {
            event.preventDefault();
            firstElement.focus();
          }
        }
      }
    };
    
    // Prevent focus from escaping the dialog via programmatic focus or mouse
    const handleFocusIn = (event: FocusEvent) => {
      if (!isOpen || !sheetRef.current) return;
      
      const target = event.target as HTMLElement;
      if (target && !sheetRef.current.contains(target)) {
        // Focus escaped the dialog, bring it back
        const focusableElements = sheetRef.current.querySelectorAll(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        ) as NodeListOf<HTMLElement>;
        
        if (focusableElements.length > 0) {
          focusableElements[0].focus();
        } else {
          sheetRef.current.focus();
        }
      }
    };
    
    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown);
      document.addEventListener('focusin', handleFocusIn);
    }
    
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('focusin', handleFocusIn);
    };
  }, [isOpen, onClose]);
  
  if (!isOpen) return null;
  
  // Portal the modal to document.body so it's outside the main app
  return createPortal(
    <>
      <div 
        className="fixed inset-0 bg-black/50 z-50 animate-in fade-in" 
        onClick={onClose}
        role="presentation"
      />
      <div 
        ref={sheetRef}
        className={`mobile-bottom-sheet ${isOpen ? 'open' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label="Mobile bottom sheet"
        tabIndex={-1}
      >
        <div className="mobile-bottom-sheet-handle" />
        {children}
      </div>
    </>,
    document.body
  );
}
