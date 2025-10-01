import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './dialog';
import { Button } from './button';
import { Input } from './input';
import { Label } from './label';
import { Calendar } from './calendar';
import { Popover, PopoverContent, PopoverTrigger } from './popover';
import { CalendarIcon, MapPin, Users, Plane, Hotel } from 'lucide-react';
import { format } from 'date-fns';
import { useLocation } from 'wouter';

interface InAppBookingModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  type: 'flights' | 'hotels';
  initialData?: {
    destination?: string;
    origin?: string;
    checkIn?: Date;
    checkOut?: Date;
    guests?: number;
  };
}

export function InAppBookingModal({ 
  open, 
  onOpenChange, 
  type, 
  initialData = {} 
}: InAppBookingModalProps) {
  const [, setLocation] = useLocation();
  const [searchData, setSearchData] = useState({
    origin: initialData.origin || '',
    destination: initialData.destination || '',
    checkIn: initialData.checkIn || new Date(),
    checkOut: initialData.checkOut || new Date(Date.now() + 24 * 60 * 60 * 1000),
    guests: initialData.guests || 1,
    class: 'economy'
  });

  // Update search data when initialData changes (for chat action payloads)
  React.useEffect(() => {
    setSearchData(prev => ({
      ...prev,
      origin: initialData.origin || prev.origin,
      destination: initialData.destination || prev.destination,
      checkIn: initialData.checkIn || prev.checkIn,
      checkOut: initialData.checkOut || prev.checkOut,
      guests: initialData.guests || prev.guests
    }));
  }, [initialData]);

  const handleQuickBook = () => {
    // Store the search data in localStorage for the booking page
    localStorage.setItem('quickBookingData', JSON.stringify({
      ...searchData,
      type
    }));
    
    // Navigate to the appropriate booking page
    if (type === 'flights') {
      setLocation('/flights');
    } else {
      setLocation('/hotels');
    }
    
    onOpenChange(false);
  };

  const handleDateSelect = (field: 'checkIn' | 'checkOut') => (date: Date | undefined) => {
    if (date) {
      setSearchData(prev => ({ ...prev, [field]: date }));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {type === 'flights' ? (
              <>
                <Plane className="h-5 w-5" />
                Quick Flight Search
              </>
            ) : (
              <>
                <Hotel className="h-5 w-5" />
                Quick Hotel Search
              </>
            )}
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4">
          {type === 'flights' && (
            <div className="space-y-2">
              <Label htmlFor="origin">From</Label>
              <div className="relative">
                <MapPin className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  id="origin"
                  placeholder="Departure city"
                  value={searchData.origin}
                  onChange={(e) => setSearchData(prev => ({ ...prev, origin: e.target.value }))}
                  className="pl-10"
                />
              </div>
            </div>
          )}
          
          <div className="space-y-2">
            <Label htmlFor="destination">
              {type === 'flights' ? 'To' : 'Destination'}
            </Label>
            <div className="relative">
              <MapPin className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                id="destination"
                placeholder={type === 'flights' ? 'Arrival city' : 'Hotel location'}
                value={searchData.destination}
                onChange={(e) => setSearchData(prev => ({ ...prev, destination: e.target.value }))}
                className="pl-10"
              />
            </div>
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>
                {type === 'flights' ? 'Departure' : 'Check-in'}
              </Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="w-full justify-start text-left font-normal">
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {format(searchData.checkIn, 'MMM dd')}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={searchData.checkIn}
                    onSelect={handleDateSelect('checkIn')}
                    disabled={(date) => date < new Date()}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>
            
            <div className="space-y-2">
              <Label>
                {type === 'flights' ? 'Return' : 'Check-out'}
              </Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="w-full justify-start text-left font-normal">
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {format(searchData.checkOut, 'MMM dd')}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={searchData.checkOut}
                    onSelect={handleDateSelect('checkOut')}
                    disabled={(date) => date <= searchData.checkIn}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="guests">
              {type === 'flights' ? 'Passengers' : 'Guests'}
            </Label>
            <div className="relative">
              <Users className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                id="guests"
                type="number"
                min="1"
                max="9"
                value={searchData.guests}
                onChange={(e) => setSearchData(prev => ({ ...prev, guests: parseInt(e.target.value) || 1 }))}
                className="pl-10"
              />
            </div>
          </div>
          
          <div className="flex gap-2 pt-4">
            <Button 
              variant="outline" 
              onClick={() => onOpenChange(false)}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button 
              onClick={handleQuickBook}
              className="flex-1"
              disabled={!searchData.destination || (type === 'flights' && !searchData.origin)}
            >
              Search {type === 'flights' ? 'Flights' : 'Hotels'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}