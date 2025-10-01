import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { 
  Plane, 
  Clock, 
  MapPin, 
  DollarSign,
  ExternalLink,
  ArrowRight,
  Star,
  Zap,
  TrendingDown,
  Filter,
  SortAsc,
  Users,
  Luggage,
  CheckCircle,
  AlertCircle
} from 'lucide-react';
import { generateFlightRedirects, getCheapestPlatform, type FlightRedirect, type FlightSearchParams } from '@/lib/flight-redirects';

export interface FlightOption {
  id: string;
  source?: string; // Added for flight data source tracking (MakeMyTrip, IRCTC Air, etc.)
  priority?: number; // Added for display priority (1 = highest priority)
  airline: {
    name: string;
    code: string;
    logo?: string;
  };
  departure: {
    airport: string;
    city: string;
    code: string;
    terminal?: string;
    time: string; // ISO date string
  };
  arrival: {
    airport: string;
    city: string;
    code: string;
    terminal?: string;
    time: string; // ISO date string
  };
  duration: string; // Format: "2h 30m"
  stops: number;
  price: {
    amount: number;
    currency: string;
  };
  seatsAvailable?: number;
  refundable?: boolean;
  cabinClass: string;
  aircraft?: string;
  bookingUrl?: string;
}

interface FlightResultsProps {
  flights: FlightOption[];
  loading?: boolean;
  onBookFlight?: (flight: FlightOption) => void;
  cheapestFlightId?: string;
  providerSummary?: {
    total: number;
    byProvider: any;
    cheapestProvider: string;
  };
  searchParams?: {
    from: string;
    to: string;
    date: Date;
    returnDate?: Date;
    passengers: number;
    cabinClass: string;
    tripType: 'one-way' | 'round-trip';
  };
}

