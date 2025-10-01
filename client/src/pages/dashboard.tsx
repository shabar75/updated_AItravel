import { useState, useEffect } from "react";
import { OnlineUser } from "@shared/schema";
import { socket } from "@/lib/socket";
import TopNav from "@/components/layout/top-nav";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useAuth } from "@/hooks/use-auth";
import { Link, useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import {
  Car,
  Plane,
  UtensilsCrossed,
  Bed,
  Search,
  Calendar,
  Users,
  MapPin,
  ArrowRight,
  Globe,
  MessageCircle,
  X,
  Brain,
  Clock,
  Compass,
  Settings,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ProactiveSuggestions } from "@/components/ui/proactive-suggestions";
import { ChatRoom } from "@/components/ui/chat-room";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { UserPresenceMap } from "@/components/ui/user-presence-map";
import { PageNavigation } from "@/components/ui/page-navigation";
import { ChatRecommendations } from "@/components/ui/chat-recommendations";
import { useIsMobile } from "@/hooks/use-mobile";
import { ResponsivePage } from "@/components/layout/responsive-container";
import { UnifiedJourneyPlanner } from "@/components/journey-planner/unified-journey-planner";
import { MobileNavigation, MobileNavigationItem } from "@/components/layout/mobile-container";

export default function Dashboard() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [showChat, setShowChat] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [showChatRecommendations, setShowChatRecommendations] = useState(false);
  const [showJourneyPlanner, setShowJourneyPlanner] = useState(false);

  const isMobile = useIsMobile();

  // Online users state with real-time updates from Socket.IO
  const [onlineUsers, setOnlineUsers] = useState<OnlineUser[]>([]);

  // Listen for user_list updates from socket.io
  useEffect(() => {
    const handleUserList = (users: OnlineUser[]) => {
      setOnlineUsers(users);
    };

    socket.on('user_list', handleUserList);
    return () => {
      socket.off('user_list', handleUserList);
    };
  }, []);

  // Send location update if user is logged in
  useEffect(() => {
    if (!user) return;

    const authenticateSocket = () => {
      socket.emit('auth', {
        id: user.id,
        username: user.username,
        colorScheme: 'default'
      });
    };

    if (!socket.connected) {
      socket.connect();
      socket.on('connect', () => {
        authenticateSocket();
      });
    } else {
      authenticateSocket();
    }

    const sendLocationUpdate = async () => {
      try {
        try {
          const position = await new Promise<GeolocationPosition>((resolve, reject) => {
            navigator.geolocation.getCurrentPosition(resolve, reject, {
              enableHighAccuracy: true,
              timeout: 10000,
              maximumAge: 60000
            });
          });

          socket.emit('update_location', {
            userId: user.id,
            location: {
              lat: position.coords.latitude, 
              lng: position.coords.longitude
            }
          });
          return;
        } catch (geoError) {
          // Fallback: Send a random location near a major city
          const fallbackLocations = [
            { lat: 40.7128, lng: -74.006 }, // New York
            { lat: 34.0522, lng: -118.2437 }, // Los Angeles
            { lat: 51.5074, lng: -0.1278 }, // London
            { lat: 48.8566, lng: 2.3522 }, // Paris
            { lat: 35.6762, lng: 139.6503 }, // Tokyo
          ];
        
          const baseLocation = fallbackLocations[Math.floor(Math.random() * fallbackLocations.length)];
          const randomLocation = {
            lat: baseLocation.lat + (Math.random() * 0.02 - 0.01),
            lng: baseLocation.lng + (Math.random() * 0.02 - 0.01)
          };
        
          socket.emit('update_location', {
            userId: user.id,
            location: randomLocation
          });
        }
      } catch (error) {
        console.error('Error in location update process:', error);
        if (!socket.connected) {
          socket.connect();
          socket.on('connect', authenticateSocket);
        } else {
          authenticateSocket();
        }
      }
    };

    sendLocationUpdate();
    const locationInterval = setInterval(sendLocationUpdate, 60 * 1000);

    const heartbeatInterval = setInterval(() => {
      if (socket.connected) {
        socket.emit('heartbeat', { userId: user.id });
      } else {
        socket.connect();
        socket.on('connect', authenticateSocket);
      }
    }, 30 * 1000);

    return () => {
      clearInterval(locationInterval);
      clearInterval(heartbeatInterval);
      socket.off('connect', authenticateSocket);
    };
  }, [user]);


  return (
    <div className="min-h-screen bg-gradient-travel">
      <TopNav />
      <PageNavigation variant="floating" />
      <ResponsivePage className="py-4 md:py-8 space-y-6 md:space-y-12">
        
        {/* 1. Journey Planner - On Demand */}
        {!showJourneyPlanner && (
          <Card className="glass-card overflow-hidden">
            <CardContent className="p-8">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
                <div className="flex items-center gap-4">
                  <div className="p-3 rounded-xl bg-gradient-to-br from-primary/20 to-primary/10">
                    <Search className="w-6 h-6 text-primary" />
                  </div>
                  <div>
                    <h3 className="text-2xl font-bold text-gradient-primary mb-2">Plan Your Complete Journey</h3>
                    <p className="text-base text-muted-foreground">Search flights, hotels, rides, and dining all in one place</p>
                  </div>
                </div>
                <Button
                  onClick={() => setShowJourneyPlanner(true)}
                  variant="gradient"
                  size="lg"
                  className="gap-3 group"
                >
                  <Search className="h-5 w-5 group-hover:rotate-12 transition-transform" />
                  Start Planning
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Journey Planner Window - On Demand */}
        <AnimatePresence>
          {showJourneyPlanner && (
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.95 }}
              transition={{ duration: 0.3 }}
            >
              <Card className="overflow-hidden">
                <CardHeader className="border-b bg-white">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Search className="w-5 h-5 text-primary" />
                      <CardTitle>Plan Your Complete Journey</CardTitle>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setShowJourneyPlanner(false)}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="p-0">
                  <UnifiedJourneyPlanner />
                </CardContent>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>

        {/* 2. Smart Planner Section - Mobile Optimized */}
        <div className="grid grid-cols-1 gap-3 md:gap-4">
          {[
            { icon: Brain, label: "Smart Planner", color: "bg-indigo-100 text-indigo-600", path: "/trip-planner", description: "AI-powered trip planning with personalized recommendations" }
          ].map((item, index) => (
            <Link key={index} href={item.path}>
              <motion.div
                className="cursor-pointer h-full"
                whileHover={{ scale: 1.02 }}
                transition={{ type: "spring", stiffness: 400, damping: 10 }}
              >
                <Card className={`${item.color} border-0 h-full`}>
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-3">
                        <item.icon className="h-10 w-10" />
                        <div>
                          <h3 className="font-bold text-xl">{item.label}</h3>
                          <p className="text-sm opacity-80">{item.description}</p>
                        </div>
                      </div>
                      <ArrowRight className="h-6 w-6" />
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            </Link>
          ))}
        </div>

        {/* 3. AI Recommendations Section */}
        <Card className="bg-gradient-to-r from-[#003580] to-[#00224f] text-white">
          <CardContent className="p-6">
            <h2 className="text-2xl font-bold mb-6">AI Travel Recommendations</h2>
            <ProactiveSuggestions />
          </CardContent>
        </Card>

        {/* 4. Quick Actions Section - Mobile Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-3 md:gap-4">
          {[
            { icon: Compass, label: "Discover Places", color: "bg-pink-100 text-pink-600", path: "/destinations/explore" },
            { icon: Bed, label: "Stays", color: "bg-blue-100 text-blue-600", path: "/hotels" },
            { icon: Plane, label: "Flights", color: "bg-purple-100 text-purple-600", path: "/flights" },
            { icon: Car, label: "Car Rentals", color: "bg-green-100 text-green-600", path: "/rides" },
            { icon: UtensilsCrossed, label: "Restaurants", color: "bg-orange-100 text-orange-600", path: "/dining" }
          ].map((item, index) => (
            <Link key={index} href={item.path}>
              <motion.div
                className="cursor-pointer"
                whileHover={{ scale: 1.02 }}
                transition={{ type: "spring", stiffness: 400, damping: 10 }}
              >
                <Card className={`${item.color} border-0 h-full`}>
                  <CardContent className="flex flex-col md:flex-row items-center justify-between p-3 md:p-6 gap-2 md:gap-3">
                    <div className="flex flex-col md:flex-row items-center gap-2 md:gap-3 text-center md:text-left">
                      <item.icon className="h-6 w-6 md:h-8 md:w-8" />
                      <span className="font-semibold text-sm md:text-lg leading-tight">{item.label}</span>
                    </div>
                    <ArrowRight className="h-4 w-4 md:h-5 md:w-5 hidden md:block" />
                  </CardContent>
                </Card>
              </motion.div>
            </Link>
          ))}
        </div>

        {/* 5. Live Features Section - Mobile Responsive */}
        <div className="block">
          {/* Desktop & Mobile Open Button */}
          {!showMap && !showChat && (
            <Card className="overflow-hidden">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Globe className="w-5 h-5 text-primary" />
                    <div>
                      <h3 className="font-semibold">Live Travelers & Chat</h3>
                      <p className="text-sm text-muted-foreground">Connect with other travelers in real-time</p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setShowMap(true)}
                      className="gap-2"
                    >
                      <Globe className="h-4 w-4" />
                      Travelers Map
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setShowChat(true)}
                      className="gap-2"
                    >
                      <MessageCircle className="h-4 w-4" />
                      Live Chat
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Map & Chat Window - Responsive */}
          <AnimatePresence>
            {(showMap || showChat) && (
              <motion.div
                initial={{ opacity: 0, y: 20, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 20, scale: 0.95 }}
                transition={{ duration: 0.3 }}
              >
                <Card className="overflow-hidden">
                  <CardHeader className="border-b bg-white">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Globe className="w-5 h-5 text-primary" />
                        <CardTitle>Live Travelers & Chat</CardTitle>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setShowChatRecommendations(!showChatRecommendations)}
                          className="gap-2"
                        >
                          <Settings className="h-4 w-4" />
                          Chat Rooms
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            setShowMap(false);
                            setShowChat(false);
                            setShowChatRecommendations(false);
                          }}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <div className="grid grid-cols-1 lg:grid-cols-2">
                    {/* Travelers Map */}
                    {showMap && (
                      <div className={showChat ? "border-r" : ""}>
                        <UserPresenceMap onlineUsers={onlineUsers} />
                      </div>
                    )}
                    
                    {/* Chat Section */}
                    {showChat && (
                      <div className="flex flex-col">
                        <div className="flex-1">
                          <ChatRoom />
                        </div>
                        
                        {/* Chat Recommendations - On Demand */}
                        <AnimatePresence>
                          {showChatRecommendations && (
                            <motion.div
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: "auto", opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              transition={{ duration: 0.3 }}
                              className="border-t overflow-hidden"
                            >
                              <div className="p-4 bg-gray-50">
                                <div className="flex items-center justify-between mb-3">
                                  <h3 className="text-sm font-medium text-gray-700">Recommended Chat Rooms</h3>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setShowChatRecommendations(false)}
                                  >
                                    <X className="h-4 w-4" />
                                  </Button>
                                </div>
                                <div className="max-h-60 overflow-auto">
                                  <ChatRecommendations />
                                </div>
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    )}
                  </div>
                </Card>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Mobile Floating Action Buttons */}
        {isMobile && (
          <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-4">
            <Button
              className="rounded-full h-14 w-14 bg-[#003580] hover:bg-[#002255] shadow-lg flex items-center justify-center"
              onClick={() => setShowMap(!showMap)}
            >
              <Globe className="h-6 w-6 text-white" />
            </Button>
            <Button
              className="rounded-full h-14 w-14 bg-[#003580] hover:bg-[#002255] shadow-lg flex items-center justify-center"
              onClick={() => setShowChat(!showChat)}
            >
              <MessageCircle className="h-6 w-6 text-white" />
            </Button>
            <Button
              className="rounded-full h-14 w-14 bg-[#003580] hover:bg-[#002255] shadow-lg flex items-center justify-center"
              onClick={() => setShowChatRecommendations(!showChatRecommendations)}
            >
              <Settings className="h-6 w-6 text-white" />
            </Button>
            
            {/* Mobile Map Overlay */}
            <AnimatePresence>
              {showMap && (
                <motion.div
                  initial={{ opacity: 0, y: 20, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 20, scale: 0.95 }}
                  transition={{ duration: 0.2 }}
                  className="absolute bottom-20 right-0 w-[90vw] max-w-sm"
                >
                  <Card className="overflow-hidden">
                    <CardHeader className="border-b bg-white shadow-sm">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <Globe className="w-5 h-5 text-primary" />
                          <CardTitle>Travelers Map</CardTitle>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setShowMap(false)}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    </CardHeader>
                    <UserPresenceMap onlineUsers={onlineUsers} />
                  </Card>
                </motion.div>
              )}
              
              {/* Mobile Chat Overlay */}
              {showChat && (
                <motion.div
                  initial={{ opacity: 0, y: 20, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 20, scale: 0.95 }}
                  transition={{ duration: 0.2 }}
                  className="absolute bottom-20 right-0 w-[90vw] max-w-sm"
                >
                  <ChatRoom />
                </motion.div>
              )}
              
              {/* Mobile Chat Recommendations Overlay */}
              {showChatRecommendations && (
                <motion.div
                  initial={{ opacity: 0, y: 20, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 20, scale: 0.95 }}
                  transition={{ duration: 0.2 }}
                  className="absolute bottom-20 right-0 w-[90vw] max-w-sm"
                >
                  <Card className="overflow-hidden">
                    <CardHeader className="border-b bg-white shadow-sm">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <Settings className="w-5 h-5 text-primary" />
                          <CardTitle>Recommended Rooms</CardTitle>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setShowChatRecommendations(false)}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent className="p-4 max-h-80 overflow-auto">
                      <ChatRecommendations />
                    </CardContent>
                  </Card>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </ResponsivePage>
      
      {/* Mobile Bottom Navigation */}
      {isMobile && (
        <MobileNavigation>
          <MobileNavigationItem 
            icon={<Compass className="w-5 h-5" />}
            label="Explore"
            isActive
            onClick={() => setLocation('/')}
          />
          <MobileNavigationItem 
            icon={<Search className="w-5 h-5" />}
            label="Plan"
            onClick={() => setShowJourneyPlanner(!showJourneyPlanner)}
          />
          <MobileNavigationItem 
            icon={<Plane className="w-5 h-5" />}
            label="Flights"
            onClick={() => setLocation('/flights')}
          />
          <MobileNavigationItem 
            icon={<MessageCircle className="w-5 h-5" />}
            label="Chat"
            onClick={() => setShowChat(!showChat)}
          />
          <MobileNavigationItem 
            icon={<Globe className="w-5 h-5" />}
            label="Map"
            onClick={() => setShowMap(!showMap)}
          />
        </MobileNavigation>
      )}
    </div>
  );
}