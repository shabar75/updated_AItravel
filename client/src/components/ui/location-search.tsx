// import React, { useState, useEffect } from 'react';
// import { useDebounce } from '@/hooks/use-debounce';
// import { Input } from '@/components/ui/input';
// import { 
//   Command,
//   CommandEmpty,
//   CommandGroup,
//   CommandInput,
//   CommandItem,
//   CommandList
// } from '@/components/ui/command';
// import {
//   Popover,
//   PopoverContent,
//   PopoverTrigger,
// } from '@/components/ui/popover';
// import { GlobeIcon, Loader2, MapPin, CheckIcon } from 'lucide-react';
// import axios from 'axios';

// interface Location {
//   id: string;
//   name: string;
//   country: string;
//   cityCode: string;
// }

// interface LocationSearchProps extends React.ComponentPropsWithoutRef<typeof Input> {
//   onLocationSelect: (location: string) => void;
//   initialValue?: string;
// }

// export function LocationSearch({ 
//   onLocationSelect,
//   initialValue = '',
//   className,
//   ...props
// }: LocationSearchProps) {
//   const [open, setOpen] = useState(false);
//   const [inputValue, setInputValue] = useState(initialValue);
//   const [locations, setLocations] = useState<Location[]>([]);
//   const [loading, setLoading] = useState(false);
  
//   // Pre-populated popular destinations
//   const popularDestinations: Location[] = [
//     { id: 'london', name: 'London', country: 'United Kingdom', cityCode: 'UK'},
//     { id: 'paris', name: 'Paris', country: 'France' , cityCode: 'PAR' },
//     { id: 'newyork', name: 'New York', country: 'United States', cityCode: 'NY' },
//     { id: 'tokyo', name: 'Tokyo', country: 'Japan' , cityCode: 'TYO' },
//     { id: 'bali', name: 'Bali', country: 'Indonesia', cityCode: 'Bali'  },
//     { id: 'rome', name: 'Rome', country: 'Italy', cityCode: 'ROM'  },
//   ];
  
//   // Debounce the search input to reduce API calls
//   const debouncedSearch = useDebounce(inputValue, 300);
  
//   // Function to search for locations
//   const searchLocations = async (query: string) => {
//     if (!query || query.length < 2) {
//       return popularDestinations;
//     }

//     try {
//       setLoading(true);
      
//       // In production, replace with an actual API call to a location/places service
//       // For demo, simulate API latency and return filtered popular destinations
//       await new Promise(resolve => setTimeout(resolve, 500));
      
//       // Simulate server response or API call (use a real API in production)
//       const filteredResults = popularDestinations.filter(loc => 
//         loc.name.toLowerCase().includes(query.toLowerCase()) || 
//         loc.country.toLowerCase().includes(query.toLowerCase())
//       );
      
//       // Add some additional simulated results for common searches
//       const additionalResults: Location[] = [];
//       const lowercaseQuery = query.toLowerCase();
      
//       if (lowercaseQuery.includes('new') && !lowercaseQuery.includes('york')) {
//         additionalResults.push({ id: 'neworleans', name: 'New Orleans', country: 'United States' });
//       }
      
//       if (lowercaseQuery.includes('san')) {
//         additionalResults.push({ id: 'sanfrancisco', name: 'San Francisco', country: 'United States' });
//         additionalResults.push({ id: 'sandiego', name: 'San Diego', country: 'United States' });
//       }
      
//       if (lowercaseQuery.includes('hong')) {
//         additionalResults.push({ id: 'hongkong', name: 'Hong Kong', country: 'China' });
//       }
      
//       if (lowercaseQuery.includes('bang')) {
//         additionalResults.push({ id: 'bangkok', name: 'Bangkok', country: 'Thailand' });
//       }
      
//       if (lowercaseQuery.includes('syd')) {
//         additionalResults.push({ id: 'sydney', name: 'Sydney', country: 'Australia' });
//       }
      
//       if (lowercaseQuery.includes('dub')) {
//         additionalResults.push({ id: 'dubai', name: 'Dubai', country: 'United Arab Emirates' });
//         additionalResults.push({ id: 'dublin', name: 'Dublin', country: 'Ireland' });
//       }

//       return [...filteredResults, ...additionalResults];
      
//     } catch (error) {
//       console.error('Error searching for locations:', error);
//       return popularDestinations;
//     } finally {
//       setLoading(false);
//     }
//   };
  
//   useEffect(() => {
//     const fetchLocations = async () => {
//       const results = await searchLocations(debouncedSearch);
//       setLocations(results);
//     };
    
//     fetchLocations();
//   }, [debouncedSearch]);
  
