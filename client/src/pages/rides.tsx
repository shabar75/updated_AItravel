import { RideStatus } from "@shared/schema";
import { TopNav } from "@/components/layout/top-nav";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Search, MapPin } from "lucide-react";
import { useState, useCallback, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { Input } from "@/components/ui/input";

// Import journey storage utilities
import { getRideSearchData, hasJourneyPlan } from '@/lib/journey-storage';

// Import trip data sync hook
import { useTripDataSync } from '@/hooks/use-trip-data-sync';

// Import page navigation
import { PageNavigation } from '@/components/ui/page-navigation';
import { MapContainer, TileLayer, Marker } from "react-leaflet";
import "leaflet/dist/leaflet.css";

// Fix Leaflet marker icons
import L from "leaflet";
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

interface Location {
  description: string;
  lat?: string;
  lon?: string;
}

interface RouteResponse {
  pickup: {
    name: string;
    lat: string;
    lon: string;
  };
  destination: {
    name: string;
    lat: string;
    lon: string;
  };
  distance: {
    meters: number;
    kilometers: number;
  };
  duration: {
    seconds: number;
    minutes: number;
  };
  deepLinks: {
    googleMapsWeb: string;
    googleMapsApp: string;
    appleMaps: string;
    openStreetMap: string;
  };
  ridingLinks: {
    ola: string;
    uber: string;
  };
}

interface ExtendedRideBooking {
  id: string;
  from: string;
  to: string;
  price: number;
  type: string;
  status: RideStatus;
  pickupLat?: string;
  pickupLon?: string;
  dropoffLat?: string;
  dropoffLon?: string;
  pickupTime: string;
}

// Environment detection
function isPublishedApp(): boolean {
  return typeof window !== 'undefined' && (
    window.location.hostname.includes('.replit.app') ||
    window.location.hostname.includes('replit.dev') ||
    (typeof process !== 'undefined' && process.env?.REPLIT_DEPLOYMENT === '1') ||
    import.meta.env.VITE_REPLIT_DEPLOYMENT === '1'
  );
}

// Mobile device detection
function isMobileDevice(): boolean {
  return typeof window !== 'undefined' && (
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
    window.innerWidth <= 768
  );
}

// Enhanced booking URL generation
function generateBookingUrls(pickup: string, destination: string) {
  const encodedPickup = encodeURIComponent(pickup);
  const encodedDestination = encodeURIComponent(destination);
  const isMobile = isMobileDevice();
  const isPublished = isPublishedApp();
  
  const urls = {
    uber: {
      app: `uber://riderequest?pickup[formatted_address]=${encodedPickup}&destination[formatted_address]=${encodedDestination}`,
      webMobile: `https://m.uber.com/?action=setPickup&pickup[formatted_address]=${encodedPickup}&destination[formatted_address]=${encodedDestination}`,
      webDesktop: `https://uber.com/global/en/ride/?pickup=${encodedPickup}&destination=${encodedDestination}`
    },
    ola: {
      app: `ola://book?pickup=${encodedPickup}&destination=${encodedDestination}`,
      web: `https://book.olacabs.com/?pickup=${encodedPickup}&destination=${encodedDestination}`,
      playStore: `https://play.google.com/store/apps/details?id=com.olacabs.customer&hl=en`
    }
  };
  
  // Return best URLs based on environment
  return {
    uber: {
      primary: isMobile ? urls.uber.app : (isPublished ? urls.uber.webMobile : urls.uber.webDesktop),
      fallback: isMobile ? urls.uber.webMobile : urls.uber.webDesktop,
      ...urls.uber
    },
    ola: {
      primary: isMobile ? urls.ola.app : urls.ola.web,
      fallback: urls.ola.web,
      ...urls.ola
    }
  };
}

export default function RidesPage() {
  const { toast } = useToast();
  const [pickupLocation, setPickupLocation] = useState<Location | null>(null);
  const [dropLocation, setDropLocation] = useState<Location | null>(null);
  const [isLoadingRoute, setIsLoadingRoute] = useState(false);
  const [routeDetails, setRouteDetails] = useState<RouteResponse | null>(null);
  const [selectedRide, setSelectedRide] = useState<ExtendedRideBooking | null>(null);

  // Initialize trip data sync hook
  const { data: tripData, isLoading, error, updatePlanning: updatePlanningData, updateBooking: updateBookingData, syncFromJourneyPlan } = useTripDataSync();

  // Load journey data on component mount
  useEffect(() => {
    const journeyData = getRideSearchData();
    if (journeyData && hasJourneyPlan()) {
      // Note: journey data structure doesn't currently store ride locations
      // This is for future enhancement when ride data is stored in journey
    }
  }, []);

  // Sync trip data with form state
  useEffect(() => {
    if (!tripData) return;
    
    if (tripData.planningData?.destination && !pickupLocation?.description) {
      // Set pickup location from trip planning data if available
      setPickupLocation({
        description: tripData.planningData.destination,
        lat: undefined,
        lon: undefined
      });
    }

    if (tripData.bookingData?.ride?.pickupLocation && !pickupLocation?.description) {
      // Set pickup location from booking data if available
      setPickupLocation({
        description: tripData.bookingData.ride.pickupLocation,
        lat: tripData.bookingData.ride.pickupLat,
        lon: tripData.bookingData.ride.pickupLon
      });
    }

    if (tripData.bookingData?.ride?.dropoffLocation && !dropLocation?.description) {
      // Set drop location from booking data if available
      setDropLocation({
        description: tripData.bookingData.ride.dropoffLocation,
        lat: tripData.bookingData.ride.dropoffLat,
        lon: tripData.bookingData.ride.dropoffLon
      });
    }
  }, [tripData]);

  const calculateRoute = useCallback(async () => {
    if (!pickupLocation || !dropLocation) {
      toast({
        title: "Missing Locations",
        description: "Please enter both pickup and drop-off locations.",
        variant: "destructive",
      });
      return;
    }

    // Sync ride data to trip planning and booking (if tripData is available)
    if (tripData) {
      updatePlanningData({
        destination: pickupLocation.description,
        dates: {
          ...tripData.planningData?.dates,
          startDate: new Date().toISOString()
        }
      });

      updateBookingData({
        ride: {
          ...tripData.bookingData?.ride,
          pickupLocation: pickupLocation.description,
          pickupLat: pickupLocation.lat || "0",
          pickupLon: pickupLocation.lon || "0",
          dropoffLocation: dropLocation.description,
          dropoffLat: dropLocation.lat || "0",
          dropoffLon: dropLocation.lon || "0",
          pickupTime: new Date().toISOString()
        }
      });
    }

    setIsLoadingRoute(true);
    try {
      const payload = {
        pickup: pickupLocation.description.trim(),
        destination: dropLocation.description.trim(),
      };
      const response = await fetch("/api/rides", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
        credentials: "include",
      });
      
      if (!response.ok) {
        const text = await response.text();
        let errorData;
        try {
          errorData = JSON.parse(text);
        } catch {
          errorData = { error: text };
        }
        
        const errorMessage = response.status === 403 
          ? "Access forbidden - check API permissions"
          : response.status === 429
          ? "Rate limit exceeded - please try again later"
          : `API Error (${response.status}): ${errorData.error || response.statusText}`;
          
        toast({
          title: "Route Info Unavailable",
          description: "Route details not available, but you can still book with Ola or Uber",
          variant: "default",
        });
        
        // Create fallback ride booking without route details
        const fallbackRide: ExtendedRideBooking = {
          id: Date.now().toString(),
          from: pickupLocation.description.trim(),
          to: dropLocation.description.trim(),
          price: 35, // Default estimated price
          type: "standard",
          status: "pending" as RideStatus,
          pickupLat: pickupLocation.lat ? String(pickupLocation.lat) : "0",
          pickupLon: pickupLocation.lon ? String(pickupLocation.lon) : "0",
          dropoffLat: dropLocation.lat ? String(dropLocation.lat) : "0",
          dropoffLon: dropLocation.lon ? String(dropLocation.lon) : "0",
          pickupTime: new Date().toISOString(),
        };
        setSelectedRide(fallbackRide);
        setIsLoadingRoute(false);
        return;
      }
      
      const data: RouteResponse = await response.json();
      setRouteDetails(data);

      // Create a ride booking with coordinates
      const newRide: ExtendedRideBooking = {
        id: Date.now().toString(),
        from: data.pickup.name,
        to: data.destination.name,
        price: Math.floor(Math.random() * 50) + 30,
        type: "standard",
        status: "pending" as RideStatus,
        pickupLat: String(data.pickup.lat),
        pickupLon: String(data.pickup.lon),
        dropoffLat: String(data.destination.lat),
        dropoffLon: String(data.destination.lon),
        pickupTime: new Date().toISOString(),
      };
      setSelectedRide(newRide);

      // Sync ride booking data to trip booking (if tripData is available)
      if (tripData) {
        updateBookingData({
          ride: {
            ...tripData.bookingData?.ride,
            pickupLocation: data.pickup.name,
            pickupLat: String(data.pickup.lat),
            pickupLon: String(data.pickup.lon),
            dropoffLocation: data.destination.name,
            dropoffLat: String(data.destination.lat),
            dropoffLon: String(data.destination.lon),
            price: newRide.price,
            type: newRide.type,
            pickupTime: newRide.pickupTime
          }
        });
      }

    } catch (error) {
      console.error("Route calculation error:", error);
      toast({
        title: "Route Info Unavailable",
        description: "Route details not available, but you can still book with Ola or Uber",
        variant: "default",
      });
      
      // Create fallback ride booking without route details
      const fallbackRide: ExtendedRideBooking = {
        id: Date.now().toString(),
        from: pickupLocation?.description.trim() || "Pickup Location",
        to: dropLocation?.description.trim() || "Drop Location",
        price: 35, // Default estimated price
        type: "standard",
        status: "pending" as RideStatus,
        pickupLat: String(pickupLocation?.lat || 0),
        pickupLon: String(pickupLocation?.lon || 0),
        dropoffLat: String(dropLocation?.lat || 0),
        dropoffLon: String(dropLocation?.lon || 0),
        pickupTime: new Date().toISOString(),
      };
      setSelectedRide(fallbackRide);

      // Sync fallback ride booking data to trip booking (if tripData is available)
      if (tripData) {
        updateBookingData({
          ride: {
            ...tripData.bookingData?.ride,
            pickupLocation: fallbackRide.from,
            pickupLat: fallbackRide.pickupLat,
            pickupLon: fallbackRide.pickupLon,
            dropoffLocation: fallbackRide.to,
            dropoffLat: fallbackRide.dropoffLat,
            dropoffLon: fallbackRide.dropoffLon,
            price: fallbackRide.price,
            type: fallbackRide.type,
            pickupTime: fallbackRide.pickupTime
          }
        });
      }
    } finally {
      setIsLoadingRoute(false);
    }
  }, [pickupLocation, dropLocation, toast, tripData, updatePlanningData, updateBookingData]);


  // Auto-detect user location for pickup
  useEffect(() => {
    if (navigator.geolocation && !pickupLocation?.description) {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          try {
            const { latitude, longitude } = position.coords;
            // Reverse geocoding to get address
            const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`);
            const data = await response.json();
            if (data.display_name) {
              setPickupLocation({
                description: data.display_name,
                lat: latitude.toString(),
                lon: longitude.toString()
              });
              toast({
                title: "Location Detected",
                description: "Your current location has been set as pickup point",
              });
            }
          } catch (error) {
            console.error('Error getting location:', error);
          }
        },
        (error) => {
          console.error('Geolocation error:', error);
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 300000 }
      );
    }
  }, []);

  return (
    <div className="min-h-screen bg-[#F5F5F5]">
      <TopNav />
      {/* Floating Page Navigation */}
      <PageNavigation variant="floating" />
      <main className="">
        {/* Hero Search Section */}
        <div className="bg-[#003580] text-white p-4 sm:p-8">
          <div className="max-w-6xl mx-auto">
            <h1 className="text-2xl sm:text-3xl font-bold mb-4 sm:mb-6">Book your ride</h1>
            <p className="text-base sm:text-lg mb-6 sm:mb-8 text-white/90">
              Safe, reliable rides at great prices
            </p>

            <Card className="bg-white shadow-lg border-0">
              <CardContent className="p-4 sm:p-6">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                  {/* Pickup Location */}
                  <div className="md:col-span-5">
                    <label className="text-sm font-medium text-gray-700 mb-2 block">
                      Pickup Location
                    </label>
                    <Input
                      placeholder="Enter pickup location"
                      value={pickupLocation?.description || ""}
                      onChange={(e) => {
                        setPickupLocation({ description: e.target.value });
                        // Sync pickup location to trip data (if available)
                        if (tripData) {
                          updatePlanningData({
                            destination: e.target.value
                          });
                          updateBookingData({
                            ride: {
                              ...tripData.bookingData?.ride,
                              pickupLocation: e.target.value,
                              pickupLat: "0",
                              pickupLon: "0"
                            }
                          });
                        }
                      }}
                      className="w-full"
                    />
                  </div>

                  {/* Drop-off Location */}
                  <div className="md:col-span-5">
                    <label className="text-sm font-medium text-gray-700 mb-2 block">
                      Drop-off Location
                    </label>
                    <Input
                      placeholder="Enter drop-off location"
                      value={dropLocation?.description || ""}
                      onChange={(e) => {
                        setDropLocation({ description: e.target.value });
                        // Sync drop-off location to trip data (if available)
                        if (tripData) {
                          updateBookingData({
                            ride: {
                              ...tripData.bookingData?.ride,
                              dropoffLocation: e.target.value,
                              dropoffLat: "0",
                              dropoffLon: "0"
                            }
                          });
                        }
                      }}
                      className="w-full"
                    />
                  </div>

                  {/* Search Button */}
                  <div className="md:col-span-2">
                    <label className="text-sm font-medium text-gray-700 mb-2 block">
                      &nbsp;
                    </label>
                    <Button 
                      className="w-full h-12 bg-[#006CE4] hover:bg-[#003580] text-white text-lg font-semibold"
                      size="lg"
                      onClick={calculateRoute}
                      disabled={!pickupLocation?.description || !dropLocation?.description || isLoadingRoute}
                    >
                      <Search className="w-5 h-5 mr-2" />
                      {isLoadingRoute ? "Calculating..." : "Search"}
                    </Button>
                  </div>
                </div>

                {/* Always Available Booking Options */}
                {pickupLocation?.description && dropLocation?.description && (() => {
                  const bookingUrls = generateBookingUrls(pickupLocation.description, dropLocation.description);
                  const isMobile = isMobileDevice();
                  const isPublished = isPublishedApp();
                  
                  return (
                    <div className="mt-6 p-4 bg-blue-50 rounded-lg">
                      <h3 className="font-semibold text-blue-800 mb-3">Book Your Ride</h3>
                      <div className="flex gap-3 flex-wrap">
                        {/* Primary Uber Button */}
                        <a
                          href={bookingUrls.uber.primary}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center px-4 py-2 bg-black text-white text-sm rounded-lg hover:bg-gray-800 transition-colors"
                        >
                          {isMobile ? '📱' : '🌐'} Book with Uber
                        </a>
                        
                        {/* Primary Ola Button */}
                        <a
                          href={bookingUrls.ola.primary}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center px-4 py-2 bg-green-600 text-white text-sm rounded-lg hover:bg-green-700 transition-colors"
                        >
                          {isMobile ? '🚖' : '🌐'} Book with Ola
                        </a>
                        
                        {/* Fallback buttons for published environment */}
                        {isPublished && (
                          <>
                            <a
                              href={bookingUrls.uber.fallback}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center px-3 py-1 bg-gray-600 text-white text-xs rounded hover:bg-gray-700 transition-colors"
                            >
                              💻 Uber Fallback
                            </a>
                            <a
                              href={bookingUrls.ola.fallback}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center px-3 py-1 bg-orange-600 text-white text-xs rounded hover:bg-orange-700 transition-colors"
                            >
                              🌐 Ola Web
                            </a>
                          </>
                        )}
                      </div>
                      <p className="text-xs text-blue-600 mt-2">
                        {isPublished ? 
                          'Optimized for published app • Multiple booking options available' :
                          'Available even if route calculation fails • Direct booking with your preferred ride service'
                        }
                      </p>
                    </div>
                  );
                })()}

                {/* Route Results */}
                {routeDetails && (() => {
                  const fallbackUrls = generateBookingUrls(
                    routeDetails.pickup.name, 
                    routeDetails.destination.name
                  );
                  
                  return (
                    <div className="mt-6 p-4 bg-green-50 rounded-lg">
                      <h3 className="font-semibold text-green-800 mb-2">Route Found!</h3>
                      <div className="grid grid-cols-2 gap-4 text-sm text-green-700">
                        <div>
                          <strong>Distance:</strong> {routeDetails.distance.kilometers.toFixed(1)} km
                        </div>
                        <div>
                          <strong>Duration:</strong> {Math.round(routeDetails.duration.minutes)} minutes
                        </div>
                      </div>
                      <div className="mt-3 flex gap-2">
                        <a
                          href={routeDetails.ridingLinks?.uber || fallbackUrls.uber.primary}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center px-3 py-1 bg-black text-white text-sm rounded hover:bg-gray-800"
                        >
                          Book Uber
                        </a>
                        <a
                          href={routeDetails.ridingLinks?.ola || fallbackUrls.ola.primary}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center px-3 py-1 bg-green-600 text-white text-sm rounded hover:bg-green-700"
                        >
                          Book Ola
                        </a>
                      </div>
                    </div>
                  );
                })()}

                {/* Map - Only show with valid, non-zero coordinates */}
                {selectedRide && 
                 selectedRide.pickupLat && selectedRide.pickupLon &&
                 Number.isFinite(parseFloat(selectedRide.pickupLat)) && 
                 Number.isFinite(parseFloat(selectedRide.pickupLon)) &&
                 parseFloat(selectedRide.pickupLat) !== 0 && 
                 parseFloat(selectedRide.pickupLon) !== 0 && (
                  <div className="mt-6 h-64 rounded-lg overflow-hidden">
                    <MapContainer
                      center={[parseFloat(selectedRide.pickupLat), parseFloat(selectedRide.pickupLon)]}
                      zoom={10}
                      style={{ height: "100%", width: "100%" }}
                    >
                      <TileLayer
                        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                      />
                      <Marker position={[parseFloat(selectedRide.pickupLat), parseFloat(selectedRide.pickupLon)]} />
                      {selectedRide.dropoffLat && selectedRide.dropoffLon && 
                       Number.isFinite(parseFloat(selectedRide.dropoffLat)) && 
                       Number.isFinite(parseFloat(selectedRide.dropoffLon)) &&
                       parseFloat(selectedRide.dropoffLat) !== 0 && 
                       parseFloat(selectedRide.dropoffLon) !== 0 && (
                        <Marker position={[parseFloat(selectedRide.dropoffLat), parseFloat(selectedRide.dropoffLon)]} />
                      )}
                    </MapContainer>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>

      </main>
    </div>
  );
}