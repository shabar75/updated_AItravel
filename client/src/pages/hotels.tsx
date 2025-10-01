import { useState, FormEvent, useEffect } from 'react';
import { format } from 'date-fns';
import { useUserPreferences } from '@/contexts/UserPreferencesContext';
import { useTripDataSync } from '@/hooks/use-trip-data-sync';

// UI Components
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardHeader, CardContent, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";

// Icons
import {
  Search,
  MapPin,
  Calendar as CalendarIcon,
  Users,
  Bed,
  ExternalLink,
  ArrowLeftRight,
  Clock,
  DollarSign,
  Star,
  Crosshair
} from 'lucide-react';

// Location Services
import { useUserLocation } from '@/services/locationService';

// Hotel redirect utilities
import { generateHotelRedirects, validateHotelSearch, HotelRedirect, HotelSearchParams } from '@/lib/hotel-redirects';

// Import journey storage utilities
import { getHotelSearchData, hasJourneyPlan } from '@/lib/journey-storage';

// Import travel agency components
import { AgencyList } from '@/components/travel-agency/agency-list';

// Import page navigation
import { PageNavigation } from '@/components/ui/page-navigation';

export default function Hotels() {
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

  // Initialize trip data synchronization
  const { 
    data: tripData, 
    isLoading, 
    error, 
    updatePlanning: updatePlanningData, 
    updateBooking: updateBookingData, 
    syncFromJourneyPlan 
  } = useTripDataSync();
  
  // Form state
  const [location, setLocation] = useState('');
  const [checkInDate, setCheckInDate] = useState<Date>();
  const [checkOutDate, setCheckOutDate] = useState<Date>();
  const [rooms, setRooms] = useState('1');
  const [adults, setAdults] = useState('2');
  const [children, setChildren] = useState('0');
  const [stars, setStars] = useState<string>('');
  
  // UI state
  const [openCheckInCalendar, setOpenCheckInCalendar] = useState(false);
  const [openCheckOutCalendar, setOpenCheckOutCalendar] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchParams, setSearchParams] = useState<HotelSearchParams | null>(null);

  // Location detection
  const { location: userCoords, locationName, error: locationError, isLoading: isDetectingLocation, detectLocation } = useUserLocation();
  const { toast } = useToast();

  // Handle location detection
  const handleDetectLocation = async () => {
    try {
      await detectLocation();
      if (locationName) {
        setLocation(locationName);
        toast({
          title: "Location detected!",
          description: `Found your location: ${locationName}`
        });
      }
    } catch (err) {
      toast({
        title: "Location detection failed",
        description: locationError || "Could not detect your location. Please enter it manually.",
        variant: "destructive"
      });
    }
  };

  // Auto-populate location when detected
  useEffect(() => {
    if (locationName && !location) {
      setLocation(locationName);
    }
  }, [locationName, location]);

  // Synchronize trip data with form state
  useEffect(() => {
    if (tripData && !isLoading) {
      // Sync planning data (destination, dates)
      if (tripData?.planningData?.destination && !location) {
        setLocation(tripData.planningData.destination);
      }
      
      if (tripData?.planningData?.dates?.startDate && !checkInDate) {
        const startDate = new Date(tripData.planningData.dates.startDate);
        if (!isNaN(startDate.getTime())) {
          setCheckInDate(startDate);
        }
      }
      
      if (tripData?.planningData?.dates?.endDate && !checkOutDate) {
        const endDate = new Date(tripData.planningData.dates.endDate);
        if (!isNaN(endDate.getTime())) {
          setCheckOutDate(endDate);
        }
      }
      
      if (tripData?.planningData?.travelers && !adults) {
        setAdults(tripData.planningData.travelers.toString());
        // Set rooms based on travelers (1 room per 2 people)
        const roomsCount = Math.ceil(tripData.planningData.travelers / 2);
        setRooms(roomsCount.toString());
      }
      
      // Sync booking data (hotel-specific)
      if (tripData?.bookingData?.hotel?.location && !location) {
        setLocation(tripData.bookingData.hotel.location);
      }
      
      if (tripData?.bookingData?.hotel?.checkInDate && !checkInDate) {
        const checkIn = new Date(tripData.bookingData.hotel.checkInDate);
        if (!isNaN(checkIn.getTime())) {
          setCheckInDate(checkIn);
        }
      }
      
      if (tripData?.bookingData?.hotel?.checkOutDate && !checkOutDate) {
        const checkOut = new Date(tripData.bookingData.hotel.checkOutDate);
        if (!isNaN(checkOut.getTime())) {
          setCheckOutDate(checkOut);
        }
      }
      
      if (tripData?.bookingData?.hotel?.rooms) {
        setRooms(tripData.bookingData.hotel.rooms.toString());
      }
      
      if (tripData?.bookingData?.hotel?.adults) {
        setAdults(tripData.bookingData.hotel.adults.toString());
      }
      
      if (tripData?.bookingData?.hotel?.children) {
        setChildren(tripData.bookingData.hotel.children.toString());
      }
      
      if (tripData?.bookingData?.hotel?.stars) {
        setStars(tripData.bookingData.hotel.stars.toString());
      }
    }
  }, [tripData, isLoading]);

  // Load journey plan data on component mount
  useEffect(() => {
    if (hasJourneyPlan()) {
      const hotelData = getHotelSearchData();
      if (hotelData) {
        // Pre-fill form with journey plan data
        if (hotelData.location) setLocation(hotelData.location);
        if (hotelData.checkInDate) setCheckInDate(hotelData.checkInDate);
        if (hotelData.checkOutDate) setCheckOutDate(hotelData.checkOutDate);
        if (hotelData.rooms) setRooms(hotelData.rooms);
        if (hotelData.adults) setAdults(hotelData.adults);
        if (hotelData.children) setChildren(hotelData.children);
        if (hotelData.stars) setStars(hotelData.stars);
        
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
    if (preferences && !preferencesLoading && !hasJourneyPlan()) {
      // Apply user preferences to form fields
      if (preferences.budgetLevel) {
        // Map budget level to hotel stars
        const budgetToStars = {
          'budget': '2',
          'mid-range': '3',
          'luxury': '4',
          'ultra-luxury': '5'
        };
        setStars(budgetToStars[preferences.budgetLevel] || '');
      }
      
      if (preferences.groupSize) {
        // Set adults based on group size
        const adultsCount = Math.max(1, preferences.groupSize);
        setAdults(adultsCount.toString());
        
        // Set rooms based on group size (1 room per 2 people)
        const roomsCount = Math.ceil(preferences.groupSize / 2);
        setRooms(roomsCount.toString());
      }
      
      // Set location from preferences if available
      if (preferences.preferredDestinations && preferences.preferredDestinations.length > 0) {
        const firstDestination = preferences.preferredDestinations[0];
        // Clean up destination name (remove airport codes if present)
        const cleanDestination = firstDestination.split('(')[0].trim();
        setLocation(cleanDestination);
      }
      
      // Set check-in/out dates based on travel preferences
      if (preferences.tripDuration) {
        const today = new Date();
        const checkOut = new Date(today);
        checkOut.setDate(today.getDate() + preferences.tripDuration);
        setCheckInDate(today);
        setCheckOutDate(checkOut);
      }
      
      toast({
        title: "Preferences Applied",
        description: "Your saved preferences have been automatically applied to the hotel search form.",
        variant: "default"
      });
    }
  }, [preferences, toast]);

  // Handle form submission with input validation
  const handleSearch = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    
    const searchData: Partial<HotelSearchParams> = {
      location: location.trim(),
      checkIn: checkInDate,
      checkOut: checkOutDate,
      rooms: parseInt(rooms),
      adults: parseInt(adults),
      children: parseInt(children),
      stars: stars ? parseInt(stars) : undefined
    };

    // Validate search parameters
    const errors = validateHotelSearch(searchData);
    
    if (errors.length > 0) {
      toast({
        title: "Please fix the following issues:",
        description: errors.join(', '),
        variant: "destructive"
      });
      return;
    }

    // Sync search data with trip planning and booking systems
    if (location.trim()) {
      // Update planning data
      updatePlanningData({
        destination: location.trim()
      });
      
      // Update booking data with hotel-specific information
      updateBookingData({
        hotel: {
          ...tripData?.bookingData?.hotel,
          location: location.trim(),
          checkInDate: checkInDate?.toISOString(),
          checkOutDate: checkOutDate?.toISOString(),
          rooms: parseInt(rooms),
          adults: parseInt(adults),
          children: parseInt(children),
          stars: stars ? parseInt(stars) : undefined
        }
      });
    }

    setHasSearched(true);
    setSearchParams(searchData as HotelSearchParams);

    toast({
      title: "Search ready!",
      description: "Choose your preferred booking platform below",
    });
  };

  // Handle redirect to booking platform
  const handleRedirect = (platform: string, url: string) => {
    // Track click analytics
    console.log(`Hotel redirect to ${platform}:`, url);
    
    // Open in new tab with proper security
    window.open(url, '_blank', 'noopener,noreferrer');
    
    toast({
      title: `Opening ${platform}`,
      description: "Search results will open in a new tab",
    });
  };

  // Generate hotel search results
  const hotelRedirects = searchParams ? generateHotelRedirects(searchParams) : [];

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="container mx-auto px-4 py-8">
        {/* Page Navigation */}
        <PageNavigation className="mb-6" />
        
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-4">
            🏨 Hotel Search Engine
          </h1>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto">
            Find the perfect accommodation across all major booking platforms. 
            Compare prices, read reviews, and book with confidence.
          </p>
        </div>

        {/* Search Form */}
        <Card className="max-w-4xl mx-auto mb-8 shadow-lg">
          <CardHeader>
            <h2 className="text-2xl font-semibold flex items-center gap-2">
              <Search className="h-6 w-6" />
              Search Hotels
            </h2>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSearch} className="space-y-6">
              {/* Location */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700">
                  Destination
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Input
                      type="text"
                      placeholder="City, landmark, or hotel name..."
                      value={location}
                      onChange={(e) => {
                        setLocation(e.target.value);
                        // Sync location change to trip data
                        updatePlanningData({
                          destination: e.target.value
                        });
                        updateBookingData({
                          hotel: {
                            ...tripData?.bookingData?.hotel,
                            location: e.target.value
                          }
                        });
                      }}
                      className="pl-10 h-12"
                    />
                    <MapPin className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                  </div>
                  <Button
                    type="button"
                    onClick={handleDetectLocation}
                    disabled={isDetectingLocation}
                    variant="outline"
                    size="default"
                    className="px-3 h-12"
                  >
                    {isDetectingLocation ? (
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary"></div>
                    ) : (
                      <Crosshair className="h-4 w-4" />
                    )}
                    <span className="ml-2 hidden sm:inline">Detect</span>
                  </Button>
                </div>
                {locationError && (
                  <p className="text-sm text-red-600">{locationError}</p>
                )}
              </div>

              {/* Dates */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Check-in Date */}
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-700">
                    Check-in Date
                  </label>
                  <Popover open={openCheckInCalendar} onOpenChange={setOpenCheckInCalendar}>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className="w-full h-12 justify-start text-left font-normal"
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {checkInDate ? format(checkInDate, 'PPP') : 'Select check-in date'}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={checkInDate}
                        onSelect={(date) => {
                          setCheckInDate(date);
                          setOpenCheckInCalendar(false);
                          // Sync check-in date to trip data
                          if (date) {
                            updatePlanningData({
                              dates: {
                                ...tripData?.planningData?.dates,
                                startDate: date.toISOString()
                              }
                            });
                            updateBookingData({
                              hotel: {
                                ...tripData?.bookingData?.hotel,
                                checkInDate: date.toISOString()
                              }
                            });
                          }
                        }}
                        disabled={(date) => {
                          const today = new Date();
                          today.setHours(0, 0, 0, 0);
                          const checkDate = new Date(date);
                          checkDate.setHours(0, 0, 0, 0);
                          return checkDate < today;
                        }}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>

                {/* Check-out Date */}
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-700">
                    Check-out Date
                  </label>
                  <Popover open={openCheckOutCalendar} onOpenChange={setOpenCheckOutCalendar}>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className="w-full h-12 justify-start text-left font-normal"
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {checkOutDate ? format(checkOutDate, 'PPP') : 'Select check-out date'}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={checkOutDate}
                        onSelect={(date) => {
                          setCheckOutDate(date);
                          setOpenCheckOutCalendar(false);
                          // Sync check-out date to trip data
                          if (date) {
                            updatePlanningData({
                              dates: {
                                ...tripData?.planningData?.dates,
                                endDate: date.toISOString()
                              }
                            });
                            updateBookingData({
                              hotel: {
                                ...tripData?.bookingData?.hotel,
                                checkOutDate: date.toISOString()
                              }
                            });
                          }
                        }}
                        disabled={(date) => {
                          const minDate = checkInDate || new Date();
                          const checkDate = new Date(date);
                          checkDate.setHours(0, 0, 0, 0);
                          const minCheckDate = new Date(minDate);
                          minCheckDate.setHours(0, 0, 0, 0);
                          return checkDate <= minCheckDate;
                        }}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>
              </div>

              {/* Rooms and Guests */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {/* Rooms */}
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-700">
                    Rooms
                  </label>
                  <Select value={rooms} onValueChange={(value) => {
                    setRooms(value);
                    // Sync rooms to trip data
                    updateBookingData({
                      hotel: {
                        ...tripData?.bookingData?.hotel,
                        rooms: parseInt(value)
                      }
                    });
                  }}>
                    <SelectTrigger className="h-12">
                      <Bed className="mr-2 h-4 w-4" />
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(num => (
                        <SelectItem key={num} value={num.toString()}>
                          {num} Room{num > 1 ? 's' : ''}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Adults */}
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-700">
                    Adults
                  </label>
                  <Select value={adults} onValueChange={(value) => {
                    setAdults(value);
                    // Sync adults to trip data
                    updatePlanningData({
                      travelers: parseInt(value)
                    });
                    updateBookingData({
                      hotel: {
                        ...tripData?.bookingData?.hotel,
                        adults: parseInt(value)
                      }
                    });
                  }}>
                    <SelectTrigger className="h-12">
                      <Users className="mr-2 h-4 w-4" />
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Array.from({ length: 20 }, (_, i) => i + 1).map(num => (
                        <SelectItem key={num} value={num.toString()}>
                          {num} Adult{num > 1 ? 's' : ''}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Children */}
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-700">
                    Children
                  </label>
                  <Select value={children} onValueChange={(value) => {
                    setChildren(value);
                    // Sync children to trip data
                    updateBookingData({
                      hotel: {
                        ...tripData?.bookingData?.hotel,
                        children: parseInt(value)
                      }
                    });
                  }}>
                    <SelectTrigger className="h-12">
                      <Users className="mr-2 h-4 w-4" />
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Array.from({ length: 11 }, (_, i) => i).map(num => (
                        <SelectItem key={num} value={num.toString()}>
                          {num} Child{num !== 1 ? 'ren' : ''}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Star Rating (Optional) */}
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-700">
                    Star Rating
                  </label>
                  <Select value={stars} onValueChange={(value) => {
                    setStars(value);
                    // Sync star rating to trip data
                    updateBookingData({
                      hotel: {
                        ...tripData?.bookingData?.hotel,
                        starRating: value
                      }
                    });
                  }}>
                    <SelectTrigger className="h-12">
                      <Star className="mr-2 h-4 w-4" />
                      <SelectValue placeholder="Any" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="3">3+ Stars</SelectItem>
                      <SelectItem value="4">4+ Stars</SelectItem>
                      <SelectItem value="5">5 Stars</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Search Button */}
              <Button
                type="submit"
                className="w-full h-12 text-lg font-semibold"
                size="lg"
              >
                <Search className="mr-2 h-5 w-5" />
                Search Hotels
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Search Results */}
        {hasSearched && hotelRedirects.length > 0 && (
          <div className="max-w-6xl mx-auto">
            <div className="text-center mb-8">
              <h2 className="text-3xl font-bold text-gray-900 mb-4">
                🔍 Search Results for "{searchParams?.location}"
              </h2>
              <p className="text-lg text-gray-600">
                Choose your preferred booking platform to find the best deals
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {hotelRedirects.map((redirect: HotelRedirect) => (
                <Card key={redirect.platform} className="hover:shadow-lg transition-shadow duration-200">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <h3 className="text-xl font-semibold">{redirect.platform}</h3>
                      <Badge className={redirect.badgeColor}>
                        {redirect.badge}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <p className="text-gray-600 mb-4">{redirect.description}</p>
                    <div className="space-y-2">
                      <h4 className="font-medium text-sm text-gray-700">Key Benefits:</h4>
                      <ul className="text-sm text-gray-600">
                        {redirect.pros.map((pro, index) => (
                          <li key={index} className="flex items-center gap-2">
                            <div className="w-1.5 h-1.5 bg-green-500 rounded-full" />
                            {pro}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </CardContent>
                  <CardFooter>
                    <Button
                      onClick={() => handleRedirect(redirect.platform, redirect.url)}
                      className="w-full"
                      variant="outline"
                    >
                      <ExternalLink className="mr-2 h-4 w-4" />
                      Search on {redirect.platform}
                    </Button>
                  </CardFooter>
                </Card>
              ))}
            </div>

            {/* Local Travel Agencies */}
            <div className="space-y-6 mt-12">
              <div className="text-center">
                <h2 className="text-3xl font-bold text-gray-900 mb-4 flex items-center justify-center gap-3">
                  <Users className="h-8 w-8 text-blue-600" />
                  Need Personal Hotel Assistance?
                </h2>
                <p className="text-lg text-gray-600 max-w-3xl mx-auto">
                  Get expert help from local travel agents who can secure special rates, handle group bookings, 
                  arrange extended stays, and provide on-site support during your trip.
                </p>
              </div>
              {searchParams && (
                <AgencyList 
                  searchParams={searchParams}
                  type="hotel"
                />
              )}
            </div>

            {/* Additional Info */}
            <div className="mt-8 text-center">
              <Card className="max-w-2xl mx-auto">
                <CardContent className="pt-6">
                  <div className="flex items-center justify-center gap-2 mb-4">
                    <Clock className="h-5 w-5 text-blue-600" />
                    <DollarSign className="h-5 w-5 text-green-600" />
                  </div>
                  <h3 className="text-lg font-semibold mb-2">Why Use Multiple Platforms?</h3>
                  <p className="text-gray-600">
                    Different booking platforms often have exclusive deals, varying cancellation policies, 
                    and unique rewards programs. Comparing across multiple sites ensures you get the best 
                    value for your hotel stay.
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
//       try {
//         // Always attempt to get real hotel data if location is provided
//         if (selectedLocation?.city) {
