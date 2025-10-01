import { useState, FormEvent, useEffect } from 'react';
import { format } from 'date-fns';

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

// Trip data sync hook
import { useTripDataSync } from '@/hooks/useTripDataSync';

// Icons
import {
  Search,
  MapPin,
  Calendar as CalendarIcon,
  Users,
  Clock,
  ExternalLink,
  Car,
  Navigation,
  ArrowRightLeft
} from 'lucide-react';

// Cab redirect utilities
import { generateCabRedirects, validateCabSearch, CabRedirect, CabSearchParams } from '@/lib/cab-redirects';

export default function Cabs() {
  const { toast } = useToast();
  
  // Initialize trip data sync hook
  const { tripData, isLoading, error, updatePlanningData, updateBookingData, syncFromJourneyPlan } = useTripDataSync();
  
  // Form state
  const [pickupLocation, setPickupLocation] = useState('');
  const [dropoffLocation, setDropoffLocation] = useState('');
  const [travelDate, setTravelDate] = useState<Date>();
  const [time, setTime] = useState('');
  const [passengers, setPassengers] = useState('1');
  const [rideType, setRideType] = useState('');
  
  // UI state
  const [openCalendar, setOpenCalendar] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchParams, setSearchParams] = useState<CabSearchParams | null>(null);

  // Sync with trip data on component mount
  useEffect(() => {
    if (tripData.planningData.origin) {
      setPickupLocation(tripData.planningData.origin);
    }
    if (tripData.planningData.destination) {
      setDropoffLocation(tripData.planningData.destination);
    }
    if (tripData.planningData.dates?.startDate) {
      setTravelDate(new Date(tripData.planningData.dates.startDate));
    }
    if (tripData.planningData.travelers) {
      setPassengers(tripData.planningData.travelers.toString());
    }
  }, [tripData.planningData]);

  // Generate time slots
  const timeSlots = [];
  for (let hour = 0; hour <= 23; hour++) {
    for (let minute = 0; minute < 60; minute += 15) {
      const timeString = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
      timeSlots.push(timeString);
    }
  }

  // Handle swapping pickup and dropoff locations
  const swapLocations = () => {
    const temp = pickupLocation;
    setPickupLocation(dropoffLocation);
    setDropoffLocation(temp);
  };

  // Handle form submission with input validation
  const handleSearch = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    
    const searchData: Partial<CabSearchParams> = {
      pickupLocation: pickupLocation.trim(),
      dropoffLocation: dropoffLocation.trim(),
      date: travelDate,
      time: time,
      passengers: parseInt(passengers),
      rideType: rideType || undefined
    };

    // Validate search parameters
    const errors = validateCabSearch(searchData);
    
    if (errors.length > 0) {
      toast({
        title: "Please fix the following issues:",
        description: errors.join(', '),
        variant: "destructive"
      });
      return;
    }

    // Sync search data with trip data
    updatePlanningData({
      origin: pickupLocation,
      destination: dropoffLocation,
      dates: {
        ...tripData.planningData.dates,
        startDate: travelDate ? travelDate.toISOString() : tripData.planningData.dates?.startDate
      },
      travelers: parseInt(passengers)
    });
    
    updateBookingData({
      ride: {
        ...tripData.bookingData.ride,
        pickupLocation: pickupLocation,
        dropoffLocation: dropoffLocation,
        pickupDate: travelDate ? travelDate.toISOString() : tripData.bookingData.ride?.pickupDate,
        passengers: parseInt(passengers)
      }
    });

    setHasSearched(true);
    setSearchParams(searchData as CabSearchParams);

    toast({
      title: "Search ready!",
      description: "Choose your preferred platform below to book your ride",
    });
  };

  // Handle redirect to booking platform
  const handleRedirect = (platform: string, url: string) => {
    // Track click analytics
    console.log(`Cab redirect to ${platform}:`, url);
    
    // Open in new tab with proper security
    window.open(url, '_blank', 'noopener,noreferrer');
    
    toast({
      title: `Opening ${platform}`,
      description: "Ride booking will open in a new tab",
    });
  };

  // Generate cab search results
  const cabRedirects = searchParams ? generateCabRedirects(searchParams) : [];

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-blue-100">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-4">
            🚗 Ride Finder
          </h1>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto">
            Find the best transportation options for your journey. Compare rideshare, 
            taxis, and navigation apps to get where you need to go.
          </p>
        </div>

        {/* Search Form */}
        <Card className="max-w-4xl mx-auto mb-8 shadow-lg">
          <CardHeader>
            <h2 className="text-2xl font-semibold flex items-center gap-2">
              <Search className="h-6 w-6" />
              Book Your Ride
            </h2>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSearch} className="space-y-6">
              {/* Pickup and Dropoff Locations */}
              <div className="space-y-4">
                {/* Pickup Location */}
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-700">
                    Pickup Location
                  </label>
                  <div className="relative">
                    <Input
                      type="text"
                      placeholder="Enter pickup address or landmark..."
                      value={pickupLocation}
                      onChange={(e) => {
                        const value = e.target.value;
                        setPickupLocation(value);
                        // Real-time sync with trip data
                        updatePlanningData({ origin: value });
                        updateBookingData({
                          ride: {
                            ...tripData.bookingData.ride,
                            pickupLocation: value
                          }
                        });
                      }}
                      className="pl-10 h-12"
                    />
                    <MapPin className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-green-500" />
                  </div>
                </div>

                {/* Swap Button */}
                <div className="flex justify-center">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={swapLocations}
                    className="px-3 py-2"
                  >
                    <ArrowRightLeft className="h-4 w-4" />
                  </Button>
                </div>

                {/* Dropoff Location */}
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-700">
                    Destination
                  </label>
                  <div className="relative">
                    <Input
                  type="text"
                  placeholder="Enter destination address or landmark..."
                  value={dropoffLocation}
                  onChange={(e) => {
                    const value = e.target.value;
                    setDropoffLocation(value);
                    // Real-time sync with trip data
                    updatePlanningData({ destination: value });
                    updateBookingData({
                      ride: {
                        ...tripData.bookingData.ride,
                        dropoffLocation: value
                      }
                    });
                  }}
                  className="pl-10 h-12"
                />
                    <MapPin className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-red-500" />
                  </div>
                </div>
              </div>

              {/* Date and Time */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Travel Date */}
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-700">
                    Travel Date
                  </label>
                  <Popover open={openCalendar} onOpenChange={setOpenCalendar}>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className="w-full h-12 justify-start text-left font-normal"
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {travelDate ? format(travelDate, 'PPP') : 'Select date'}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={travelDate}
                        onSelect={(date) => {
                          setTravelDate(date);
                          setOpenCalendar(false);
                          // Real-time sync with trip data
                          if (date) {
                            const isoDate = date.toISOString();
                            updatePlanningData({
                              dates: {
                                ...tripData.planningData.dates,
                                startDate: isoDate
                              }
                            });
                            updateBookingData({
                              ride: {
                                ...tripData.bookingData.ride,
                                pickupDate: isoDate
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

                {/* Time */}
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-700">
                    Travel Time
                  </label>
                  <Select value={time} onValueChange={(value) => {
                  setTime(value);
                  // Real-time sync with trip data
                  updateBookingData({
                    ride: {
                      ...tripData.bookingData.ride,
                      pickupTime: value
                    }
                  });
                }}>
                    <SelectTrigger className="h-12">
                      <Clock className="mr-2 h-4 w-4" />
                      <SelectValue placeholder="Select time" />
                    </SelectTrigger>
                    <SelectContent>
                      {timeSlots.map(timeSlot => (
                        <SelectItem key={timeSlot} value={timeSlot}>
                          {timeSlot}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Passengers and Ride Type */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Passengers */}
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-700">
                    Passengers
                  </label>
                  <Select value={passengers} onValueChange={(value) => {
                  setPassengers(value);
                  // Real-time sync with trip data
                  const numPassengers = parseInt(value) || 1;
                  updatePlanningData({ travelers: numPassengers });
                  updateBookingData({
                    ride: {
                      ...tripData.bookingData.ride,
                      passengers: numPassengers
                    }
                  });
                }}>
                    <SelectTrigger className="h-12">
                      <Users className="mr-2 h-4 w-4" />
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Array.from({ length: 8 }, (_, i) => i + 1).map(num => (
                        <SelectItem key={num} value={num.toString()}>
                          {num} Passenger{num > 1 ? 's' : ''}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Ride Type (Optional) */}
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-700">
                    Ride Preference (Optional)
                  </label>
                  <Select value={rideType} onValueChange={(value) => {
                  setRideType(value);
                  // Real-time sync with trip data
                  updateBookingData({
                    ride: {
                      ...tripData.bookingData.ride,
                      rideType: value
                    }
                  });
                }}>
                  <SelectTrigger className="h-12">
                    <Car className="mr-2 h-4 w-4" />
                    <SelectValue placeholder="Any ride type" />
                  </SelectTrigger>
                  <SelectContent>
                      <SelectItem value="economy">Economy / Standard</SelectItem>
                      <SelectItem value="comfort">Comfort / Premium</SelectItem>
                      <SelectItem value="luxury">Luxury / Black</SelectItem>
                      <SelectItem value="shared">Shared Ride</SelectItem>
                      <SelectItem value="xl">Large Vehicle (6+ seats)</SelectItem>
                      <SelectItem value="accessible">Wheelchair Accessible</SelectItem>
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
                Find Rides
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Search Results */}
        {hasSearched && cabRedirects.length > 0 && (
          <div className="max-w-6xl mx-auto">
            <div className="text-center mb-8">
              <h2 className="text-3xl font-bold text-gray-900 mb-4">
                🚕 Transportation Options
              </h2>
              <p className="text-lg text-gray-600">
                From <strong>{searchParams?.pickupLocation}</strong> to <strong>{searchParams?.dropoffLocation}</strong>
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {cabRedirects.map((redirect: CabRedirect) => (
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
                      Open {redirect.platform}
                    </Button>
                  </CardFooter>
                </Card>
              ))}
            </div>

            {/* Additional Info */}
            <div className="mt-8 text-center">
              <Card className="max-w-2xl mx-auto">
                <CardContent className="pt-6">
                  <div className="flex items-center justify-center gap-2 mb-4">
                    <Car className="h-5 w-5 text-blue-600" />
                    <Navigation className="h-5 w-5 text-green-600" />
                  </div>
                  <h3 className="text-lg font-semibold mb-2">Choose Your Best Option</h3>
                  <p className="text-gray-600">
                    Different platforms offer various benefits - from upfront pricing to community features, 
                    navigation assistance to local services. Compare options to find the perfect ride 
                    for your specific needs and preferences.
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