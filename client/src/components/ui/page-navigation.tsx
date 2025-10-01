import { useState, useEffect } from 'react';
import { useLocation } from 'wouter';
import { Button } from './button';
import { ChevronLeft, ChevronRight, Home } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PageNavigation {
  path: string;
  title: string;
  icon?: React.ReactNode;
}

// Define the main page navigation flow
const pageFlow: PageNavigation[] = [
  { path: '/dashboard', title: 'Dashboard', icon: <Home className="h-4 w-4" /> },
  { path: '/flights', title: 'Flights' },
  { path: '/hotels', title: 'Hotels' },
  { path: '/rides', title: 'Rides' },
  { path: '/dining', title: 'Dining' },
  { path: '/trip-planner', title: 'Trip Planner' },
  { path: '/inspiration', title: 'Inspiration' },
  { path: '/chatbot', title: 'AI Assistant' },
  { path: '/profile', title: 'Profile' }
];

interface PageNavigationProps {
  className?: string;
  showTitle?: boolean;
  variant?: 'default' | 'minimal' | 'floating';
}

export function PageNavigation({ 
  className, 
  showTitle = true, 
  variant = 'default' 
}: PageNavigationProps) {
  const [location, setLocation] = useLocation();
  const [isAnimating, setIsAnimating] = useState(false);

  // Find current page index
  const currentIndex = pageFlow.findIndex(page => page.path === location);
  
  // If page is not in the flow, don't show navigation
  if (currentIndex === -1) {
    return null;
  }
  
  const currentPage = pageFlow[currentIndex];
  const previousPage = currentIndex > 0 ? pageFlow[currentIndex - 1] : null;
  const nextPage = currentIndex < pageFlow.length - 1 ? pageFlow[currentIndex + 1] : null;

  // Smooth navigation with animation
  const navigateToPage = (path: string) => {
    setIsAnimating(true);
    
    // Add a slight delay for smooth transition
    setTimeout(() => {
      setLocation(path);
      setIsAnimating(false);
    }, 150);
  };

  // Quick access to dashboard
  const goToDashboard = () => {
    if (location !== '/dashboard') {
      navigateToPage('/dashboard');
    }
  };

  // Render based on variant
  if (variant === 'minimal') {
    return (
      <div className={cn(
        "flex items-center gap-2",
        className
      )}>
        {previousPage && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigateToPage(previousPage.path)}
            className="text-muted-foreground hover:text-foreground transition-colors"
            disabled={isAnimating}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
        )}
        
        {nextPage && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigateToPage(nextPage.path)}
            className="text-muted-foreground hover:text-foreground transition-colors"
            disabled={isAnimating}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        )}
      </div>
    );
  }

  if (variant === 'floating') {
    return (
      <div className={cn(
        "fixed bottom-20 right-6 z-40 flex flex-col gap-2",
        "md:bottom-6 md:right-6",
        className
      )}>
        {location !== '/dashboard' && (
          <Button
            variant="secondary"
            size="sm"
            onClick={goToDashboard}
            className="shadow-lg backdrop-blur-sm bg-background/80 hover:bg-background/90 transition-all duration-200"
            disabled={isAnimating}
          >
            <Home className="h-4 w-4" />
          </Button>
        )}
        
        <div className="flex gap-2">
          {previousPage && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigateToPage(previousPage.path)}
              className="shadow-lg backdrop-blur-sm bg-background/80 hover:bg-background/90 transition-all duration-200"
              disabled={isAnimating}
              title={`Previous: ${previousPage.title}`}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
          )}
          
          {nextPage && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigateToPage(nextPage.path)}
              className="shadow-lg backdrop-blur-sm bg-background/80 hover:bg-background/90 transition-all duration-200"
              disabled={isAnimating}
              title={`Next: ${nextPage.title}`}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>
    );
  }

  // Default variant
  return (
    <div className={cn(
      "flex items-center justify-between p-4 bg-background/60 backdrop-blur-sm rounded-lg border",
      "transition-all duration-300",
      isAnimating && "opacity-50",
      className
    )}>
      {/* Previous Page */}
      <div className="flex items-center gap-3">
        {previousPage ? (
          <Button
            variant="outline"
            onClick={() => navigateToPage(previousPage.path)}
            className="gap-2 hover:bg-primary/10 transition-all duration-200"
            disabled={isAnimating}
          >
            <ChevronLeft className="h-4 w-4" />
            {showTitle && (
              <span className="hidden sm:inline">{previousPage.title}</span>
            )}
          </Button>
        ) : (
          <div className="w-24"></div> // Spacer for alignment
        )}
      </div>

      {/* Current Page */}
      {currentPage && showTitle && (
        <div className="flex items-center gap-2 px-4 py-2 bg-primary/10 rounded-md">
          {currentPage.icon}
          <span className="font-medium text-sm">{currentPage.title}</span>
        </div>
      )}

      {/* Next Page */}
      <div className="flex items-center gap-3">
        {nextPage ? (
          <Button
            variant="outline"
            onClick={() => navigateToPage(nextPage.path)}
            className="gap-2 hover:bg-primary/10 transition-all duration-200"
            disabled={isAnimating}
          >
            {showTitle && (
              <span className="hidden sm:inline">{nextPage.title}</span>
            )}
            <ChevronRight className="h-4 w-4" />
          </Button>
        ) : (
          <div className="w-24"></div> // Spacer for alignment
        )}
      </div>
    </div>
  );
}

export default PageNavigation;