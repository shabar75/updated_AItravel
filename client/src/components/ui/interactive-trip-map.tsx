import React, { useState, useEffect, useCallback } from 'react';
import { GoogleMap, useJsApiLoader, Marker, InfoWindow, DirectionsService, DirectionsRenderer } from '@react-google-maps/api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  MapPin, 
  Navigation, 
  Eye, 
  EyeOff, 
  RotateCcw, 
  ExternalLink, 
  Route,
  Car,
  Clock,
  Star,
  ChevronRight
} from 'lucide-react';
import { TripPlan, Activity } from '@/shared/schema';
import { formatCurrency } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';

interface InteractiveTripMapProps {
  plan: TripPlan;
  onActivityClick?: (activity: Activity) => void;
  className?: string;
}

interface MapMarker {
  id: string;
  position: google.maps.LatLng;
  activity: Activity;
  dayIndex: number;
  activityIndex: number;
}

const mapContainerStyle = {
  width: '100%',
  height: '500px'
};

// Default center (San Francisco)
const defaultCenter = {
  lat: 37.7749,
  lng: -122.4194
};

// Map styling options for a beautiful travel theme
const mapOptions = {
  disableDefaultUI: false,
  zoomControl: true,
  streetViewControl: true,
  mapTypeControl: true,
  fullscreenControl: true,
  styles: [
    {
      featureType: "poi",
      elementType: "labels.text",
      stylers: [{ visibility: "off" }]
    },
    {
      featureType: "poi.business",
      stylers: [{ visibility: "off" }]
    },
    {
      featureType: "road",
      elementType: "labels.icon",
      stylers: [{ visibility: "off" }]
    },
    {
      featureType: "transit",
      stylers: [{ visibility: "simplified" }]
    }
  ]
};

// Helper function to geocode activity locations
const geocodeLocation = async (location: string): Promise<google.maps.LatLng | null> => {
  return new Promise((resolve) => {
    const geocoder = new google.maps.Geocoder();
    geocoder.geocode({ address: location }, (results, status) => {
      if (status === 'OK' && results && results[0]) {
        resolve(results[0].geometry.location);
      } else {
        console.warn(`Geocoding failed for ${location}:`, status);
        resolve(null);
      }
    });
  });
};

