import React, { useState, useEffect } from 'react';
import { useLocation } from 'wouter';
import { format, addDays } from 'date-fns';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import {
  MapPin,
  Calendar as CalendarIcon,
  Users,
  Plane,
  Hotel,
  Car,
  UtensilsCrossed,
  ArrowRight,
  Plus,
  Minus,
  Search,
  Clock,
  CreditCard,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';

interface JourneyPlan {
  destination: string;
  dates: {
    departure: Date | undefined;
    return: Date | undefined;
  };
  passengers: {
    adults: number;
    children: number;
    infants: number;
  };
  rooms: number;
  services: {
    flights: boolean;
    hotels: boolean;
    cars: boolean;
    dining: boolean;
  };
  preferences: {
    budget: string;
    flightClass: string;
    hotelRating: string;
    carType: string;
    diningType: string[];
  };
}

interface UnifiedJourneyPlannerProps {
  onPlanComplete?: (plan: JourneyPlan) => void;
  initialDestination?: string;
}

export function UnifiedJourneyPlanner({ onPlanComplete, initialDestination }: UnifiedJourneyPlannerProps) {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [currentTab, setCurrentTab] = useState('destination');
  
  const [journeyPlan, setJourneyPlan] = useState<JourneyPlan>({
    destination: initialDestination || '',
    dates: {
      departure: undefined,
      return: undefined,
    },
    passengers: {
      adults: 2,
      children: 0,
      infants: 0,
    },
    rooms: 1,
    services: {
      flights: true,
      hotels: true,
      cars: false,
      dining: false,
    },
    preferences: {
      budget: 'medium',
      flightClass: 'economy',
      hotelRating: '3',
      carType: 'compact',
      diningType: [],
    },
  });

  const updateJourneyPlan = (updates: Partial<JourneyPlan>) => {
    setJourneyPlan(prev => ({ ...prev, ...updates }));
  };

  const updatePassengers = (type: keyof JourneyPlan['passengers'], increment: boolean) => {
    setJourneyPlan(prev => ({
      ...prev,
      passengers: {
        ...prev.passengers,
        [type]: Math.max(0, prev.passengers[type] + (increment ? 1 : -1)),
      },
    }));
  };

  const toggleService = (service: keyof JourneyPlan['services']) => {
    setJourneyPlan(prev => ({
      ...prev,
      services: {
        ...prev.services,
        [service]: !prev.services[service],
      },
    }));
  };

  const handleSearch = () => {
    if (!journeyPlan.destination) {
      toast({
        title: 'Destination Required',
        description: 'Please enter your destination',
        variant: 'destructive',
      });
      return;
    }

    if (!journeyPlan.dates.departure) {
      toast({
        title: 'Departure Date Required',
        description: 'Please select your departure date',
        variant: 'destructive',
      });
      return;
    }

    // Build search parameters based on selected services
    const searchParams = new URLSearchParams();
    
    // Add common parameters
    searchParams.set('destination', journeyPlan.destination);
    searchParams.set('departure', format(journeyPlan.dates.departure, 'yyyy-MM-dd'));
    if (journeyPlan.dates.return) {
      searchParams.set('return', format(journeyPlan.dates.return, 'yyyy-MM-dd'));
    }
    searchParams.set('adults', journeyPlan.passengers.adults.toString());
    searchParams.set('children', journeyPlan.passengers.children.toString());
    searchParams.set('rooms', journeyPlan.rooms.toString());

    // Determine which page to redirect to based on primary service
    let redirectPath = '';
    
    if (journeyPlan.services.flights && journeyPlan.services.hotels) {
      // Multiple services - redirect to trip planner with pre-filled data
      redirectPath = '/trip-planner';
      searchParams.set('prefilled', 'true');
    } else if (journeyPlan.services.flights) {
      redirectPath = '/flights';
      // Try to detect user's location or use a more dynamic approach for origin
      // For now, we'll let the flights page determine the origin based on user location or preference
      searchParams.set('from', ''); // Let flights page determine origin
      searchParams.set('to', journeyPlan.destination);
      searchParams.set('date', format(journeyPlan.dates.departure, 'yyyy-MM-dd'));
      searchParams.set('passengers', journeyPlan.passengers.adults.toString());
      searchParams.set('cabin_class', journeyPlan.preferences.flightClass);
      searchParams.set('trip_type', journeyPlan.dates.return ? 'round-trip' : 'one-way');
    } else if (journeyPlan.services.hotels) {
      redirectPath = '/hotels';
      searchParams.set('location', journeyPlan.destination);
      searchParams.set('checkIn', format(journeyPlan.dates.departure, 'yyyy-MM-dd'));
      if (journeyPlan.dates.return) {
        searchParams.set('checkOut', format(journeyPlan.dates.return, 'yyyy-MM-dd'));
      }
      searchParams.set('guests', `${journeyPlan.passengers.adults}-${journeyPlan.passengers.children}-${journeyPlan.rooms}`);
    } else if (journeyPlan.services.cars) {
      redirectPath = '/rides';
      searchParams.set('pickup', journeyPlan.destination);
      searchParams.set('date', format(journeyPlan.dates.departure, 'yyyy-MM-dd'));
    } else if (journeyPlan.services.dining) {
      redirectPath = '/dining';
      searchParams.set('location', journeyPlan.destination);
      searchParams.set('date', format(journeyPlan.dates.departure, 'yyyy-MM-dd'));
      searchParams.set('party', journeyPlan.passengers.adults.toString());
    } else {
      // Default to trip planner if no specific service selected
      redirectPath = '/trip-planner';
    }

    // Store the journey plan in sessionStorage for the next page to use
    sessionStorage.setItem('journeyPlan', JSON.stringify(journeyPlan));

    // Navigate to the appropriate page
    setLocation(`${redirectPath}?${searchParams.toString()}`);

    // Call callback if provided
    if (onPlanComplete) {
      onPlanComplete(journeyPlan);
    }

    toast({
      title: 'Journey Planned!',
      description: `Searching for the best options for your trip to ${journeyPlan.destination}`,
      variant: 'default',
    });
  };

  const tabItems = [
    { id: 'destination', label: 'Destination & Dates', icon: MapPin },
    { id: 'travelers', label: 'Travelers', icon: Users },
    { id: 'services', label: 'Services', icon: CreditCard },
  ];

  return (
    <Card className="w-full max-w-4xl mx-auto">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Search className="h-6 w-6" />
          Plan Your Complete Journey
        </CardTitle>
      </CardHeader>
      <CardContent className="p-6">
        <Tabs value={currentTab} onValueChange={setCurrentTab} className="w-full">
          <TabsList className="grid grid-cols-3 w-full mb-6">
            {tabItems.map((item) => (
              <TabsTrigger key={item.id} value={item.id} className="flex items-center gap-2">
                <item.icon className="h-4 w-4" />
                {item.label}
              </TabsTrigger>
            ))}
          </TabsList>

          {/* Destination & Dates */}
          <TabsContent value="destination" className="space-y-6">
            <div className="space-y-4">
              <div>
                <Label htmlFor="destination">Where are you going?</Label>
                <div className="relative">
                  <MapPin className="absolute left-3 top-3 h-5 w-5 text-gray-400" />
                  <Input
                    id="destination"
                    placeholder="Enter city or country"
                    className="pl-10 h-12"
                    value={journeyPlan.destination}
                    onChange={(e) => updateJourneyPlan({ destination: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label>Departure Date</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className={cn(
                          "w-full justify-start text-left font-normal h-12",
                          !journeyPlan.dates.departure && "text-muted-foreground"
                        )}
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {journeyPlan.dates.departure ? (
                          format(journeyPlan.dates.departure, "PPP")
                        ) : (
                          <span>Pick a date</span>
                        )}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0">
                      <Calendar
                        mode="single"
                        selected={journeyPlan.dates.departure}
                        onSelect={(date) => updateJourneyPlan({ 
                          dates: { ...journeyPlan.dates, departure: date } 
                        })}
                        disabled={(date) => date < new Date()}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>

                <div>
                  <Label>Return Date (Optional)</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className={cn(
                          "w-full justify-start text-left font-normal h-12",
                          !journeyPlan.dates.return && "text-muted-foreground"
                        )}
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {journeyPlan.dates.return ? (
                          format(journeyPlan.dates.return, "PPP")
                        ) : (
                          <span>One-way trip</span>
                        )}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0">
                      <Calendar
                        mode="single"
                        selected={journeyPlan.dates.return}
                        onSelect={(date) => updateJourneyPlan({ 
                          dates: { ...journeyPlan.dates, return: date } 
                        })}
                        disabled={(date) => 
                          date < new Date() || 
                          (journeyPlan.dates.departure ? date <= journeyPlan.dates.departure : false)
                        }
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <Button onClick={() => setCurrentTab('travelers')}>
                Next: Travelers
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </div>
          </TabsContent>

          {/* Travelers */}
          <TabsContent value="travelers" className="space-y-6">
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label>Adults (12+ years)</Label>
                  <div className="flex items-center space-x-3">
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => updatePassengers('adults', false)}
                      disabled={journeyPlan.passengers.adults <= 1}
                    >
                      <Minus className="h-4 w-4" />
                    </Button>
                    <span className="font-medium text-lg w-8 text-center">
                      {journeyPlan.passengers.adults}
                    </span>
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => updatePassengers('adults', true)}
                      disabled={journeyPlan.passengers.adults >= 8}
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Children (2-11 years)</Label>
                  <div className="flex items-center space-x-3">
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => updatePassengers('children', false)}
                      disabled={journeyPlan.passengers.children <= 0}
                    >
                      <Minus className="h-4 w-4" />
                    </Button>
                    <span className="font-medium text-lg w-8 text-center">
                      {journeyPlan.passengers.children}
                    </span>
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => updatePassengers('children', true)}
                      disabled={journeyPlan.passengers.children >= 6}
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Infants (0-2 years)</Label>
                  <div className="flex items-center space-x-3">
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => updatePassengers('infants', false)}
                      disabled={journeyPlan.passengers.infants <= 0}
                    >
                      <Minus className="h-4 w-4" />
                    </Button>
                    <span className="font-medium text-lg w-8 text-center">
                      {journeyPlan.passengers.infants}
                    </span>
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => updatePassengers('infants', true)}
                      disabled={journeyPlan.passengers.infants >= 4}
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Hotel Rooms</Label>
                <Select 
                  value={journeyPlan.rooms.toString()} 
                  onValueChange={(value) => updateJourneyPlan({ rooms: parseInt(value) })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[1, 2, 3, 4, 5].map((num) => (
                      <SelectItem key={num} value={num.toString()}>
                        {num} room{num > 1 ? 's' : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex justify-between">
              <Button variant="outline" onClick={() => setCurrentTab('destination')}>
                Back
              </Button>
              <Button onClick={() => setCurrentTab('services')}>
                Next: Services
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </div>
          </TabsContent>

          {/* Services */}
          <TabsContent value="services" className="space-y-6">
            <div className="space-y-4">
              <div>
                <Label className="text-lg font-semibold">Select Services You Need</Label>
                <p className="text-sm text-muted-foreground">Choose what you'd like to book for your trip</p>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                  { key: 'flights', icon: Plane, label: 'Flights', color: 'bg-blue-50 border-blue-200 text-blue-700' },
                  { key: 'hotels', icon: Hotel, label: 'Hotels', color: 'bg-green-50 border-green-200 text-green-700' },
                  { key: 'cars', icon: Car, label: 'Car Rental', color: 'bg-purple-50 border-purple-200 text-purple-700' },
                  { key: 'dining', icon: UtensilsCrossed, label: 'Dining', color: 'bg-orange-50 border-orange-200 text-orange-700' },
                ].map((service) => (
                  <Card
                    key={service.key}
                    className={cn(
                      "cursor-pointer transition-all hover:scale-105",
                      journeyPlan.services[service.key as keyof JourneyPlan['services']]
                        ? service.color
                        : "bg-gray-50 border-gray-200"
                    )}
                    onClick={() => toggleService(service.key as keyof JourneyPlan['services'])}
                  >
                    <CardContent className="p-4 text-center">
                      <service.icon className="h-8 w-8 mx-auto mb-2" />
                      <div className="font-medium">{service.label}</div>
                      {journeyPlan.services[service.key as keyof JourneyPlan['services']] && (
                        <Badge className="mt-2" variant="secondary">Selected</Badge>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>

              <Separator />

              {/* Service Preferences */}
              <div className="space-y-4">
                <Label className="text-lg font-semibold">Preferences</Label>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label>Budget Range</Label>
                    <Select 
                      value={journeyPlan.preferences.budget} 
                      onValueChange={(value) => updateJourneyPlan({ 
                        preferences: { ...journeyPlan.preferences, budget: value } 
                      })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="budget">Budget ($-$$)</SelectItem>
                        <SelectItem value="medium">Medium ($$$)</SelectItem>
                        <SelectItem value="luxury">Luxury ($$$$)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {journeyPlan.services.flights && (
                    <div>
                      <Label>Flight Class</Label>
                      <Select 
                        value={journeyPlan.preferences.flightClass} 
                        onValueChange={(value) => updateJourneyPlan({ 
                          preferences: { ...journeyPlan.preferences, flightClass: value } 
                        })}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="economy">Economy</SelectItem>
                          <SelectItem value="premium_economy">Premium Economy</SelectItem>
                          <SelectItem value="business">Business</SelectItem>
                          <SelectItem value="first">First Class</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  {journeyPlan.services.hotels && (
                    <div>
                      <Label>Hotel Rating</Label>
                      <Select 
                        value={journeyPlan.preferences.hotelRating} 
                        onValueChange={(value) => updateJourneyPlan({ 
                          preferences: { ...journeyPlan.preferences, hotelRating: value } 
                        })}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="2">2 Star</SelectItem>
                          <SelectItem value="3">3 Star</SelectItem>
                          <SelectItem value="4">4 Star</SelectItem>
                          <SelectItem value="5">5 Star</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  {journeyPlan.services.cars && (
                    <div>
                      <Label>Car Type</Label>
                      <Select 
                        value={journeyPlan.preferences.carType} 
                        onValueChange={(value) => updateJourneyPlan({ 
                          preferences: { ...journeyPlan.preferences, carType: value } 
                        })}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="compact">Compact</SelectItem>
                          <SelectItem value="economy">Economy</SelectItem>
                          <SelectItem value="suv">SUV</SelectItem>
                          <SelectItem value="luxury">Luxury</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="flex justify-between">
              <Button variant="outline" onClick={() => setCurrentTab('travelers')}>
                Back
              </Button>
              <Button 
                onClick={handleSearch}
                className="bg-blue-600 hover:bg-blue-700"
                size="lg"
              >
                <Search className="mr-2 h-5 w-5" />
                Search & Book
              </Button>
            </div>
          </TabsContent>
        </Tabs>

        {/* Journey Summary */}
        <AnimatePresence>
          {journeyPlan.destination && journeyPlan.dates.departure && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="mt-6 p-4 bg-blue-50 rounded-lg border border-blue-200"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-semibold text-blue-900">Journey Summary</h4>
                  <p className="text-blue-700">
                    {journeyPlan.destination} • {format(journeyPlan.dates.departure, 'MMM d, yyyy')}
                    {journeyPlan.dates.return && ` - ${format(journeyPlan.dates.return, 'MMM d, yyyy')}`}
                    • {journeyPlan.passengers.adults + journeyPlan.passengers.children} travelers
                  </p>
                </div>
                <div className="flex gap-2">
                  {Object.entries(journeyPlan.services)
                    .filter(([_, selected]) => selected)
                    .map(([service]) => (
                      <Badge key={service} variant="secondary">
                        {service.charAt(0).toUpperCase() + service.slice(1)}
                      </Badge>
                    ))}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </CardContent>
    </Card>
  );
}