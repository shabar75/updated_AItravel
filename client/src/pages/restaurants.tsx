import { useState, FormEvent } from 'react';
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

// Icons
import {
  Search,
  MapPin,
  Calendar as CalendarIcon,
  Users,
  Clock,
  ExternalLink,
  Utensils,
  DollarSign,
  Star
} from 'lucide-react';

// Restaurant redirect utilities
import { generateRestaurantRedirects, validateRestaurantSearch, RestaurantRedirect, RestaurantSearchParams } from '@/lib/restaurant-redirects';

export default function Restaurants() {
  // Form state
  const [location, setLocation] = useState('');
  const [reservationDate, setReservationDate] = useState<Date>();
  const [time, setTime] = useState('');
  const [partySize, setPartySize] = useState('2');
  const [cuisine, setCuisine] = useState('');
  const [priceRange, setPriceRange] = useState('');
  
  // UI state
  const [openCalendar, setOpenCalendar] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchParams, setSearchParams] = useState<RestaurantSearchParams | null>(null);

  const { toast } = useToast();

  // Generate time slots
  const timeSlots = [];
  for (let hour = 11; hour <= 22; hour++) {
    for (let minute = 0; minute < 60; minute += 30) {
      const timeString = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
      timeSlots.push(timeString);
    }
  }

  // Handle form submission with input validation
  const handleSearch = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    
    const searchData: Partial<RestaurantSearchParams> = {
      location: location.trim(),
      date: reservationDate,
      time: time,
      partySize: parseInt(partySize),
      cuisine: cuisine || undefined,
      priceRange: priceRange || undefined
    };

    // Validate search parameters
    const errors = validateRestaurantSearch(searchData);
    
    if (errors.length > 0) {
      toast({
        title: "Please fix the following issues:",
        description: errors.join(', '),
        variant: "destructive"
      });
      return;
    }

    setHasSearched(true);
    setSearchParams(searchData as RestaurantSearchParams);

    toast({
      title: "Search ready!",
      description: "Choose your preferred platform below to find restaurants",
    });
  };

  // Handle redirect to booking platform
  const handleRedirect = (platform: string, url: string) => {
    // Track click analytics
    console.log(`Restaurant redirect to ${platform}:`, url);
    
    // Open in new tab with proper security
    window.open(url, '_blank', 'noopener,noreferrer');
    
    toast({
      title: `Opening ${platform}`,
      description: "Restaurant search will open in a new tab",
    });
  };

  // Generate restaurant search results
  const restaurantRedirects = searchParams ? generateRestaurantRedirects(searchParams) : [];

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 to-red-100">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-4">
            🍽️ Restaurant Finder
          </h1>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto">
            Discover amazing restaurants and make reservations across all major platforms. 
            Find the perfect dining experience for any occasion.
          </p>
        </div>

        {/* Search Form */}
        <Card className="max-w-4xl mx-auto mb-8 shadow-lg">
          <CardHeader>
            <h2 className="text-2xl font-semibold flex items-center gap-2">
              <Search className="h-6 w-6" />
              Find Restaurants
            </h2>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSearch} className="space-y-6">
              {/* Location */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700">
                  Location
                </label>
                <div className="relative">
                  <Input
                    type="text"
                    placeholder="City, neighborhood, or specific address..."
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="pl-10 h-12"
                  />
                  <MapPin className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                </div>
              </div>

              {/* Date and Time */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Reservation Date */}
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-700">
                    Reservation Date
                  </label>
                  <Popover open={openCalendar} onOpenChange={setOpenCalendar}>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className="w-full h-12 justify-start text-left font-normal"
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {reservationDate ? format(reservationDate, 'PPP') : 'Select date'}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={reservationDate}
                        onSelect={(date) => {
                          setReservationDate(date);
                          setOpenCalendar(false);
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
                    Reservation Time
                  </label>
                  <Select value={time} onValueChange={setTime}>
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

              {/* Party Size and Cuisine */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Party Size */}
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-700">
                    Party Size
                  </label>
                  <Select value={partySize} onValueChange={setPartySize}>
                    <SelectTrigger className="h-12">
                      <Users className="mr-2 h-4 w-4" />
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Array.from({ length: 20 }, (_, i) => i + 1).map(num => (
                        <SelectItem key={num} value={num.toString()}>
                          {num} Guest{num > 1 ? 's' : ''}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Cuisine (Optional) */}
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-700">
                    Cuisine Type (Optional)
                  </label>
                  <Select value={cuisine} onValueChange={setCuisine}>
                    <SelectTrigger className="h-12">
                      <Utensils className="mr-2 h-4 w-4" />
                      <SelectValue placeholder="Any cuisine" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="italian">Italian</SelectItem>
                      <SelectItem value="chinese">Chinese</SelectItem>
                      <SelectItem value="mexican">Mexican</SelectItem>
                      <SelectItem value="indian">Indian</SelectItem>
                      <SelectItem value="japanese">Japanese</SelectItem>
                      <SelectItem value="thai">Thai</SelectItem>
                      <SelectItem value="french">French</SelectItem>
                      <SelectItem value="american">American</SelectItem>
                      <SelectItem value="mediterranean">Mediterranean</SelectItem>
                      <SelectItem value="steakhouse">Steakhouse</SelectItem>
                      <SelectItem value="seafood">Seafood</SelectItem>
                      <SelectItem value="vegetarian">Vegetarian</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Price Range (Optional) */}
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-700">
                    Price Range (Optional)
                  </label>
                  <Select value={priceRange} onValueChange={setPriceRange}>
                    <SelectTrigger className="h-12">
                      <DollarSign className="mr-2 h-4 w-4" />
                      <SelectValue placeholder="Any price" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">$ - Inexpensive</SelectItem>
                      <SelectItem value="2">$$ - Moderate</SelectItem>
                      <SelectItem value="3">$$$ - Expensive</SelectItem>
                      <SelectItem value="4">$$$$ - Very Expensive</SelectItem>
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
                Find Restaurants
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Search Results */}
        {hasSearched && restaurantRedirects.length > 0 && (
          <div className="max-w-6xl mx-auto">
            <div className="text-center mb-8">
              <h2 className="text-3xl font-bold text-gray-900 mb-4">
                🔍 Restaurant Options in "{searchParams?.location}"
              </h2>
              <p className="text-lg text-gray-600">
                Choose your preferred platform to discover and book restaurants
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {restaurantRedirects.map((redirect: RestaurantRedirect) => (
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

            {/* Additional Info */}
            <div className="mt-8 text-center">
              <Card className="max-w-2xl mx-auto">
                <CardContent className="pt-6">
                  <div className="flex items-center justify-center gap-2 mb-4">
                    <Utensils className="h-5 w-5 text-orange-600" />
                    <Star className="h-5 w-5 text-yellow-600" />
                  </div>
                  <h3 className="text-lg font-semibold mb-2">Why Use Multiple Platforms?</h3>
                  <p className="text-gray-600">
                    Different platforms specialize in various dining experiences - from casual to fine dining, 
                    local favorites to tourist hotspots. Comparing across platforms ensures you find the 
                    perfect restaurant for your specific needs and preferences.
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