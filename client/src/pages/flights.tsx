import React, { useState, FormEvent, useEffect } from 'react';
import { format } from 'date-fns';
import axios from 'axios';
import { useUserPreferences } from '@/contexts/UserPreferencesContext';
import { useTripDataSync } from '@/hooks/use-trip-data-sync';

// UI Components
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { 
  Card, 
  CardContent, 
  CardDescription, 
  CardHeader, 
  CardTitle 
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { useToast } from "@/hooks/use-toast";

// Icons
import { 
  Plane, 
  Calendar as CalendarIcon, 
  Users, 
  ArrowRightLeft,
  ExternalLink,
  Search,
  Globe,
  Star,
  TrendingUp,
  MapPin,
  Clock,
  DollarSign,
  Filter,
  SortAsc,
  CheckCircle,
  AlertCircle,
  ChevronDown
} from 'lucide-react';

// Import comprehensive airport data
import { airports } from '@/lib/airport-data';

// Import travel agency components
import { AgencyList } from '@/components/travel-agency/agency-list';

// Import flight results component
import { FlightResults, type FlightOption } from '@/components/flights/flight-results';
import AIFlightInsights from '@/components/flights/AIFlightInsights';
import UniversalAIChat from '@/components/ai/UniversalAIChat';

// Import journey storage utilities
import { getFlightSearchData, hasJourneyPlan } from '@/lib/journey-storage';

// Import page navigation
import { PageNavigation } from '@/components/ui/page-navigation';

// Airport data type from imported data
interface Airport {
  code: string;
  name: string;
  city: string;
  country: string;
}

// Flight search result type for redirect
interface FlightRedirect {
  platform: string;
  url: string;
  description: string;
  badge?: string;
  badgeColor?: string;
  pros: string[];
}

export default function FlightsPage() {
  // User preferences - handle potential context issues
  let preferences = {};
  let preferencesLoading = false;
  
  try {
    const userPrefs = useUserPreferences();
    preferences = userPrefs.preferences;
    preferencesLoading = userPrefs.isLoading;
  } catch (error) {
    console.warn('UserPreferencesProvider not available, using default preferences:', error);
    // Use default/empty preferences if context is not available
    preferences = {};
    preferencesLoading = false;
  }

  // Trip data sync for bidirectional data synchronization
  const { 
    data: tripData, 
    isLoading: tripDataLoading, 
    error: tripDataError,
    updatePlanning: updatePlanningData,
    updateBooking: updateBookingData,
    syncFromJourneyPlan
  } = useTripDataSync();
  
  // Search form state
  const [origin, setOrigin] = useState("");
  const [destination, setDestination] = useState("");
  const [departureDate, setDepartureDate] = useState<Date | undefined>(new Date());
  const [returnDate, setReturnDate] = useState<Date | undefined>(undefined);
  const [passengers, setPassengers] = useState("1");
  const [cabinClass, setCabinClass] = useState("economy");
  const [tripType, setTripType] = useState("one-way");
  const [openCalendar, setOpenCalendar] = useState(false);
  const [openReturnCalendar, setOpenReturnCalendar] = useState(false);
  
  // Search results state
  const [hasSearched, setHasSearched] = useState(false);
  const [searchParams, setSearchParams] = useState<any>(null);
  const [flightResults, setFlightResults] = useState<FlightOption[]>([]);
  const [loadingFlights, setLoadingFlights] = useState(false);
  const [cheapestFlightId, setCheapestFlightId] = useState<string | undefined>(undefined);
  const [providerSummary, setProviderSummary] = useState<any>(undefined);
  
  // AI features state
  const [showAIChat, setShowAIChat] = useState(false);
  const [selectedFlightId, setSelectedFlightId] = useState<string | null>(null);

  // Trip.com Style Filter State
  const [sortBy, setSortBy] = useState<'price' | 'duration' | 'departure' | 'arrival'>('price');
  const [priceRange, setPriceRange] = useState<[number, number]>([0, 2000]);
  const [selectedStops, setSelectedStops] = useState<number[]>([]);
  const [selectedAirlines, setSelectedAirlines] = useState<string[]>([]);
  const [timeFilters, setTimeFilters] = useState({
    departureTime: 'any',
    arrivalTime: 'any'
  });
  const [showFilters, setShowFilters] = useState(false);

  const { toast } = useToast();

  // Sync trip data with form state on mount and when trip data changes
  useEffect(() => {
    if (tripData && !tripDataLoading) {
      // Sync planning data to form
      if (tripData?.planningData) {
        if (tripData.planningData.destination && !destination) {
          setDestination(tripData.planningData.destination);
        }
        if (tripData.planningData.dates) {
          if (tripData.planningData.dates.startDate && !departureDate) {
            setDepartureDate(new Date(tripData.planningData.dates.startDate));
          }
          if (tripData.planningData.dates.endDate && !returnDate) {
            setReturnDate(new Date(tripData.planningData.dates.endDate));
          }
        }
        if (tripData.planningData.travelers && !passengers) {
          setPassengers(tripData.planningData.travelers.toString());
        }
      }
      
      // Sync booking data to form (flight-specific)
      if (tripData?.bookingData?.flight) {
        const flightData = tripData.bookingData.flight;
        if (flightData.origin && !origin) {
          setOrigin(flightData.origin);
        }
        if (flightData.destination && !destination) {
          setDestination(flightData.destination);
        }
        if (flightData.departureDate && !departureDate) {
          setDepartureDate(new Date(flightData.departureDate));
        }
        if (flightData.returnDate && !returnDate) {
          setReturnDate(new Date(flightData.returnDate));
        }
        if (flightData.passengers && !passengers) {
          setPassengers(flightData.passengers.toString());
        }
        if (flightData.cabinClass && !cabinClass) {
          setCabinClass(flightData.cabinClass);
        }
        if (flightData.tripType && !tripType) {
          setTripType(flightData.tripType);
        }
      }
    }
  }, [tripData, tripDataLoading]);

  // Trip.com Style Filtering and Sorting Functions
  const filterAndSortFlights = (flights: FlightOption[]) => {
    let filtered = [...flights];

    // Price filter
    filtered = filtered.filter(flight => 
      flight.price.amount >= priceRange[0] && flight.price.amount <= priceRange[1]
    );

    // Stops filter
    if (selectedStops.length > 0) {
      filtered = filtered.filter(flight => selectedStops.includes(flight.stops));
    }

    // Airlines filter
    if (selectedAirlines.length > 0) {
      filtered = filtered.filter(flight => 
        selectedAirlines.includes(flight.airline.name) || 
        selectedAirlines.includes(flight.airline.code)
      );
    }

    // Time filters - Departure
    if (timeFilters.departureTime !== 'any') {
      filtered = filtered.filter(flight => {
        const hour = new Date(flight.departure.time).getHours();
        switch (timeFilters.departureTime) {
          case 'morning': return hour >= 6 && hour < 12;
          case 'afternoon': return hour >= 12 && hour < 18;
          case 'evening': return hour >= 18 && hour < 22;
          case 'night': return hour >= 22 || hour < 6;
          default: return true;
        }
      });
    }

    // Time filters - Arrival
    if (timeFilters.arrivalTime !== 'any') {
      filtered = filtered.filter(flight => {
        const hour = new Date(flight.arrival.time).getHours();
        switch (timeFilters.arrivalTime) {
          case 'morning': return hour >= 6 && hour < 12;
          case 'afternoon': return hour >= 12 && hour < 18;
          case 'evening': return hour >= 18 && hour < 22;
          case 'night': return hour >= 22 || hour < 6;
          default: return true;
        }
      });
    }

    // Sort flights
    filtered.sort((a, b) => {
      switch (sortBy) {
        case 'price':
          return a.price.amount - b.price.amount;
        case 'duration':
          // Convert duration strings like "2h 45m" to total minutes
          const parseDuration = (duration: string): number => {
            const hours = duration.match(/(\d+)h/);
            const minutes = duration.match(/(\d+)m/);
            const hoursNum = hours ? parseInt(hours[1]) : 0;
            const minutesNum = minutes ? parseInt(minutes[1]) : 0;
            return hoursNum * 60 + minutesNum;
          };
          const durationA = parseDuration(a.duration);
          const durationB = parseDuration(b.duration);
          return durationA - durationB;
        case 'departure':
          return new Date(a.departure.time).getTime() - new Date(b.departure.time).getTime();
        case 'arrival':
          return new Date(a.arrival.time).getTime() - new Date(b.arrival.time).getTime();
        default:
          return 0;
      }
    });

    return filtered;
  };

  // Get filtered flights for display
  const filteredFlights = filterAndSortFlights(flightResults);

  // Get unique airlines for filter options
  const availableAirlines = [...new Set(flightResults.map(f => f.airline.name))];
  const availableStops = [...new Set(flightResults.map(f => f.stops))].sort();

  // Update price range when flight results change
  React.useEffect(() => {
    if (flightResults.length > 0) {
      const prices = flightResults.map(f => f.price.amount);
      const minPrice = Math.min(...prices);
      const maxPrice = Math.max(...prices);
      setPriceRange([minPrice, maxPrice]);
    }
  }, [flightResults]);

  // Load journey plan data on component mount
  useEffect(() => {
    if (hasJourneyPlan()) {
      const flightData = getFlightSearchData();
      if (flightData) {
        // Pre-fill form with journey plan data
        if (flightData.destination) setDestination(flightData.destination);
        if (flightData.departureDate) setDepartureDate(flightData.departureDate);
        if (flightData.returnDate) setReturnDate(flightData.returnDate);
        if (flightData.passengers) setPassengers(flightData.passengers);
        if (flightData.cabinClass) setCabinClass(flightData.cabinClass);
        if (flightData.tripType) setTripType(flightData.tripType);
        
        toast({
          title: "Journey Plan Loaded",
          description: "Your travel preferences have been automatically filled in.",
          variant: "default"
        });
      }
    }
  }, [toast]);

  // Auto-populate form with user preferences when they load
  useEffect(() => {
    if (preferences && !hasJourneyPlan()) {
      // Apply user preferences to form fields
      if (preferences.budgetLevel) {
        // Map budget level to cabin class
        const budgetToCabinClass = {
          'budget': 'economy',
          'mid-range': 'economy',
          'luxury': 'business',
          'ultra-luxury': 'first'
        };
        setCabinClass(budgetToCabinClass[preferences.budgetLevel] || 'economy');
      }
      
      if (preferences.travelStyle) {
        // Map travel style to trip type
        const styleToTripType = {
          'adventurous': 'one-way',
          'relaxing': 'round-trip',
          'cultural': 'round-trip',
          'luxury': 'round-trip'
        };
        setTripType(styleToTripType[preferences.travelStyle] || 'round-trip');
      }
      
      if (preferences.groupSize) {
        setPassengers(preferences.groupSize.toString());
      }
      
      // Set destination from preferences if available
      if (preferences.preferredDestinations && preferences.preferredDestinations.length > 0) {
        const firstDestination = preferences.preferredDestinations[0];
        // Try to extract airport code or city name
        const destinationCode = firstDestination.split('(')[1]?.replace(')', '') || firstDestination;
        setDestination(destinationCode);
      }
      
      // Set departure from home location if available
      if (preferences.homeLocation) {
        // Try to extract airport code from home location
        const homeCode = preferences.homeLocation.split('(')[1]?.replace(')', '') || '';
        setOrigin(homeCode);
      }
      
      toast({
        title: "Preferences Applied",
        description: "Your saved preferences have been automatically applied to the search form.",
        variant: "default"
      });
    }
  }, [preferences, toast]);


  // Generate flight booking redirects with proper URL formatting
  const generateFlightRedirects = (): FlightRedirect[] => {
    if (!searchParams) return [];

    // Use proper date formatting (timezone-safe)
    const formatDateForURL = (date: Date) => format(date, 'yyyy-MM-dd');
    const departDate = departureDate ? formatDateForURL(departureDate) : '';
    const retDate = returnDate ? formatDateForURL(returnDate) : '';
    const originCode = origin;
    const destCode = destination;
    const pax = passengers;
    const isRoundTrip = tripType === 'round-trip';

    // Map cabin class for different platforms
    const getCabinClass = (platform: string) => {
      const classMap: { [key: string]: { [key: string]: string } } = {
        skyscanner: { economy: 'economy', premium_economy: 'premiumeconomy', business: 'business', first: 'first' },
        expedia: { economy: 'economy', premium_economy: 'premium', business: 'business', first: 'first' }
      };
      return classMap[platform]?.[cabinClass] || cabinClass;
    };

    return [
      {
        platform: 'Skyscanner',
        url: isRoundTrip 
          ? `https://www.skyscanner.com/transport/flights/${originCode}/${destCode}/${departDate}/${retDate}/?adults=${pax}&children=0&adultsv2=${pax}&childrenv2=&infants=0&cabinclass=${getCabinClass('skyscanner')}&rtn=1&preferdirects=false&outboundaltsenabled=false&inboundaltsenabled=false&ref=home`
          : `https://www.skyscanner.com/transport/flights/${originCode}/${destCode}/${departDate}/?adults=${pax}&children=0&adultsv2=${pax}&childrenv2=&infants=0&cabinclass=${getCabinClass('skyscanner')}&rtn=0&preferdirects=false&outboundaltsenabled=false&inboundaltsenabled=false&ref=home`,
        description: 'Comprehensive search across 1,200+ airlines worldwide - Best overall coverage',
        badge: 'Most Popular',
        badgeColor: 'bg-blue-100 text-blue-800',
        pros: ['Searches 1,200+ airlines', 'Price prediction features', 'Flexible date options', 'Mobile app available']
      },
      {
        platform: 'Google Flights',
        url: isRoundTrip 
          ? `https://www.google.com/travel/flights?hl=en#flt=${originCode}.${destCode}.${departDate}*${destCode}.${originCode}.${retDate};px=${pax};c=USD`
          : `https://www.google.com/travel/flights?hl=en#flt=${originCode}.${destCode}.${departDate};px=${pax};c=USD`,
        description: 'Advanced price tracking and trend analysis with Google\'s powerful search technology',
        badge: 'Price Tracking',
        badgeColor: 'bg-green-100 text-green-800',
        pros: ['Real-time price tracking', 'Price trend analysis', 'Calendar view for best prices', 'Integration with Google services']
      },
      {
        platform: 'Kayak',
        url: isRoundTrip 
          ? `https://www.kayak.com/flights/${originCode}-${destCode}/${departDate}/${retDate}/${pax}adults?sort=bestflight_a`
          : `https://www.kayak.com/flights/${originCode}-${destCode}/${departDate}/${pax}adults?sort=bestflight_a`,
        description: 'Smart search technology with mix-and-match options from different airlines',
        badge: 'Flexible Search',
        badgeColor: 'bg-orange-100 text-orange-800',
        pros: ['Mix-and-match fares', 'Hacker fares', 'Price forecasting', 'Trip planning tools']
      },
      {
        platform: 'Momondo',
        url: isRoundTrip 
          ? `https://www.momondo.com/flight-search/${originCode}-${destCode}/${departDate}/${retDate}/${pax}adults?sort=bestflight_a`
          : `https://www.momondo.com/flight-search/${originCode}-${destCode}/${departDate}/${pax}adults?sort=bestflight_a`,
        description: 'Beautiful interface with visual price insights, especially strong for international routes',
        badge: 'International',
        badgeColor: 'bg-purple-100 text-purple-800',
        pros: ['Visual price comparison', 'International flight focus', 'Trip inspiration', 'Flexible booking options']
      },
      {
        platform: 'Expedia',
        url: isRoundTrip 
          ? `https://www.expedia.com/Flights-Search?trip=roundtrip&leg1=from:${originCode},to:${destCode},departure:${departDate}&leg2=from:${destCode},to:${originCode},departure:${retDate}&passengers=adults:${pax},children:0,seniors:0,infantinlap:Y&options=cabinclass:${getCabinClass('expedia')}`
          : `https://www.expedia.com/Flights-Search?trip=oneway&leg1=from:${originCode},to:${destCode},departure:${departDate}&passengers=adults:${pax},children:0,seniors:0,infantinlap:Y&options=cabinclass:${getCabinClass('expedia')}`,
        description: 'Great for package deals combining flights with hotels and car rentals',
        badge: 'Packages',
        badgeColor: 'bg-teal-100 text-teal-800',
        pros: ['Bundle discounts', 'Loyalty rewards', 'Package deals', '24/7 customer support']
      },
      {
        platform: 'Booking.com',
        url: `https://www.booking.com/flights/search.html?adults=${pax}&cabinClass=${cabinClass}&origin=${originCode}&destination=${destCode}&departureDate=${departDate}${isRoundTrip ? `&returnDate=${retDate}&type=return` : '&type=oneway'}`,
        description: 'Trusted brand with competitive prices and excellent customer service',
        badge: 'Trusted',
        badgeColor: 'bg-indigo-100 text-indigo-800',
        pros: ['Competitive pricing', 'Excellent support', 'Global coverage', 'Easy booking process']
      },
      {
        platform: 'MakeMyTrip',
        url: isRoundTrip 
          ? `https://www.makemytrip.com/flight/search?tripType=R&paxType=A-${pax}_C-0_I-0&intl=false&from=${originCode}&to=${destCode}&departDate=${departDate.replace(/-/g, '')}&returnDate=${retDate?.replace(/-/g, '')}&classOfTravel=${cabinClass}&campaign=Search`
          : `https://www.makemytrip.com/flight/search?tripType=O&paxType=A-${pax}_C-0_I-0&intl=false&from=${originCode}&to=${destCode}&departDate=${departDate.replace(/-/g, '')}&classOfTravel=${cabinClass}&campaign=Search`,
        description: 'Leading Indian travel portal with competitive domestic and international fares',
        badge: 'Best for India',
        badgeColor: 'bg-red-100 text-red-800',
        pros: ['Great for Indian routes', 'Domestic expertise', 'Local payment options', 'EMI facilities']
      },
      {
        platform: 'Cleartrip',
        url: isRoundTrip 
          ? `https://www.cleartrip.com/flights/results?from=${originCode}&to=${destCode}&depart=${departDate}&return=${retDate}&adults=${pax}&children=0&infants=0&class=${cabinClass}&domestic=true`
          : `https://www.cleartrip.com/flights/results?from=${originCode}&to=${destCode}&depart=${departDate}&adults=${pax}&children=0&infants=0&class=${cabinClass}&domestic=true`,
        description: 'Clean interface with transparent pricing and no hidden charges',
        badge: 'Transparent',
        badgeColor: 'bg-yellow-100 text-yellow-800',
        pros: ['No hidden charges', 'Clean interface', 'Quick booking', 'Express checkout']
      }
    ];
  };

  // Switch origin and destination
  const swapOriginDestination = () => {
    const temp = origin;
    setOrigin(destination);
    setDestination(temp);
  };

  // Handle form submission with input validation
  const handleSearch = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    
    // Basic input validation
    if (!origin || !destination) {
      toast({
        title: "Missing information",
        description: "Please select both origin and destination airports",
        variant: "destructive"
      });
      return;
    }

    // Validate distinct airports
    if (origin === destination) {
      toast({
        title: "Invalid selection",
        description: "Origin and destination must be different airports",
        variant: "destructive"
      });
      return;
    }

    // Validate IATA codes (basic check)
    if (origin.length !== 3 || destination.length !== 3) {
      toast({
        title: "Invalid airport code",
        description: "Please select valid airports from the list",
        variant: "destructive"
      });
      return;
    }
    
    if (!departureDate) {
      toast({
        title: "Missing information", 
        description: "Please select a departure date",
        variant: "destructive"
      });
      return;
    }

    // Validate departure date is not in the past (allow same-day bookings)
    const today = new Date();
    today.setHours(0, 0, 0, 0); // Start of today
    const selectedDate = new Date(departureDate);
    selectedDate.setHours(0, 0, 0, 0); // Start of selected date
    
    if (selectedDate < today) {
      toast({
        title: "Invalid date",
        description: "Departure date cannot be in the past",
        variant: "destructive"
      });
      return;
    }
    
    if (tripType === "round-trip" && !returnDate) {
      toast({
        title: "Missing information",
        description: "Please select a return date for round trip",
        variant: "destructive"
      });
      return;
    }

    // Validate return date is after departure date
    if (tripType === "round-trip" && returnDate && returnDate <= departureDate) {
      toast({
        title: "Invalid return date",
        description: "Return date must be after departure date",
        variant: "destructive"
      });
      return;
    }

    const searchData = {
      from: origin,
      to: destination,
      date: format(departureDate, 'yyyy-MM-dd'),
      return_date: returnDate ? format(returnDate, 'yyyy-MM-dd') : undefined,
      passengers: parseInt(passengers),
      cabin_class: cabinClass,
      trip_type: tripType
    };
    
    // Sync search data to trip planning system
    updatePlanningData({
      destination: destination,
      dates: {
        startDate: departureDate.toISOString(),
        endDate: returnDate ? returnDate.toISOString() : departureDate.toISOString()
      },
      travelers: parseInt(passengers)
    });
    
    // Sync search data to flight booking system
    updateBookingData({
      flight: {
        origin: origin,
        destination: destination,
        departureDate: departureDate.toISOString(),
        returnDate: returnDate ? returnDate.toISOString() : undefined,
        passengers: parseInt(passengers),
        cabinClass: cabinClass,
        tripType: tripType
      }
    });
    
    setHasSearched(true);
    setSearchParams(searchData);
    setLoadingFlights(true);

    // Show searching toast
    toast({
      title: "Searching Flights",
      description: `Searching available flights from ${getOriginName()} to ${getDestinationName()}`,
      duration: 3000
    });

    try {
      // Fetch flight results from API
      const response = await axios.post('/api/flights/search', searchData);
      
      if (response.data && response.data.flights) {
        setFlightResults(response.data.flights);
        setCheapestFlightId(response.data.cheapestFlightId);
        setProviderSummary(response.data.providerSummary);
        
        // Show success toast with cheapest provider info
        const cheapestInfo = response.data.providerSummary?.cheapestProvider 
          ? ` Cheapest option found via ${response.data.providerSummary.cheapestProvider}.`
          : '';
        
        toast({
          title: "Flights Found",
          description: `Found ${response.data.flights.length} available flights. Compare prices below.${cheapestInfo}`,
          duration: 5000
        });
      } else {
        setFlightResults([]);
        setCheapestFlightId(undefined);
        setProviderSummary(undefined);
        toast({
          title: "No Flights Found", 
          description: "No flights available for your search criteria. Try different dates or destinations.",
          variant: "destructive"
        });
      }
    } catch (error) {
      console.error('Flight search error:', error);
      setFlightResults([]);
      setCheapestFlightId(undefined);
      setProviderSummary(undefined);
      toast({
        title: "Search Failed",
        description: "Unable to search flights at the moment. Please try again later.",
        variant: "destructive"
      });
    } finally {
      setLoadingFlights(false);
    }
  };

  // Handle redirect to booking platform
  const handleRedirect = (platform: string, url: string) => {
    // Track click analytics
    console.log(`User clicked: ${platform} for ${origin} to ${destination}`);
    
    // Open in new tab
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  // Handle flight selection
  const handleFlightSelection = (flight: FlightOption) => {
    // Show booking options for the selected flight
    toast({
      title: "Flight Selected",
      description: `${flight.airline.name} flight selected. Choose a booking platform below.`,
      duration: 5000
    });
    
    // Sync selected flight data to booking system
    updateBookingData({
      flight: {
        ...tripData?.bookingData?.flight,
        selectedFlight: {
          airline: flight.airline.name,
          flightNumber: flight.flightNumber,
          price: flight.price,
          departure: flight.departure,
          arrival: flight.arrival,
          duration: flight.duration,
          stops: flight.stops
        }
      }
    });
    
    // Scroll to booking options
    const bookingSection = document.getElementById('booking-platforms');
    if (bookingSection) {
      bookingSection.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const getOriginName = () => {
    const airport = airports.find(a => a.code === origin);
    return airport ? `${airport.city} (${airport.code})` : origin;
  };

  const getDestinationName = () => {
    const airport = airports.find(a => a.code === destination);
    return airport ? `${airport.city} (${airport.code})` : destination;
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Page Navigation */}
      <div className="container mx-auto px-4 pt-4">
        <PageNavigation className="mb-4" />
      </div>
      
      {/* Trip.com Style Header */}
      <div className="bg-gradient-to-r from-[#003580] to-[#0048ab] text-white shadow-xl">
        <div className="container mx-auto py-12 px-4">
          <div className="text-center">
            <div className="flex items-center justify-center gap-3 mb-4">
              <div className="bg-white/15 p-3 rounded-xl">
                <Plane className="h-10 w-10" />
              </div>
              <h1 className="text-4xl font-bold">Flight Search</h1>
            </div>
            <p className="text-blue-100 text-xl mb-2">Compare and book flights</p>
            <p className="text-blue-200 text-lg">Save money by booking with the app • 24/7 Customer Support • Price Transparency</p>
            <div className="flex items-center justify-center gap-6 mt-6 text-sm">
              <div className="flex items-center gap-2">
                <Star className="h-4 w-4 text-yellow-400" />
                <span>300 million travelers trust us</span>
              </div>
              <div className="flex items-center gap-2">
                <Globe className="h-4 w-4" />
                <span>640+ airlines worldwide</span>
              </div>
              <div className="flex items-center gap-2">
                <DollarSign className="h-4 w-4" />
                <span>Best price guarantee</span>
              </div>
            </div>
          </div>
        </div>
      </div>
      
      {/* Trip.com Style Search Form */}
      <div className="container mx-auto -mt-8 px-4 relative z-10">
        <Card className="mb-8 shadow-2xl border-0 rounded-2xl overflow-hidden">
          <CardHeader className="bg-white pb-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="bg-[#003580]/10 p-2 rounded-lg">
                  <Search className="h-5 w-5 text-[#003580]" />
                </div>
                <div>
                  <CardTitle className="text-2xl text-gray-800">Search Flights</CardTitle>
                  <CardDescription className="text-gray-600">Search and compare flights</CardDescription>
                </div>
              </div>
              <div className="flex items-center gap-2 text-sm text-gray-500">
                <TrendingUp className="h-4 w-4" />
                <span>Live prices • Instant booking</span>
              </div>
            </div>
          </CardHeader>
          
          <CardContent className="p-8 bg-white">
            <form onSubmit={handleSearch} className="space-y-8">
              {/* Trip.com Style Trip Type Selector */}
              <div className="flex items-center gap-8 pb-6 border-b border-gray-100">
                <div className="flex items-center gap-6">
                  <div className="flex items-center space-x-3">
                    <input 
                      type="radio" 
                      id="oneWay" 
                      name="tripType" 
                      value="one-way" 
                      checked={tripType === "one-way"}
                      onChange={() => {
                        setTripType("one-way");
                        // Sync trip type to trip data
                        updateBookingData({
                          flight: {
                            ...tripData?.bookingData?.flight,
                            tripType: "one-way"
                          }
                        });
                      }}
                      className="h-5 w-5 text-[#003580] border-2 border-gray-300 focus:ring-[#003580]"
                    />
                    <Label htmlFor="oneWay" className="cursor-pointer font-semibold text-gray-700 text-lg">One-way</Label>
                  </div>
                  
                  <div className="flex items-center space-x-3">
                    <input 
                      type="radio" 
                      id="roundTrip" 
                      name="tripType" 
                      value="round-trip" 
                      checked={tripType === "round-trip"}
                      onChange={() => {
                        setTripType("round-trip");
                        // Sync trip type to trip data
                        updateBookingData({
                          flight: {
                            ...tripData?.bookingData?.flight,
                            tripType: "round-trip"
                          }
                        });
                      }}
                      className="h-5 w-5 text-[#003580] border-2 border-gray-300 focus:ring-[#003580]"
                    />
                    <Label htmlFor="roundTrip" className="cursor-pointer font-semibold text-gray-700 text-lg">Round-trip</Label>
                  </div>
                  
                  <div className="flex items-center space-x-3 opacity-50">
                    <input 
                      type="radio" 
                      id="multiCity" 
                      name="tripType" 
                      value="multi-city" 
                      disabled
                      className="h-5 w-5 text-[#003580] border-2 border-gray-300"
                    />
                    <Label htmlFor="multiCity" className="cursor-not-allowed font-semibold text-gray-400 text-lg">Multi-city</Label>
                  </div>
                </div>
                
                <div className="ml-auto flex items-center gap-2 text-sm text-gray-500">
                  <Clock className="h-4 w-4" />
                  <span>Search takes ~30 seconds</span>
                </div>
              </div>
              
              {/* Trip.com Style Search Fields */}
              <div className="bg-gray-50 p-6 rounded-xl border border-gray-200">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
                  {/* From Field */}
                  <div className="lg:col-span-4 space-y-2">
                    <Label htmlFor="origin" className="text-sm font-semibold text-gray-700 uppercase tracking-wide">Leaving from</Label>
                    <div className="relative">
                      <Select value={origin} onValueChange={(value) => {
                        setOrigin(value);
                        // Sync origin change to trip data
                        updateBookingData({
                          flight: {
                            ...tripData?.bookingData?.flight,
                            origin: value
                          }
                        });
                      }}>
                        <SelectTrigger className="h-14 border-2 border-gray-200 hover:border-[#003580] focus:border-[#003580] bg-white pl-12 text-lg">
                          <SelectValue placeholder="Origin city or airport" />
                        </SelectTrigger>
                        <SelectContent className="max-h-80">
                          {airports.map(airport => (
                            <SelectItem key={airport.code} value={airport.code}>
                              <div className="flex flex-col py-1">
                                <span className="font-semibold text-gray-800">{airport.city} ({airport.code})</span>
                                <span className="text-sm text-gray-600">{airport.name}</span>
                                <span className="text-xs text-gray-500">{airport.country}</span>
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Plane className="absolute left-4 top-1/2 transform -translate-y-1/2 h-5 w-5 text-[#003580]" />
                    </div>
                  </div>
                  
                  {/* Swap button */}
                  <div className="lg:col-span-1 flex items-center justify-center">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-12 w-12 rounded-full border-2 border-[#003580] hover:bg-[#003580] hover:text-white transition-all duration-200"
                      onClick={swapOriginDestination}
                    >
                      <ArrowRightLeft className="h-5 w-5" />
                    </Button>
                  </div>
                  
                  {/* To Field */}
                  <div className="lg:col-span-4 space-y-2">
                    <Label htmlFor="destination" className="text-sm font-semibold text-gray-700 uppercase tracking-wide">Going to</Label>
                    <div className="relative">
                      <Select value={destination} onValueChange={(value) => {
                        setDestination(value);
                        // Sync destination change to trip data
                        updatePlanningData({
                          destination: value
                        });
                        updateBookingData({
                          flight: {
                            ...tripData?.bookingData?.flight,
                            destination: value
                          }
                        });
                      }}>
                        <SelectTrigger className="h-14 border-2 border-gray-200 hover:border-[#003580] focus:border-[#003580] bg-white pl-12 text-lg">
                          <SelectValue placeholder="Destination city or airport" />
                        </SelectTrigger>
                        <SelectContent className="max-h-80">
                          {airports.map(airport => (
                            <SelectItem key={airport.code} value={airport.code}>
                              <div className="flex flex-col py-1">
                                <span className="font-semibold text-gray-800">{airport.city} ({airport.code})</span>
                                <span className="text-sm text-gray-600">{airport.name}</span>
                                <span className="text-xs text-gray-500">{airport.country}</span>
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <MapPin className="absolute left-4 top-1/2 transform -translate-y-1/2 h-5 w-5 text-[#003580]" />
                    </div>
                  </div>
                  
                  {/* Search Button */}
                  <div className="lg:col-span-3 flex items-end">
                    <Button
                      type="submit"
                      className="w-full h-14 bg-[#ff6900] hover:bg-[#e55a00] text-white font-bold text-lg rounded-lg transition-all duration-200 shadow-lg hover:shadow-xl"
                      disabled={loadingFlights}
                    >
                      {loadingFlights ? (
                        <>
                          <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                          Searching...
                        </>
                      ) : (
                        <>
                          <Search className="h-5 w-5 mr-2" />
                          Search Flights
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              </div>
              
              {/* Trip.com Style Date and Passenger Selection */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                {/* Departure Date */}
                <div className="space-y-3">
                  <Label className="text-sm font-semibold text-gray-700 uppercase tracking-wide">Departure</Label>
                  <Popover open={openCalendar} onOpenChange={setOpenCalendar}>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className={`w-full h-14 justify-start text-left font-medium border-2 border-gray-200 hover:border-[#003580] focus:border-[#003580] ${!departureDate && "text-muted-foreground"}`}
                      >
                        <CalendarIcon className="mr-3 h-5 w-5 text-[#003580]" />
                        <div className="flex flex-col">
                          {departureDate ? (
                            <>
                              <span className="text-lg font-semibold">{format(departureDate, "MMM dd")}</span>
                              <span className="text-sm text-gray-500">{format(departureDate, "EEEE")}</span>
                            </>
                          ) : (
                            <span className="text-lg">Pick a date</span>
                          )}
                        </div>
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={departureDate}
                        onSelect={(date) => {
                          setDepartureDate(date);
                          if (date) {
                            // Sync departure date to trip data
                            updatePlanningData({
                              dates: {
                                ...tripData?.planningData?.dates,
                                startDate: date.toISOString()
                              }
                            });
                            updateBookingData({
                              flight: {
                                ...tripData?.bookingData?.flight,
                                departureDate: date.toISOString()
                              }
                            });
                          }
                        }}
                        disabled={(date) =>
                          date < new Date() || date < new Date("1900-01-01")
                        }
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>
                
                {/* Return Date (conditional) */}
                {tripType === "round-trip" && (
                  <div className="space-y-3">
                    <Label className="text-sm font-semibold text-gray-700 uppercase tracking-wide">Return</Label>
                    <Popover open={openReturnCalendar} onOpenChange={setOpenReturnCalendar}>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          className={`w-full h-14 justify-start text-left font-medium border-2 border-gray-200 hover:border-[#003580] focus:border-[#003580] ${!returnDate && "text-muted-foreground"}`}
                        >
                          <CalendarIcon className="mr-3 h-5 w-5 text-[#003580]" />
                          <div className="flex flex-col">
                            {returnDate ? (
                              <>
                                <span className="text-lg font-semibold">{format(returnDate, "MMM dd")}</span>
                                <span className="text-sm text-gray-500">{format(returnDate, "EEEE")}</span>
                              </>
                            ) : (
                              <span className="text-lg">Pick a date</span>
                            )}
                          </div>
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar
                          mode="single"
                          selected={returnDate}
                          onSelect={(date) => {
                            setReturnDate(date);
                            if (date) {
                              // Sync return date to trip data
                              updatePlanningData({
                                dates: {
                                  ...tripData?.planningData?.dates,
                                  endDate: date.toISOString()
                                }
                              });
                              updateBookingData({
                                flight: {
                                  ...tripData?.bookingData?.flight,
                                  returnDate: date.toISOString()
                                }
                              });
                            }
                          }}
                          disabled={(date) =>
                            date < new Date() || date < new Date("1900-01-01") || 
                            (departureDate && date <= departureDate)
                          }
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                  </div>
                )}
                
                {/* Passengers */}
                <div className="space-y-3">
                  <Label htmlFor="passengers" className="text-sm font-semibold text-gray-700 uppercase tracking-wide">Travelers</Label>
                  <Select value={passengers} onValueChange={(value) => {
                    setPassengers(value);
                    const numPassengers = parseInt(value);
                    // Sync passengers change to trip data
                    updatePlanningData({
                      travelers: numPassengers
                    });
                    updateBookingData({
                      flight: {
                        ...tripData?.bookingData?.flight,
                        passengers: numPassengers
                      }
                    });
                  }}>
                    <SelectTrigger className="h-14 border-2 border-gray-200 hover:border-[#003580] focus:border-[#003580]">
                      <div className="flex items-center">
                        <Users className="h-5 w-5 text-[#003580] mr-3" />
                        <div className="flex flex-col items-start">
                          <span className="text-lg font-semibold">{passengers} {passengers === "1" ? 'Adult' : 'Adults'}</span>
                          <span className="text-sm text-gray-500">Economy</span>
                        </div>
                      </div>
                    </SelectTrigger>
                    <SelectContent>
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(num => (
                        <SelectItem key={num} value={num.toString()}>
                          <div className="flex items-center gap-3 py-1">
                            <Users className="h-4 w-4 text-[#003580]" />
                            <span className="font-medium">{num} {num === 1 ? 'Adult' : 'Adults'}</span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                
                {/* Cabin Class */}
                <div className="space-y-3">
                  <Label htmlFor="cabinClass" className="text-sm font-semibold text-gray-700 uppercase tracking-wide">Class</Label>
                  <Select value={cabinClass} onValueChange={(value) => {
                    setCabinClass(value);
                    // Sync cabin class with trip data
                    updateBookingData({
                      flight: {
                        ...tripData?.bookingData?.flight,
                        cabinClass: value
                      }
                    });
                  }}>
                    <SelectTrigger className="h-14 border-2 border-gray-200 hover:border-[#003580] focus:border-[#003580]">
                      <div className="flex flex-col items-start">
                        <span className="text-lg font-semibold capitalize">{cabinClass.replace('_', ' ')}</span>
                        <span className="text-sm text-gray-500">Class</span>
                      </div>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="economy">
                        <div className="flex flex-col py-1">
                          <span className="font-semibold">Economy</span>
                          <span className="text-sm text-gray-500">Standard comfort</span>
                        </div>
                      </SelectItem>
                      <SelectItem value="premium_economy">
                        <div className="flex flex-col py-1">
                          <span className="font-semibold">Premium Economy</span>
                          <span className="text-sm text-gray-500">Extra legroom</span>
                        </div>
                      </SelectItem>
                      <SelectItem value="business">
                        <div className="flex flex-col py-1">
                          <span className="font-semibold">Business</span>
                          <span className="text-sm text-gray-500">Premium service</span>
                        </div>
                      </SelectItem>
                      <SelectItem value="first">
                        <div className="flex flex-col py-1">
                          <span className="font-semibold">First Class</span>
                          <span className="text-sm text-gray-500">Luxury experience</span>
                        </div>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Trip.com Style Search Results */}
        {hasSearched && searchParams && (
          <div className="space-y-6">
            {/* Trip.com Style Search Summary and Filters */}
            <Card className="border-0 shadow-lg rounded-xl">
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2">
                      <Plane className="h-5 w-5 text-[#003580]" />
                      <h3 className="text-xl font-bold text-gray-800">
                        {getOriginName()} → {getDestinationName()}
                      </h3>
                    </div>
                    {departureDate && (
                      <Badge variant="outline" className="text-sm">
                        {format(departureDate, "MMM dd, yyyy")}
                      </Badge>
                    )}
                    <Badge variant="outline" className="text-sm">
                      {passengers} {passengers === "1" ? "Traveler" : "Travelers"}
                    </Badge>
                    <Badge variant="outline" className="text-sm capitalize">
                      {cabinClass.replace('_', ' ')}
                    </Badge>
                  </div>
                  
                  {/* Trip.com Style Filter and Sort Controls */}
                  <div className="flex items-center gap-3">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setShowFilters(!showFilters)}
                      className={`gap-2 border-[#003580] text-[#003580] hover:bg-[#003580] hover:text-white ${showFilters ? 'bg-[#003580] text-white' : ''}`}
                    >
                      <Filter className="h-4 w-4" />
                      Filter {showFilters ? '(Active)' : ''}
                    </Button>
                    <select 
                      value={sortBy} 
                      onChange={(e) => setSortBy(e.target.value as any)}
                      className="px-3 py-1 border border-[#003580] text-[#003580] rounded text-sm hover:bg-[#003580] hover:text-white focus:bg-[#003580] focus:text-white"
                    >
                      <option value="price">Sort by Price</option>
                      <option value="duration">Sort by Duration</option>
                      <option value="departure">Sort by Departure</option>
                      <option value="arrival">Sort by Arrival</option>
                    </select>
                  </div>
                </div>
                
                {/* Trip.com Style Quick Filters */}
                <div className="flex items-center gap-4 pb-4 border-b border-gray-100">
                  <span className="text-sm font-semibold text-gray-600">Quick filters:</span>
                  <div className="flex items-center gap-2">
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      onClick={() => setSortBy('price')}
                      className={`h-8 px-3 text-sm ${sortBy === 'price' ? 'bg-blue-50 text-[#003580]' : 'hover:bg-gray-100'}`}
                    >
                      Best deals
                    </Button>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      onClick={() => setSelectedStops([0])}
                      className={`h-8 px-3 text-sm ${selectedStops.includes(0) ? 'bg-blue-50 text-[#003580]' : 'hover:bg-gray-100'}`}
                    >
                      Nonstop only
                    </Button>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      onClick={() => setTimeFilters({...timeFilters, departureTime: 'morning'})}
                      className={`h-8 px-3 text-sm ${timeFilters.departureTime === 'morning' ? 'bg-blue-50 text-[#003580]' : 'hover:bg-gray-100'}`}
                    >
                      Morning departure
                    </Button>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      onClick={() => setTimeFilters({...timeFilters, arrivalTime: 'evening'})}
                      className={`h-8 px-3 text-sm ${timeFilters.arrivalTime === 'evening' ? 'bg-blue-50 text-[#003580]' : 'hover:bg-gray-100'}`}
                    >
                      Evening return
                    </Button>
                  </div>
                </div>
                
                {/* Results count and loading indicator */}
                <div className="flex items-center justify-between pt-4">
                  <div className="flex items-center gap-2">
                    {loadingFlights ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-2 border-[#003580] border-t-transparent"></div>
                        <span className="text-sm text-gray-600">Searching flights...</span>
                      </>
                    ) : (
                      <>
                        <span className="text-sm font-semibold text-gray-800">
                          {filteredFlights.length} flights found {filteredFlights.length !== flightResults.length && `(${flightResults.length} total)`}
                        </span>
                        {filteredFlights.length > 0 && (
                          <span className="text-sm text-gray-500">
                            • From ${Math.min(...filteredFlights.map(f => f.price?.amount || 0))} per person
                          </span>
                        )}
                      </>
                    )}
                  </div>
                  
                  {/* Trip.com Style Price Guarantee Badge */}
                  <div className="flex items-center gap-2 text-sm text-green-600">
                    <CheckCircle className="h-4 w-4" />
                    <span className="font-medium">Best price guarantee</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Search Summary */}
            <Card className="bg-gradient-to-r from-green-50 to-blue-50 border-green-200">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-green-800">
                  <Globe className="h-5 w-5" />
                  Flight Search Results Ready
                </CardTitle>
                <CardDescription className="text-green-700">
                  <strong>{getOriginName()}</strong> → <strong>{getDestinationName()}</strong>
                  {' • '}
                  <strong>{format(departureDate!, "MMM dd, yyyy")}</strong>
                  {returnDate && (
                    <>
                      {' • Return: '}
                      <strong>{format(returnDate, "MMM dd, yyyy")}</strong>
                    </>
                  )}
                  {' • '}
                  <strong>{passengers} {parseInt(passengers) === 1 ? 'Passenger' : 'Passengers'}</strong>
                  {' • '}
                  <strong className="capitalize">{cabinClass.replace('_', ' ')}</strong>
                </CardDescription>
              </CardHeader>
            </Card>

            {/* Flight Results */}
            <FlightResults 
              flights={filteredFlights}
              loading={loadingFlights}
              onBookFlight={handleFlightSelection}
              cheapestFlightId={cheapestFlightId}
              providerSummary={providerSummary}
              searchParams={searchParams ? {
                from: searchParams.from,
                to: searchParams.to,
                date: new Date(searchParams.date),
                returnDate: searchParams.return_date ? new Date(searchParams.return_date) : undefined,
                passengers: parseInt(searchParams.passengers) || 1,
                cabinClass: searchParams.cabin_class || 'economy',
                tripType: searchParams.trip_type === 'round-trip' ? 'round-trip' : 'one-way'
              } : undefined}
            />

            {/* AI Flight Insights */}
            {flightResults.length > 0 && (
              <div className="mt-6">
                <AIFlightInsights
                  flights={flightResults}
                  userPreferences={searchParams}
                  onRecommendationSelect={(flightId) => {
                    setSelectedFlightId(flightId);
                    setShowAIChat(true);
                    toast({
                      title: "AI Recommendation Selected",
                      description: "Flight highlighted based on AI analysis",
                    });
                  }}
                />
              </div>
            )}

            {/* Booking Platforms */}
            <div id="booking-platforms">
              <h2 className="text-2xl font-bold mb-4 flex items-center gap-2">
                <TrendingUp className="h-6 w-6 text-blue-600" />
                Choose Your Preferred Booking Platform
              </h2>
              <p className="text-gray-600 mb-6">
                Each platform has unique advantages. Click to search and compare prices on your preferred site.
              </p>
              
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {generateFlightRedirects().map((redirect, index) => (
                  <Card 
                    key={index} 
                    className="hover:shadow-xl transition-all duration-300 cursor-pointer group border-2 hover:border-blue-300"
                    onClick={() => handleRedirect(redirect.platform, redirect.url)}
                  >
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-lg group-hover:text-blue-600 transition-colors">
                          {redirect.platform}
                        </CardTitle>
                        {redirect.badge && (
                          <Badge className={`${redirect.badgeColor} font-medium`}>
                            {redirect.badge}
                          </Badge>
                        )}
                      </div>
                      <CardDescription className="text-sm leading-relaxed">
                        {redirect.description}
                      </CardDescription>
                    </CardHeader>
                    
                    <CardContent className="space-y-4">
                      {/* Pros */}
                      <div>
                        <h4 className="font-medium text-sm text-gray-700 mb-2">Key Features:</h4>
                        <ul className="space-y-1">
                          {redirect.pros.slice(0, 3).map((pro, proIndex) => (
                            <li key={proIndex} className="text-xs text-gray-600 flex items-center gap-2">
                              <Star className="h-3 w-3 text-yellow-500 fill-current" />
                              {pro}
                            </li>
                          ))}
                        </ul>
                      </div>
                      
                      {/* Action Button */}
                      <Button 
                        className="w-full group-hover:bg-blue-600 transition-colors"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRedirect(redirect.platform, redirect.url);
                        }}
                      >
                        <ExternalLink className="mr-2 h-4 w-4" />
                        Search on {redirect.platform}
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>

            {/* Local Travel Agencies */}
            <div className="space-y-4">
              <h2 className="text-2xl font-bold flex items-center gap-2">
                <Users className="h-6 w-6 text-blue-600" />
                Need Personal Assistance?
              </h2>
              <p className="text-gray-600">
                Get expert help from local travel agents who can handle complex bookings, group travel, visa requirements, and provide 24/7 support.
              </p>
              <AgencyList searchParams={searchParams} type="flight" />
            </div>

            {/* Pro Tips */}
            <Card className="bg-gradient-to-r from-amber-50 to-orange-50 border-amber-200">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-amber-800">
                  <DollarSign className="h-5 w-5" />
                  Pro Tips for Finding the Best Deals
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                  <div className="space-y-2">
                    <h4 className="font-semibold text-amber-700">Search Strategy:</h4>
                    <ul className="space-y-1 text-amber-600">
                      <li>• Try multiple platforms - prices can vary significantly</li>
                      <li>• Use flexible dates when possible for better deals</li>
                      <li>• Clear cookies between searches to avoid price tracking</li>
                    </ul>
                  </div>
                  <div className="space-y-2">
                    <h4 className="font-semibold text-amber-700">Booking Timing:</h4>
                    <ul className="space-y-1 text-amber-600">
                      <li>• Book domestic flights 1-3 months in advance</li>
                      <li>• Book international flights 2-8 months ahead</li>
                      <li>• Tuesday and Wednesday often have lower prices</li>
                    </ul>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Universal AI Chat Interface */}
        {showAIChat && (
          <div className="fixed bottom-4 right-4 z-50">
            <UniversalAIChat
              context="flights"
              onActionClick={(action) => {
                if (action.type === 'view_flights') {
                  // Scroll to flight results
                  document.getElementById('flight-results')?.scrollIntoView({ behavior: 'smooth' });
                } else if (action.type === 'refine_search') {
                  toast({
                    title: "Search Refinement",
                    description: "AI can help refine your search criteria",
                  });
                }
              }}
              onToggleMinimized={() => setShowAIChat(false)}
            />
          </div>
        )}

        {/* Floating AI Chat Trigger */}
        {!showAIChat && hasSearched && (
          <div className="fixed bottom-4 right-4 z-40">
            <UniversalAIChat
              context="flights"
              minimized={true}
              onToggleMinimized={() => setShowAIChat(true)}
            />
          </div>
        )}
      </div>
    </div>
  );
}