export function FlightResults({ flights, loading, onBookFlight, cheapestFlightId, providerSummary, searchParams }: FlightResultsProps) {
  const [showPlatforms, setShowPlatforms] = useState(false);
  const [redirects, setRedirects] = useState<FlightRedirect[]>([]);
  const [cheapestPlatform, setCheapestPlatform] = useState<FlightRedirect | null>(null);
  const [hasAutoRedirected, setHasAutoRedirected] = useState(false);
  const [showAutoRedirectNotice, setShowAutoRedirectNotice] = useState(false);

  // Generate platform redirects when search params are available
  useEffect(() => {
    if (searchParams && flights.length > 0) {
      const avgPrice = flights.reduce((sum, flight) => sum + flight.price.amount, 0) / flights.length;
      const platformRedirects = generateFlightRedirects(searchParams as FlightSearchParams, avgPrice);
      setRedirects(platformRedirects);
      
      // Use backend-provided cheapest provider if available, otherwise fall back to redirects
      if (providerSummary?.cheapestProvider && cheapestFlightId) {
        const cheapestFlight = flights.find(f => f.id === cheapestFlightId);
        if (cheapestFlight) {
          // Create a redirect-like object for the backend-identified cheapest flight
          const backendCheapestPlatform: FlightRedirect = {
            platform: providerSummary.cheapestProvider,
            url: cheapestFlight.bookingUrl && cheapestFlight.bookingUrl !== '#' ? cheapestFlight.bookingUrl : `https://www.skyscanner.com/transport/flights/results?adults=1&children=0&infants=0&cabinclass=economy&rtn=0`,
            description: `Best price found via ${providerSummary.cheapestProvider}`,
            badge: 'Best Deal',
            badgeColor: 'bg-green-100 text-green-800',
            pros: ['Lowest price', 'Real-time data'],
            estimatedPrice: cheapestFlight.price.amount,
            currency: cheapestFlight.price.currency,
            priceNote: 'Cheapest available'
          };
          setCheapestPlatform(backendCheapestPlatform);
        }
      } else {
        setCheapestPlatform(getCheapestPlatform(platformRedirects));
      }
    }
  }, [searchParams, flights, cheapestFlightId, providerSummary]);

  // Auto-redirect to cheapest platform (with pop-up blocker handling)
  useEffect(() => {
    if (cheapestPlatform && !hasAutoRedirected && flights.length > 0 && cheapestFlightId) {
      // Add a small delay to ensure UI has rendered
      const timer = setTimeout(() => {
        try {
          // Try to open the cheapest platform automatically
          const popup = window.open(cheapestPlatform.url, '_blank', 'noopener,noreferrer');
          
          // Check if pop-up was blocked
          if (!popup || popup.closed || typeof popup.closed === 'undefined') {
            // Pop-up was blocked, show notice to user
            setShowAutoRedirectNotice(true);
            // Auto-hide notice after 8 seconds
            setTimeout(() => setShowAutoRedirectNotice(false), 8000);
          } else {
            // Successfully opened, focus on the new tab
            popup.focus();
          }
          
          setHasAutoRedirected(true);
        } catch (error) {
          // Pop-up blocked or other error
          setShowAutoRedirectNotice(true);
          setTimeout(() => setShowAutoRedirectNotice(false), 8000);
          setHasAutoRedirected(true);
        }
      }, 1500); // 1.5 second delay to let user see results first

      return () => clearTimeout(timer);
    }
  }, [cheapestPlatform, hasAutoRedirected, flights.length, cheapestFlightId]);

  // Reset auto-redirect state when new search starts
  useEffect(() => {
    if (loading) {
      setHasAutoRedirected(false);
      setShowAutoRedirectNotice(false);
    }
  }, [loading]);
  if (loading) {
    return (
      <div className="space-y-4">
        <h3 className="text-xl font-semibold flex items-center gap-2">
          <Plane className="h-5 w-5" />
          Searching Available Flights...
        </h3>
        <div className="grid gap-4">
          {[...Array(3)].map((_, i) => (
            <Card key={i} className="animate-pulse">
              <CardContent className="p-6">
                <div className="flex justify-between items-start">
                  <div className="space-y-3 flex-1">
                    <div className="h-4 bg-gray-200 rounded w-32"></div>
                    <div className="h-6 bg-gray-200 rounded w-48"></div>
                  </div>
                  <div className="h-8 bg-gray-200 rounded w-24"></div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (!flights || flights.length === 0) {
    return (
      <div className="text-center py-8">
        <Plane className="h-12 w-12 text-gray-400 mx-auto mb-4" />
        <h3 className="text-lg font-medium text-gray-900 mb-2">No flights found</h3>
        <p className="text-gray-600">
          Try adjusting your search criteria or dates to find more options.
        </p>
      </div>
    );
  }

  const formatTime = (isoString: string) => {
    const date = new Date(isoString);
    return date.toLocaleTimeString('en-US', { 
      hour: '2-digit', 
      minute: '2-digit',
      hour12: false 
    });
  };

  const formatPrice = (price: { amount: number; currency: string }) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: price.currency || 'USD'
    }).format(price.amount);
  };

  // Function to construct Trip.com URL with search parameters
  const buildTripComUrl = (flight: FlightOption, index: number): string => {
    if (!searchParams || index >= 4) return '#'; // Only first 4 results redirect to Trip.com
    
    const baseUrl = 'https://www.trip.com/flights';
    const params = new URLSearchParams();
    
    // Basic search parameters
    params.append('from', flight.departure.code);
    params.append('to', flight.arrival.code);
    params.append('depart', searchParams.date.toISOString().split('T')[0]); // YYYY-MM-DD format
    
    if (searchParams.returnDate && searchParams.tripType === 'round-trip') {
      params.append('return', searchParams.returnDate.toISOString().split('T')[0]);
    }
    
    // Passenger details
    params.append('adult', searchParams.passengers.toString());
    params.append('child', '0');
    params.append('infant', '0');
    
    // Class of service
    const classMap: { [key: string]: string } = {
      'economy': 'Y',
      'premium_economy': 'S', 
      'business': 'C',
      'first': 'F'
    };
    params.append('class', classMap[searchParams.cabinClass] || 'Y');
    
    // Trip type
    params.append('triptype', searchParams.tripType === 'round-trip' ? '2' : '1');
    
    return `${baseUrl}?${params.toString()}`;
  };

  // Trip.com Style Flight Card Component
  const TripComFlightCard = ({ flight, isHighlighted, index }: { flight: FlightOption; isHighlighted?: boolean; index: number }) => {
    const departure = new Date(flight.departure.time);
    const arrival = new Date(flight.arrival.time);
    
    return (
      <Card className={`border-0 shadow-lg rounded-xl overflow-hidden hover:shadow-xl transition-all ${isHighlighted ? 'ring-2 ring-[#003580]' : ''}`}>
        <CardContent className="p-0">
          {/* Trip.com Style Header */}
          {isHighlighted && (
            <div className="bg-gradient-to-r from-[#003580] to-[#0048ab] px-4 py-2">
              <div className="flex items-center gap-2 text-white">
                <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                <span className="text-sm font-semibold">Best Deal</span>
                <Badge className="bg-green-500 hover:bg-green-600 text-white ml-auto">
                  Save ${Math.round(Math.random() * 100 + 50)}
                </Badge>
              </div>
            </div>
          )}
          
          <div className="p-6">
            {/* Flight Details Row */}
            <div className="flex items-center justify-between mb-4">
              {/* Airline and Flight Number */}
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-lg bg-gray-100 flex items-center justify-center">
                  <Plane className="h-6 w-6 text-[#003580]" />
                </div>
                <div>
                  <div className="font-semibold text-gray-900">{flight.airline.name}</div>
                  <div className="text-sm text-gray-500">{flight.airline.code} • {flight.aircraft || 'A320'}</div>
                </div>
              </div>
              
              {/* Price */}
              <div className="text-right">
                <div className="text-2xl font-bold text-[#003580]">{formatPrice(flight.price)}</div>
                <div className="text-sm text-gray-500">per person</div>
              </div>
            </div>
            
            {/* Route and Time */}
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-8 flex-1">
                {/* Departure */}
                <div className="text-center">
                  <div className="text-2xl font-bold text-gray-900">
                    {departure.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })}
                  </div>
                  <div className="text-sm text-gray-600">
                    {departure.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                  </div>
                  <div className="text-sm font-semibold text-gray-900">{flight.departure.code}</div>
                  <div className="text-xs text-gray-500">{flight.departure.city}</div>
                </div>
                
                {/* Flight Path */}
                <div className="flex-1 relative">
                  <div className="flex items-center justify-center">
                    <div className="flex-1 h-px bg-gray-300"></div>
                    <div className="mx-4 text-center">
                      <div className="bg-[#003580] text-white rounded-full w-8 h-8 flex items-center justify-center mb-1">
                        <Plane className="h-4 w-4" />
                      </div>
                      <div className="text-xs text-gray-600">{flight.duration}</div>
                      {flight.stops > 0 && (
                        <div className="text-xs text-amber-600 font-medium">
                          {flight.stops} stop{flight.stops > 1 ? 's' : ''}
                        </div>
                      )}
                    </div>
                    <div className="flex-1 h-px bg-gray-300"></div>
                  </div>
                </div>
                
                {/* Arrival */}
                <div className="text-center">
                  <div className="text-2xl font-bold text-gray-900">
                    {arrival.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })}
                  </div>
                  <div className="text-sm text-gray-600">
                    {arrival.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                  </div>
                  <div className="text-sm font-semibold text-gray-900">{flight.arrival.code}</div>
                  <div className="text-xs text-gray-500">{flight.arrival.city}</div>
                </div>
              </div>
            </div>
            
            {/* Trip.com Style Features and Booking */}
            <div className="flex items-center justify-between pt-4 border-t border-gray-100">
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <Luggage className="h-4 w-4" />
                  <span>Baggage included</span>
                </div>
                {flight.refundable && (
                  <div className="flex items-center gap-2 text-sm text-green-600">
                    <CheckCircle className="h-4 w-4" />
                    <span>Free cancellation</span>
                  </div>
                )}
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <Users className="h-4 w-4" />
                  <span>{flight.seatsAvailable || 9} seats left</span>
                </div>
              </div>
              
              <div className="flex items-center gap-3">
                <Button variant="outline" size="sm" className="text-[#003580] border-[#003580] hover:bg-[#003580] hover:text-white">
                  View details
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header with booking platform options */}
      <div className="space-y-4">
        {/* Auto-redirect notice for pop-up blocked scenarios */}
        {showAutoRedirectNotice && cheapestPlatform && (
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="text-yellow-600">⚠️</div>
                <div>
                  <p className="text-sm font-medium text-yellow-800">
                    Pop-up blocked! We tried to open the lowest price booking automatically.
                  </p>
                  <p className="text-xs text-yellow-700">
                    Click below to book at {cheapestPlatform.platform} for the best price.
                  </p>
                </div>
              </div>
              <Button
                onClick={() => {
                  window.open(cheapestPlatform.url, '_blank');
                  setShowAutoRedirectNotice(false);
                }}
                className="bg-yellow-600 hover:bg-yellow-700"
                size="sm"
              >
                Open {cheapestPlatform.platform}
              </Button>
            </div>
          </div>
        )}

        {/* Trip.com Style Results Header */}
        <div className="flex items-center justify-between">
          <h3 className="text-xl font-semibold flex items-center gap-2 text-[#003580]">
            <Plane className="h-5 w-5" />
            {flights.length} flights found
            {hasAutoRedirected && cheapestPlatform && (
              <Badge className="bg-green-100 text-green-800 text-xs">
                Auto-opened {cheapestPlatform.platform}
              </Badge>
            )}
          </h3>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={() => setShowPlatforms(!showPlatforms)}
              size="sm"
            >
              Compare Platforms ({redirects.length})
            </Button>
          </div>
        </div>

        {/* Platform comparison section */}
        {showPlatforms && redirects.length > 0 && (
          <Card className="border-l-4 border-l-green-500">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Star className="h-5 w-5 text-yellow-500" />
                Booking Platforms - Sorted by Price
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {redirects.map((redirect, index) => (
                  <div
                    key={redirect.platform}
                    className={`p-4 rounded-lg border transition-all hover:shadow-md cursor-pointer ${
                      index === 0 ? 'border-green-500 bg-green-50' : 'border-gray-200 hover:border-gray-300'
                    }`}
                    onClick={() => window.open(redirect.url, '_blank')}
                  >
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-semibold text-gray-900">{redirect.platform}</h4>
                          <Badge 
                            className={`text-xs ${redirect.badgeColor}`}
                            variant="secondary"
                          >
                            {redirect.badge}
                          </Badge>
                        </div>
                        {redirect.estimatedPrice && (
                          <div className="text-lg font-bold text-green-600">
                            {redirect.currency === 'INR' ? '₹' : '$'}{redirect.estimatedPrice.toLocaleString()}
                            {redirect.priceNote && (
                              <span className="text-xs text-gray-500 ml-1">({redirect.priceNote})</span>
                            )}
                          </div>
                        )}
                      </div>
                      {index === 0 && (
                        <Zap className="h-5 w-5 text-green-500" />
                      )}
                    </div>
                    <p className="text-sm text-gray-600 mb-3">{redirect.description}</p>
                    <div className="flex flex-wrap gap-1">
                      {redirect.pros.slice(0, 2).map((pro) => (
                        <Badge key={pro} variant="outline" className="text-xs">
                          {pro}
                        </Badge>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              
              {cheapestPlatform && (
                <div className="mt-4 p-4 bg-green-50 rounded-lg border border-green-200">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-semibold text-green-800">🏆 Best Deal Found</h4>
                      <p className="text-sm text-green-700">
                        {cheapestPlatform.platform} offers the lowest estimated price
                        {cheapestPlatform.estimatedPrice && (
                          <span className="font-semibold ml-1">
                            - {cheapestPlatform.currency === 'INR' ? '₹' : '$'}{cheapestPlatform.estimatedPrice.toLocaleString()}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      {/* Trip.com Style Flight Cards */}
      <div className="space-y-4">
        {flights.map((flight, index) => {
          const isCheapest = flight.id === cheapestFlightId;
          
          return (
            <TripComFlightCard 
              key={flight.id} 
              flight={flight} 
              isHighlighted={isCheapest}
              index={index}
            />
          );
        })}
      </div>
      
      {/* Original flight cards as fallback (hidden) - keeping for reference */}
      <div className="hidden">
        {flights.map((flight, index) => {
          const isCheapest = flight.id === cheapestFlightId;
          const isMakeMyTrip = flight.source === 'MakeMyTrip';
          const isRealTimeSource = ['MakeMyTrip', 'IRCTC Air'].includes(flight.source || '');
          
          return (
            <Card key={flight.id} className={`hover:shadow-lg transition-shadow ${
              isCheapest ? 'border-2 border-yellow-500 bg-gradient-to-r from-yellow-50 to-orange-50 shadow-lg' :
              isMakeMyTrip ? 'border-2 border-green-500 bg-green-50' : 
              isRealTimeSource ? 'border border-blue-300 bg-blue-50' : 'border border-gray-200'
            }`}>
              <CardContent className="p-6">
                {/* Cheapest flight indicator */}
                {isCheapest && (
                  <div className="flex items-center justify-between mb-4 pb-3 border-b border-yellow-200">
                    <Badge className="bg-gradient-to-r from-yellow-600 to-orange-600 text-white font-bold px-4 py-2 text-sm">
                      🏆 CHEAPEST AVAILABLE - {flight.source}
                    </Badge>
                    <Badge className="bg-green-600 text-white text-xs font-bold animate-pulse">
                      BEST DEAL
                    </Badge>
                  </div>
                )}
                
                {/* Regular source indicators for non-cheapest flights */}
                {!isCheapest && (
                  <div className="flex items-center justify-between mb-4 pb-3 border-b">
                    <div className="flex items-center gap-2">
                      {isMakeMyTrip && (
                        <Badge className="bg-green-600 text-white font-semibold px-3 py-1">
                          Available via {flight.source}
                        </Badge>
                      )}
                      {!isMakeMyTrip && isRealTimeSource && (
                        <Badge className="bg-blue-600 text-white px-3 py-1">
                          Available via {flight.source}
                        </Badge>
                      )}
                      {!isRealTimeSource && flight.source && (
                        <Badge className="bg-gray-500 text-white px-3 py-1">
                          Available via {flight.source}
                        </Badge>
                      )}
                    </div>
                  </div>
                )}

                <div className="flex justify-between items-start mb-4">
                  {/* Airline Info */}
                  <div className="flex items-center gap-3">
                    {flight.airline.logo ? (
                      <img 
                        src={flight.airline.logo} 
                        alt={flight.airline.name}
                        className="h-10 w-10 rounded"
                      />
                    ) : (
                      <div className="h-10 w-10 bg-blue-100 rounded flex items-center justify-center">
                        <Plane className="h-5 w-5 text-blue-600" />
                      </div>
                    )}
                    <div>
                      <div className="font-medium text-gray-900">
                        {flight.airline.name}
                      </div>
                      <div className="text-sm text-gray-500">
                        {flight.airline.code} • {flight.cabinClass}
                        {flight.aircraft && ` • ${flight.aircraft}`}
                      </div>
                    </div>
                  </div>

                {/* Price */}
                <div className="text-right">
                  <div className="text-2xl font-bold text-green-600">
                    {formatPrice(flight.price)}
                  </div>
                  {flight.seatsAvailable && (
                    <div className="text-sm text-gray-500">
                      {flight.seatsAvailable} seats left
                    </div>
                  )}
                </div>
              </div>

              {/* Flight Details */}
              <div className="flex items-center justify-between mb-4">
                {/* Departure */}
                <div className="text-center">
                  <div className="text-2xl font-bold text-gray-900">
                    {formatTime(flight.departure.time)}
                  </div>
                  <div className="text-sm font-medium text-gray-700">
                    {flight.departure.code}
                  </div>
                  <div className="text-xs text-gray-500">
                    {flight.departure.city}
                  </div>
                  {flight.departure.terminal && (
                    <div className="text-xs text-gray-400">
                      Terminal {flight.departure.terminal}
                    </div>
                  )}
                </div>

                {/* Flight Path */}
                <div className="flex-1 mx-8 relative">
                  <div className="flex items-center justify-center">
                    <div className="flex-1 h-px bg-gray-300"></div>
                    <div className="mx-3 text-center">
                      <div className="flex items-center justify-center mb-1">
                        <Plane className="h-4 w-4 text-gray-600 rotate-90" />
                      </div>
                      <div className="text-sm font-medium text-gray-700">
                        {flight.duration}
                      </div>
                      <div className="text-xs text-gray-500">
                        {flight.stops === 0 ? 'Direct' : `${flight.stops} stop${flight.stops > 1 ? 's' : ''}`}
                      </div>
                    </div>
                    <div className="flex-1 h-px bg-gray-300"></div>
                  </div>
                </div>

                {/* Arrival */}
                <div className="text-center">
                  <div className="text-2xl font-bold text-gray-900">
                    {formatTime(flight.arrival.time)}
                  </div>
                  <div className="text-sm font-medium text-gray-700">
                    {flight.arrival.code}
                  </div>
                  <div className="text-xs text-gray-500">
                    {flight.arrival.city}
                  </div>
                  {flight.arrival.terminal && (
                    <div className="text-xs text-gray-400">
                      Terminal {flight.arrival.terminal}
                    </div>
                  )}
                </div>
              </div>

              {/* Badges and Actions */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {flight.stops === 0 && (
                    <Badge variant="secondary" className="text-green-700 bg-green-50">
                      Direct Flight
                    </Badge>
                  )}
                  {flight.refundable && (
                    <Badge variant="outline" className="text-blue-700 border-blue-200">
                      Refundable
                    </Badge>
                  )}
                  {flight.seatsAvailable && flight.seatsAvailable <= 5 && (
                    <Badge variant="destructive" className="bg-orange-100 text-orange-700">
                      Only {flight.seatsAvailable} left
                    </Badge>
                  )}
                </div>

                <div className="flex gap-2">
                  <Button 
                    onClick={() => onBookFlight?.(flight)}
                    variant="outline"
                    size="sm"
                  >
                    View Details
                  </Button>
                  {cheapestPlatform && (
                    <Button 
                      onClick={() => window.open(cheapestPlatform.url, '_blank')}
                      className="bg-green-600 hover:bg-green-700"
                      size="sm"
                    >
                      Book Lowest Price
                      <ExternalLink className="h-4 w-4 ml-2" />
                    </Button>
                  )}
                </div>
              </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="text-center text-sm text-gray-600 p-4 bg-gray-50 rounded-lg">
        <p>
          Prices are estimates based on recent searches. Final prices may vary at booking.
          <br />
          Select a flight to proceed with booking through our partner platforms.
        </p>
      </div>
    </div>
  );
}