//   // Handle location selection
//   const handleLocationSelect = (location: Location) => {
//     setInputValue(`${location.name}, ${location.country}`);
//     onLocationSelect(`${location.name}, ${location.country}`);
//     setOpen(false);
//   };
  
//   return (
//     <Popover open={open} onOpenChange={setOpen}>
//       <PopoverTrigger asChild>
//         <div className="relative w-full">
//           <MapPin className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
//           <Input 
//             value={inputValue}
//             onChange={(e) => setInputValue(e.target.value)}
//             onFocus={() => setOpen(true)}
//             className="pl-9 pr-4"
//             placeholder="Search destinations..."
//             {...props}
//           />
//         </div>
//       </PopoverTrigger>
//       <PopoverContent className="p-0 w-full" align="start">
//         <Command>
//           <CommandInput 
//             placeholder="Search destinations..."
//             value={inputValue}
//             onValueChange={setInputValue}
//             className="border-none focus:ring-0"
//           />
//           <CommandList>
//             {loading && (
//               <div className="flex items-center justify-center py-6">
//                 <Loader2 className="h-6 w-6 animate-spin text-primary/70" />
//               </div>
//             )}
            
//             {!loading && locations.length === 0 && (
//               <CommandEmpty>No locations found</CommandEmpty>
//             )}
            
//             {!loading && locations.length > 0 && (
//               <CommandGroup>
//                 {locations.map((location) => (
//                   <CommandItem
//                     key={location.id}
//                     onSelect={() => handleLocationSelect(location)}
//                     className="flex items-center gap-2 px-4 py-2"
//                   >
//                     <div className="flex h-7 w-7 items-center justify-center rounded-full border">
//                       <GlobeIcon className="h-3.5 w-3.5 text-primary/70" />
//                     </div>
//                     <div className="flex flex-col">
//                       <span className="text-sm font-medium">{location.name}</span>
//                       <span className="text-xs text-muted-foreground">{location.country}</span>
//                     </div>
//                     {inputValue === `${location.name}, ${location.country}` && (
//                       <CheckIcon className="ml-auto h-4 w-4 text-primary" />
//                     )}
//                   </CommandItem>
//                 ))}
//               </CommandGroup>
//             )}
//           </CommandList>
//         </Command>
//       </PopoverContent>
//     </Popover>
//   );
// }

import { useState, useEffect, useRef } from 'react';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandGroup, CommandItem, CommandList } from '@/components/ui/command';
import { Search } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface Location {
  id: string;
  name: string;
  country: string;
  cityCode: string;
}

interface LocationSearchProps extends React.ComponentPropsWithoutRef<typeof Input> {
  onLocationSelect: (location: Location | null) => void;
  initialValue?: string;
}