export function InteractiveTripMap({ plan, onActivityClick, className }: InteractiveTripMapProps) {
  const { isLoaded, loadError } = useJsApiLoader({
    id: 'google-map-script',
    googleMapsApiKey: import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '',
    libraries: ['places', 'geometry']
  });

  const [map, setMap] = useState<google.maps.Map | null>(null);
  const [markers, setMarkers] = useState<MapMarker[]>([]);
  const [selectedMarker, setSelectedMarker] = useState<MapMarker | null>(null);
  const [showRoutes, setShowRoutes] = useState(true);
  const [directionsResponse, setDirectionsResponse] = useState<google.maps.DirectionsResult | null>(null);
  const [isCalculatingRoute, setIsCalculatingRoute] = useState(false);
  const [center, setCenter] = useState(defaultCenter);
  const { toast } = useToast();

  // Process activities to create markers
  useEffect(() => {
    const processActivities = async () => {
      if (!plan.days || !isLoaded || !window.google) return;

      const newMarkers: MapMarker[] = [];
      const bounds = new google.maps.LatLngBounds();

      for (const [dayIndex, day] of (plan.days || []).entries()) {
        if (day.activities) {
          for (const [activityIndex, activity] of day.activities.entries()) {
            try {
              const position = await geocodeLocation(activity.location || '');
              if (position) {
                newMarkers.push({
                  id: `${dayIndex}-${activityIndex}`,
                  position,
                  activity,
                  dayIndex,
                  activityIndex
                });
                bounds.extend(position);
              }
            } catch (error) {
              console.error(`Error geocoding ${activity.location}:`, error);
            }
          }
        }
      }

      setMarkers(newMarkers);

      // Fit map to show all markers
      if (map && newMarkers.length > 0) {
        map.fitBounds(bounds);
        
        // Update center for route calculations
        const boundsCenter = bounds.getCenter();
        if (boundsCenter) {
          setCenter({
            lat: boundsCenter.lat(),
            lng: boundsCenter.lng()
          });
        }
      }
    };

    processActivities();
  }, [plan.days, map, isLoaded]);

  // Calculate and display routes between activities
  useEffect(() => {
    if (!showRoutes || markers.length < 2 || !isLoaded || !window.google) {
      setDirectionsResponse(null);
      return;
    }

    setIsCalculatingRoute(true);

    const directionsService = new google.maps.DirectionsService();
    
    // Create waypoints from all markers except first and last
    const waypoints = markers.slice(1, -1).map(marker => ({
      location: marker.position,
      stopover: true
    }));

    directionsService.route(
      {
        origin: markers[0].position,
        destination: markers[markers.length - 1].position,
        waypoints,
        travelMode: google.maps.TravelMode.DRIVING,
        optimizeWaypoints: true
      },
      (result, status) => {
        setIsCalculatingRoute(false);
        if (status === 'OK' && result) {
          setDirectionsResponse(result);
        } else {
          console.error('Directions request failed:', status);
          toast({
            title: "Route calculation failed",
            description: "Unable to calculate optimal route between activities.",
            variant: "destructive"
          });
        }
      }
    );
  }, [markers, showRoutes, isLoaded, toast]);

  const handleMarkerClick = (marker: MapMarker) => {
    setSelectedMarker(marker);
    onActivityClick?.(marker.activity);
  };

  const handleRecalculateRoute = () => {
    if (markers.length < 2) {
      toast({
        title: "Need more activities",
        description: "Add at least 2 activities to calculate a route.",
      });
      return;
    }

    // Force recalculation by clearing and re-setting markers
    const currentMarkers = [...markers];
    setMarkers([]);
    setTimeout(() => {
      setMarkers(currentMarkers);
      toast({
        title: "Route recalculated",
        description: "Your itinerary route has been optimized.",
      });
    }, 100);
  };

  const openInGoogleMaps = () => {
    if (markers.length === 0) return;

    const origin = markers[0];
    const destination = markers[markers.length - 1];
    const waypoints = markers.slice(1, -1);

    let url = `https://www.google.com/maps/dir/?api=1`;
    url += `&origin=${origin.position.lat()},${origin.position.lng()}`;
    url += `&destination=${destination.position.lat()},${destination.position.lng()}`;
    
    if (waypoints.length > 0) {
      const waypointString = waypoints
        .map(wp => `${wp.position.lat()},${wp.position.lng()}`)
        .join('|');
      url += `&waypoints=${waypointString}`;
    }
    
    url += `&travelmode=driving`;
    
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const openInAppleMaps = () => {
    if (markers.length === 0) return;

    const origin = markers[0];
    const destination = markers[markers.length - 1];

    let url = `maps://maps.apple.com/?`;
    url += `sll=${origin.position.lat()},${origin.position.lng()}`;
    url += `&daddr=${destination.position.lat()},${destination.position.lng()}`;
    url += `&dirflg=d`; // driving directions

    // For mobile devices
    if (/iPad|iPhone|iPod/.test(navigator.userAgent)) {
      window.location.href = url;
    } else {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  const getMarkerIcon = (dayIndex: number, activityIndex: number) => {
    const colors = [
      '#3B82F6', // blue
      '#EF4444', // red  
      '#10B981', // green
      '#F59E0B', // amber
      '#8B5CF6', // purple
      '#EC4899', // pink
    ];
    
    return {
      path: google.maps.SymbolPath.CIRCLE,
      fillColor: colors[dayIndex % colors.length],
      fillOpacity: 1,
      strokeColor: '#ffffff',
      strokeWeight: 2,
      scale: 8,
      labelOrigin: new google.maps.Point(0, 0)
    };
  };

  const onLoad = useCallback((map: google.maps.Map) => {
    setMap(map);
  }, []);

  const onUnmount = useCallback(() => {
    setMap(null);
  }, []);

  // Handle loading and error states
  if (loadError || !import.meta.env.VITE_GOOGLE_MAPS_API_KEY) {
    return (
      <div className={className}>
        <Card>
          <CardContent className="p-6">
            <div className="text-center">
              <div className="text-red-500 mb-2">
                {loadError ? 'Failed to load Google Maps' : 'Google Maps API key not configured'}
              </div>
              <p className="text-sm text-gray-600">
                {loadError 
                  ? 'Please check your Google Maps API key configuration.'
                  : 'Add VITE_GOOGLE_MAPS_API_KEY to your environment variables to enable interactive maps.'
                }
              </p>
              <div className="mt-4 text-center">
                <p className="text-xs text-gray-500">
                  Map features will be limited without API key
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!isLoaded) {
    return (
      <div className={className}>
        <Card>
          <CardContent className="p-6">
            <div className="text-center">
              <div className="animate-pulse">Loading interactive map...</div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className={className}>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Navigation className="h-5 w-5" />
                Interactive Trip Map
              </CardTitle>
              <CardDescription>
                View all your activities and get optimized routes
              </CardDescription>
            </div>
            
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowRoutes(!showRoutes)}
              >
                {showRoutes ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                {showRoutes ? 'Hide Routes' : 'Show Routes'}
              </Button>
              
              <Button
                variant="outline"
                size="sm"
                onClick={handleRecalculateRoute}
                disabled={isCalculatingRoute}
              >
                {isCalculatingRoute ? (
                  <>
                    <RotateCcw className="h-4 w-4 mr-2 animate-spin" />
                    Calculating...
                  </>
                ) : (
                  <>
                    <Route className="h-4 w-4 mr-2" />
                    Recalculate
                  </>
                )}
              </Button>
            </div>
          </div>
        </CardHeader>
        
        <CardContent className="p-0">
          <div className="relative">
            <GoogleMap
              mapContainerStyle={mapContainerStyle}
              center={center}
              zoom={10}
              onLoad={onLoad}
              onUnmount={onUnmount}
              options={mapOptions}
            >
                {/* Activity Markers */}
                {markers.map((marker) => (
                  <Marker
                    key={marker.id}
                    position={marker.position}
                    onClick={() => handleMarkerClick(marker)}
                    icon={getMarkerIcon(marker.dayIndex, marker.activityIndex)}
                    label={{
                      text: `${marker.activityIndex + 1}`,
                      color: 'white',
                      fontSize: '12px',
                      fontWeight: 'bold'
                    }}
                  />
                ))}

                {/* Route Directions */}
                {showRoutes && directionsResponse && (
                  <DirectionsRenderer
                    directions={directionsResponse}
                    options={{
                      suppressMarkers: true,
                      polylineOptions: {
                        strokeColor: '#3B82F6',
                        strokeWeight: 4,
                        strokeOpacity: 0.8
                      }
                    }}
                  />
                )}

                {/* Info Window for selected marker */}
                {selectedMarker && (
                  <InfoWindow
                    position={selectedMarker.position}
                    onCloseClick={() => setSelectedMarker(null)}
                  >
                    <div className="p-2 max-w-sm">
                      <div className="flex items-start justify-between mb-2">
                        <h3 className="font-semibold text-sm text-gray-900">
                          {selectedMarker.activity.activity || selectedMarker.activity.name}
                        </h3>
                        <Badge variant="secondary" className="ml-2 text-xs">
                          Day {selectedMarker.dayIndex + 1}
                        </Badge>
                      </div>
                      
                      <div className="flex items-center gap-1 text-xs text-gray-600 mb-2">
                        <MapPin className="h-3 w-3" />
                        <span>{selectedMarker.activity.location}</span>
                      </div>

                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3 text-xs">
                          {selectedMarker.activity.rating && (
                            <div className="flex items-center gap-1 text-amber-600">
                              <Star className="h-3 w-3 fill-current" />
                              <span>{selectedMarker.activity.rating}</span>
                            </div>
                          )}
                          {selectedMarker.activity.cost && (
                            <span className="text-green-600 font-medium">
                              {typeof selectedMarker.activity.cost === 'number' 
                                ? formatCurrency(selectedMarker.activity.cost) 
                                : selectedMarker.activity.cost}
                            </span>
                          )}
                        </div>
                      </div>

                      {selectedMarker.activity.description && (
                        <p className="text-xs text-gray-700 mt-2 line-clamp-2">
                          {selectedMarker.activity.description}
                        </p>
                      )}
                    </div>
                  </InfoWindow>
                )}
            </GoogleMap>

            {/* Map overlay controls */}
            <div className="absolute bottom-4 left-4 flex gap-2">
              <Button
                size="sm"
                onClick={openInGoogleMaps}
                className="bg-blue-600 hover:bg-blue-700 text-white"
              >
                <ExternalLink className="h-4 w-4 mr-2" />
                Google Maps
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={openInAppleMaps}
                className="bg-gray-900 text-white hover:bg-gray-800"
              >
                <Navigation className="h-4 w-4 mr-2" />
                Apple Maps
              </Button>
            </div>

            {/* Route info overlay */}
            {showRoutes && directionsResponse && (
              <div className="absolute top-4 right-4 bg-white/95 backdrop-blur-sm rounded-lg p-3 shadow-lg border max-w-xs">
                <div className="flex items-center gap-2 text-sm font-medium text-gray-900 mb-1">
                  <Car className="h-4 w-4" />
                  Optimized Route
                </div>
                <div className="flex items-center gap-4 text-xs text-gray-600">
                  <div className="flex items-center gap-1">
                    <Route className="h-3 w-3" />
                    <span>{directionsResponse.routes[0].legs.reduce((total, leg) => total + (leg.distance?.value || 0), 0) / 1000} km</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    <span>{Math.round(directionsResponse.routes[0].legs.reduce((total, leg) => total + (leg.duration?.value || 0), 0) / 60)} min</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}