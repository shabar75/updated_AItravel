import { useState } from 'react';
import { useLocation, Link } from 'wouter';
import { Logo } from '@/components/ui/logo';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/hooks/use-auth';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Plane,
  Hotel,
  Car,
  Utensils,
  Map,
  Headphones,
  Menu,
  User,
  LogOut,
  Settings,
  BookMarked,
  Sparkles,
  MessageSquare,
  LucideIcon,
} from 'lucide-react';
import { NotificationBell } from '@/components/ui/notification-bell';

interface NavItem {
  icon: LucideIcon;
  label: string;
  href: string;
  isNew?: boolean;
  iconColor: string;
  bgColor: string;
}

export function TopNav() {
  const [location] = useLocation();
  const { user, logoutMutation } = useAuth(); // Use logoutMutation instead of logout
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: NavItem[] = [
    { 
      icon: Plane, 
      label: 'Flights', 
      href: '/flights',
      iconColor: 'text-blue-600',
      bgColor: 'bg-blue-50 hover:bg-blue-100'
    },
    { 
      icon: Hotel, 
      label: 'Hotels', 
      href: '/hotels',
      iconColor: 'text-green-600',
      bgColor: 'bg-green-50 hover:bg-green-100'
    },
    { 
      icon: Car, 
      label: 'Rides', 
      href: '/rides',
      iconColor: 'text-purple-600',
      bgColor: 'bg-purple-50 hover:bg-purple-100'
    },
    { 
      icon: Utensils, 
      label: 'Dining', 
      href: '/dining',
      iconColor: 'text-orange-600',
      bgColor: 'bg-orange-50 hover:bg-orange-100'
    },
    { 
      icon: BookMarked, 
      label: 'Trip Planner', 
      href: '/trip-planner/complete',
      iconColor: 'text-red-600',
      bgColor: 'bg-red-50 hover:bg-red-100'
    },
    { 
      icon: Sparkles, 
      label: 'Inspiration', 
      href: '/inspiration',
      iconColor: 'text-yellow-600',
      bgColor: 'bg-yellow-50 hover:bg-yellow-100'
    },
    { 
      icon: MessageSquare, 
      label: 'Chat', 
      href: '/chatbot',
      iconColor: 'text-indigo-600',
      bgColor: 'bg-indigo-50 hover:bg-indigo-100'
    },
  ];

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur-xl supports-[backdrop-filter]:bg-background/60 glass-card">
      <div className="container flex h-16 items-center">
        <div className="flex items-center mr-4">
          <Link href="/dashboard">
            <a className="flex items-center">
              <Logo className="h-8 w-auto" />
            </a>
          </Link>
        </div>

        {/* Desktop Navigation */}
        <nav className="hidden md:flex items-center space-x-2 lg:space-x-3 flex-1">
          {navItems.map((item) => (
            <Link key={item.href} href={item.href}>
              <a
                className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all duration-300 group ${
                  location === item.href
                    ? `${item.bgColor} ${item.iconColor} shadow-medium border border-current/20 hover:-translate-y-0.5`
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted/50 hover:-translate-y-0.5'
                }`}
              >
                <div className={`p-2 rounded-lg transition-all duration-300 group-hover:scale-110 ${
                  location === item.href ? item.bgColor : 'bg-muted/30 group-hover:bg-muted/40'
                }`}>
                  <item.icon className={`h-5 w-5 transition-transform group-hover:rotate-12 ${
                    location === item.href ? item.iconColor : 'text-muted-foreground'
                  }`} />
                </div>
                <span className="hidden lg:inline">{item.label}</span>
                {item.isNew && (
                  <Badge variant="outline" className="ml-1 bg-primary/10 text-[9px] py-0 h-4 animate-pulse-fast">
                    NEW
                  </Badge>
                )}
              </a>
            </Link>
          ))}
        </nav>

        {/* Mobile Menu Button */}
        <Button
          variant="ghost"
          size="icon"
          className="md:hidden"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
        >
          <Menu className="h-5 w-5" />
        </Button>

        {/* Profile and Notifications */}
        <div className="ml-auto flex items-center space-x-2">
          <NotificationBell />

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="relative rounded-full">
                <Avatar className="h-8 w-8">
                  <AvatarImage src={user?.profile_picture} alt={user?.display_name || 'User'} />
                  <AvatarFallback>{user?.display_name?.[0] || 'U'}</AvatarFallback>
                </Avatar>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>My Account</DropdownMenuLabel>

              {/* ✅ Fixed Profile navigation */}
              <DropdownMenuItem asChild>
                <Link href="/profile">
                  <a className="flex items-center">
                    <User className="mr-2 h-4 w-4" />
                    Profile
                  </a>
                </Link>
              </DropdownMenuItem>

              {/* ✅ Fixed Settings navigation */}
              <DropdownMenuItem asChild>
                <Link href="/profile/preferences">
                  <a className="flex items-center">
                    <Settings className="mr-2 h-4 w-4" />
                    Settings
                  </a>
                </Link>
              </DropdownMenuItem>

              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => logoutMutation.mutate()}
                disabled={logoutMutation.isPending}
              >
                <LogOut className="mr-2 h-4 w-4" />
                <span>{logoutMutation.isPending ? 'Logging out...' : 'Log out'}</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Mobile Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t py-4 px-4 space-y-3">
          {navItems.map((item) => (
            <Link key={item.href} href={item.href}>
              <a
                className={`flex items-center p-3 rounded-xl transition-all duration-200 ${
                  location === item.href
                    ? `${item.bgColor} ${item.iconColor} shadow-sm border border-current/20`
                    : 'text-muted-foreground hover:bg-muted/50'
                }`}
                onClick={() => setMobileMenuOpen(false)}
              >
                <div className={`p-2 rounded-lg mr-3 ${location === item.href ? item.bgColor : 'bg-muted/30'} transition-colors`}>
                  <item.icon className={`h-6 w-6 ${location === item.href ? item.iconColor : 'text-muted-foreground'}`} />
                </div>
                <span className="font-medium">{item.label}</span>
                {item.isNew && (
                  <Badge variant="outline" className="ml-auto bg-primary/10 text-[9px] py-0 h-4">
                    NEW
                  </Badge>
                )}
              </a>
            </Link>
          ))}
        </div>
      )}
    </header>
  );
}

export default TopNav;