export const LocationSearch = ({ className, onLocationSelect, initialValue = '', ...props }: LocationSearchProps) => {
  const [inputValue, setInputValue] = useState(initialValue);
  const [open, setOpen] = useState(false);
  const [locations, setLocations] = useState<Location[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  // Search from comprehensive global destination list
  useEffect(() => {
    const fetchLocations = async () => {
      try {
        if (!inputValue || inputValue.length < 2) {
          // Show popular destinations when no search term
          const popularLocations: Location[] = [
            { id: 'london', name: 'London', country: 'United Kingdom', cityCode: 'LON' },
            { id: 'paris', name: 'Paris', country: 'France', cityCode: 'PAR' },
            { id: 'newyork', name: 'New York', country: 'United States', cityCode: 'NYC' },
            { id: 'tokyo', name: 'Tokyo', country: 'Japan', cityCode: 'TYO' },
            { id: 'dubai', name: 'Dubai', country: 'United Arab Emirates', cityCode: 'DXB' },
            { id: 'sydney', name: 'Sydney', country: 'Australia', cityCode: 'SYD' },
            { id: 'bangkok', name: 'Bangkok', country: 'Thailand', cityCode: 'BKK' },
            { id: 'istanbul', name: 'Istanbul', country: 'Turkey', cityCode: 'IST' },
            { id: 'singapore', name: 'Singapore', country: 'Singapore', cityCode: 'SIN' },
            { id: 'capetown', name: 'Cape Town', country: 'South Africa', cityCode: 'CPT' },
            { id: 'rome', name: 'Rome', country: 'Italy', cityCode: 'ROM' },
            { id: 'barcelona', name: 'Barcelona', country: 'Spain', cityCode: 'BCN' },
            { id: 'amsterdam', name: 'Amsterdam', country: 'Netherlands', cityCode: 'AMS' },
            { id: 'mumbai', name: 'Mumbai', country: 'India', cityCode: 'BOM' },
            { id: 'delhi', name: 'New Delhi', country: 'India', cityCode: 'DEL' },
          ];
          setLocations(popularLocations);
          return;
        }

        // Search through comprehensive country and city list
        const response = await fetch(`/api/destinations/search?q=${encodeURIComponent(inputValue)}`);
        if (response.ok) {
          const data = await response.json();
          setLocations(data.slice(0, 20)); // Limit to 20 results for performance
        } else {
          // Fallback to client-side filtering of expanded destinations
          const allDestinations: Location[] = [
            // Major world cities
            { id: 'london', name: 'London', country: 'United Kingdom', cityCode: 'LON' },
            { id: 'paris', name: 'Paris', country: 'France', cityCode: 'PAR' },
            { id: 'newyork', name: 'New York', country: 'United States', cityCode: 'NYC' },
            { id: 'tokyo', name: 'Tokyo', country: 'Japan', cityCode: 'TYO' },
            { id: 'dubai', name: 'Dubai', country: 'United Arab Emirates', cityCode: 'DXB' },
            { id: 'sydney', name: 'Sydney', country: 'Australia', cityCode: 'SYD' },
            { id: 'bangkok', name: 'Bangkok', country: 'Thailand', cityCode: 'BKK' },
            { id: 'istanbul', name: 'Istanbul', country: 'Turkey', cityCode: 'IST' },
            { id: 'singapore', name: 'Singapore', country: 'Singapore', cityCode: 'SIN' },
            { id: 'capetown', name: 'Cape Town', country: 'South Africa', cityCode: 'CPT' },
            { id: 'rome', name: 'Rome', country: 'Italy', cityCode: 'ROM' },
            { id: 'barcelona', name: 'Barcelona', country: 'Spain', cityCode: 'BCN' },
            { id: 'amsterdam', name: 'Amsterdam', country: 'Netherlands', cityCode: 'AMS' },
            { id: 'mumbai', name: 'Mumbai', country: 'India', cityCode: 'BOM' },
            { id: 'delhi', name: 'New Delhi', country: 'India', cityCode: 'DEL' },
            { id: 'beijing', name: 'Beijing', country: 'China', cityCode: 'PEK' },
            { id: 'shanghai', name: 'Shanghai', country: 'China', cityCode: 'SHA' },
            { id: 'seoul', name: 'Seoul', country: 'South Korea', cityCode: 'SEL' },
            { id: 'hongkong', name: 'Hong Kong', country: 'China', cityCode: 'HKG' },
            { id: 'losangeles', name: 'Los Angeles', country: 'United States', cityCode: 'LAX' },
            { id: 'sanfrancisco', name: 'San Francisco', country: 'United States', cityCode: 'SFO' },
            { id: 'miami', name: 'Miami', country: 'United States', cityCode: 'MIA' },
            { id: 'chicago', name: 'Chicago', country: 'United States', cityCode: 'CHI' },
            { id: 'toronto', name: 'Toronto', country: 'Canada', cityCode: 'YYZ' },
            { id: 'vancouver', name: 'Vancouver', country: 'Canada', cityCode: 'YVR' },
            { id: 'montreal', name: 'Montreal', country: 'Canada', cityCode: 'YUL' },
            { id: 'berlin', name: 'Berlin', country: 'Germany', cityCode: 'BER' },
            { id: 'munich', name: 'Munich', country: 'Germany', cityCode: 'MUC' },
            { id: 'vienna', name: 'Vienna', country: 'Austria', cityCode: 'VIE' },
            { id: 'zurich', name: 'Zurich', country: 'Switzerland', cityCode: 'ZUR' },
            { id: 'stockholm', name: 'Stockholm', country: 'Sweden', cityCode: 'ARN' },
            { id: 'oslo', name: 'Oslo', country: 'Norway', cityCode: 'OSL' },
            { id: 'copenhagen', name: 'Copenhagen', country: 'Denmark', cityCode: 'CPH' },
            { id: 'helsinki', name: 'Helsinki', country: 'Finland', cityCode: 'HEL' },
            { id: 'moscow', name: 'Moscow', country: 'Russia', cityCode: 'SVO' },
            { id: 'saopaulo', name: 'São Paulo', country: 'Brazil', cityCode: 'SAO' },
            { id: 'riodejaneiro', name: 'Rio de Janeiro', country: 'Brazil', cityCode: 'GIG' },
            { id: 'buenosaires', name: 'Buenos Aires', country: 'Argentina', cityCode: 'EZE' },
            { id: 'lima', name: 'Lima', country: 'Peru', cityCode: 'LIM' },
            { id: 'bogota', name: 'Bogotá', country: 'Colombia', cityCode: 'BOG' },
            { id: 'mexicocity', name: 'Mexico City', country: 'Mexico', cityCode: 'MEX' },
            { id: 'cairo', name: 'Cairo', country: 'Egypt', cityCode: 'CAI' },
            { id: 'casablanca', name: 'Casablanca', country: 'Morocco', cityCode: 'CMN' },
            { id: 'lagos', name: 'Lagos', country: 'Nigeria', cityCode: 'LOS' },
            { id: 'nairobi', name: 'Nairobi', country: 'Kenya', cityCode: 'NBO' },
            { id: 'johannesburg', name: 'Johannesburg', country: 'South Africa', cityCode: 'JNB' },
            { id: 'melbourne', name: 'Melbourne', country: 'Australia', cityCode: 'MEL' },
            { id: 'perth', name: 'Perth', country: 'Australia', cityCode: 'PER' },
            { id: 'auckland', name: 'Auckland', country: 'New Zealand', cityCode: 'AKL' },
            { id: 'wellington', name: 'Wellington', country: 'New Zealand', cityCode: 'WLG' },
            { id: 'kualalumpur', name: 'Kuala Lumpur', country: 'Malaysia', cityCode: 'KUL' },
            { id: 'jakarta', name: 'Jakarta', country: 'Indonesia', cityCode: 'CGK' },
            { id: 'manila', name: 'Manila', country: 'Philippines', cityCode: 'MNL' },
            { id: 'hochiminh', name: 'Ho Chi Minh City', country: 'Vietnam', cityCode: 'SGN' },
            { id: 'hanoi', name: 'Hanoi', country: 'Vietnam', cityCode: 'HAN' },
            { id: 'colombo', name: 'Colombo', country: 'Sri Lanka', cityCode: 'CMB' },
            { id: 'dhaka', name: 'Dhaka', country: 'Bangladesh', cityCode: 'DAC' },
            { id: 'karachi', name: 'Karachi', country: 'Pakistan', cityCode: 'KHI' },
            { id: 'lahore', name: 'Lahore', country: 'Pakistan', cityCode: 'LHE' },
            { id: 'tehran', name: 'Tehran', country: 'Iran', cityCode: 'IKA' },
            { id: 'riyadh', name: 'Riyadh', country: 'Saudi Arabia', cityCode: 'RUH' },
            { id: 'jeddah', name: 'Jeddah', country: 'Saudi Arabia', cityCode: 'JED' },
            { id: 'doha', name: 'Doha', country: 'Qatar', cityCode: 'DOH' },
            { id: 'abudhabi', name: 'Abu Dhabi', country: 'United Arab Emirates', cityCode: 'AUH' },
            { id: 'muscat', name: 'Muscat', country: 'Oman', cityCode: 'MCT' },
            { id: 'kuwait', name: 'Kuwait City', country: 'Kuwait', cityCode: 'KWI' },
            { id: 'manama', name: 'Manama', country: 'Bahrain', cityCode: 'BAH' },
            { id: 'lisbon', name: 'Lisbon', country: 'Portugal', cityCode: 'LIS' },
            { id: 'madrid', name: 'Madrid', country: 'Spain', cityCode: 'MAD' },
            { id: 'milan', name: 'Milan', country: 'Italy', cityCode: 'MXP' },
            { id: 'venice', name: 'Venice', country: 'Italy', cityCode: 'VCE' },
            { id: 'florence', name: 'Florence', country: 'Italy', cityCode: 'FLR' },
            { id: 'athens', name: 'Athens', country: 'Greece', cityCode: 'ATH' },
            { id: 'santorini', name: 'Santorini', country: 'Greece', cityCode: 'JTR' },
            { id: 'mykonos', name: 'Mykonos', country: 'Greece', cityCode: 'JMK' },
            { id: 'budapest', name: 'Budapest', country: 'Hungary', cityCode: 'BUD' },
            { id: 'prague', name: 'Prague', country: 'Czech Republic', cityCode: 'PRG' },
            { id: 'warsaw', name: 'Warsaw', country: 'Poland', cityCode: 'WAW' },
            { id: 'krakow', name: 'Krakow', country: 'Poland', cityCode: 'KRK' },
            { id: 'bucharest', name: 'Bucharest', country: 'Romania', cityCode: 'OTP' },
            { id: 'sofia', name: 'Sofia', country: 'Bulgaria', cityCode: 'SOF' },
            { id: 'belgrade', name: 'Belgrade', country: 'Serbia', cityCode: 'BEG' },
            { id: 'zagreb', name: 'Zagreb', country: 'Croatia', cityCode: 'ZAG' },
            { id: 'dubrovnik', name: 'Dubrovnik', country: 'Croatia', cityCode: 'DBV' },
            { id: 'ljubljana', name: 'Ljubljana', country: 'Slovenia', cityCode: 'LJU' },
            { id: 'bratislava', name: 'Bratislava', country: 'Slovakia', cityCode: 'BTS' },
            { id: 'vilnius', name: 'Vilnius', country: 'Lithuania', cityCode: 'VNO' },
            { id: 'riga', name: 'Riga', country: 'Latvia', cityCode: 'RIX' },
            { id: 'tallinn', name: 'Tallinn', country: 'Estonia', cityCode: 'TLL' },
            { id: 'reykjavik', name: 'Reykjavik', country: 'Iceland', cityCode: 'KEF' },
            { id: 'dublin', name: 'Dublin', country: 'Ireland', cityCode: 'DUB' },
            { id: 'edinburgh', name: 'Edinburgh', country: 'United Kingdom', cityCode: 'EDI' },
            { id: 'manchester', name: 'Manchester', country: 'United Kingdom', cityCode: 'MAN' },
            { id: 'birmingham', name: 'Birmingham', country: 'United Kingdom', cityCode: 'BHX' },
            { id: 'glasgow', name: 'Glasgow', country: 'United Kingdom', cityCode: 'GLA' },
            { id: 'lyon', name: 'Lyon', country: 'France', cityCode: 'LYS' },
            { id: 'marseille', name: 'Marseille', country: 'France', cityCode: 'MRS' },
            { id: 'nice', name: 'Nice', country: 'France', cityCode: 'NCE' },
            { id: 'bordeaux', name: 'Bordeaux', country: 'France', cityCode: 'BOD' },
            { id: 'strasbourg', name: 'Strasbourg', country: 'France', cityCode: 'SXB' },
            { id: 'toulouse', name: 'Toulouse', country: 'France', cityCode: 'TLS' },
            { id: 'hamburg', name: 'Hamburg', country: 'Germany', cityCode: 'HAM' },
            { id: 'cologne', name: 'Cologne', country: 'Germany', cityCode: 'CGN' },
            { id: 'frankfurt', name: 'Frankfurt', country: 'Germany', cityCode: 'FRA' },
            { id: 'dusseldorf', name: 'Düsseldorf', country: 'Germany', cityCode: 'DUS' },
            { id: 'stuttgart', name: 'Stuttgart', country: 'Germany', cityCode: 'STR' },
            { id: 'dresden', name: 'Dresden', country: 'Germany', cityCode: 'DRS' },
            { id: 'leipzig', name: 'Leipzig', country: 'Germany', cityCode: 'LEJ' },
            { id: 'hannover', name: 'Hannover', country: 'Germany', cityCode: 'HAJ' },
            { id: 'nuremberg', name: 'Nuremberg', country: 'Germany', cityCode: 'NUE' },
            { id: 'bremen', name: 'Bremen', country: 'Germany', cityCode: 'BRE' }
          ];
          
          const filtered = allDestinations.filter(loc =>
            loc.name.toLowerCase().includes(inputValue.toLowerCase()) ||
            loc.country.toLowerCase().includes(inputValue.toLowerCase())
          );
          setLocations(filtered.slice(0, 20)); // Limit to 20 results
        }
      } catch (error) {
        console.error('Error fetching locations:', error);
        setLocations([]);
      }
    };

    if (open && inputValue) {
      fetchLocations();
    } else {
      setLocations([]);
    }
  }, [inputValue, open]);

  const handleLocationSelect = (location: Location) => {
    setInputValue(`${location.name}, ${location.country}`);
    onLocationSelect(location);
    setOpen(false);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInputValue(e.target.value);
    setOpen(true);
    if (!e.target.value) {
      onLocationSelect(null);
    }
  };

  return (
    <div className="relative">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              ref={inputRef}
              value={inputValue}
              onChange={handleInputChange}
              placeholder="Search for a destination..."
              className={cn('pl-10', className)}
              {...props}
            />
          </div>
        </PopoverTrigger>
        <PopoverContent className="w-[300px] p-0" align="start">
          <Command>
            <CommandList>
              <CommandGroup>
                {locations.length > 0 ? (
                  locations.map(location => (
                    <CommandItem
                      key={location.id}
                      onSelect={() => handleLocationSelect(location)}
                      className="cursor-pointer"
                    >
                      {location.name}, {location.country} ({location.cityCode})
                    </CommandItem>
                  ))
                ) : (
                  <CommandItem disabled>No results found</CommandItem>
                )}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
};