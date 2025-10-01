import { FlightBooking, HotelBooking, RideBooking, DiningBooking, TravelMemory } from "./schema";
import { Briefcase, Coffee, Wifi, Power, Monitor } from "lucide-react";
import { Seat } from "@/components/ui/seat-map";

const cities = {
  "SFO": "San Francisco",
  "NYC": "New York",
  "LAX": "Los Angeles",
  "LHR": "London",
  "CDG": "Paris",
  "DXB": "Dubai",
  "SIN": "Singapore",
  "MIA": "Miami",
  "DEL": "Delhi",
  "BOM": "Mumbai",
  "MAA": "Chennai",
  "BLR": "Bangalore",
  "CCU": "Kolkata",
  "HYD": "Hyderabad",
  "SXR": "Srinagar",
  "GOI": "Goa",
  "ORD": "Chicago"
};

const airlines = ["Air India", "IndiGo", "SpiceJet", "Vistara", "Emirates", "Qatar Airways", "American Airlines", "United Airlines", "Delta Air Lines", "British Airways"];
const amenities = [
  { icon: Briefcase, label: "Carry-on bag included" },
  { icon: Coffee, label: "Meal included" },
  { icon: Wifi, label: "Wi-Fi available" },
  { icon: Power, label: "Power outlets" },
  { icon: Monitor, label: "Entertainment" }
];

// Define TypeScript interface for city codes
interface CityCodes {
  [key: string]: string;
}

// Cast cities object to the interface with string index signature
const cityCodes = cities as CityCodes;

// This function is used as a fallback when real API data is unavailable
export function generateSampleFlights(origin: string, destination: string, date: string, count: number = 10): any[] {
  const flights = [];
  const departureDate = new Date(date);
  
  // Get city names from codes if available
  const originAirport = cityCodes[origin] ? `${origin} Airport` : `${origin} International Airport`;
  const originCity = cityCodes[origin] || origin;
  const destinationAirport = cityCodes[destination] ? `${destination} Airport` : `${destination} International Airport`;
  const destinationCity = cityCodes[destination] || destination;
  
  // Base distance calculation (for pricing)
  const basePrice = 75 + (Math.random() * 150);

  
  for (let i = 0; i < count; i++) {
    // Create different departure times throughout the day
    const depHour = 6 + Math.floor(i * 1.5) % 17; // Flights between 6 AM and 11 PM
    const depMin = Math.floor(Math.random() * 12) * 5; // 5 minute intervals
    
    const depTime = new Date(departureDate);
    depTime.setHours(depHour, depMin);
    
    // Flight duration - 1 to 4 hours depending on i (to get variety)
    const durationHours = Math.max(1, Math.min(4, 1 + (i % 4)));
    const durationMinutes = Math.floor(Math.random() * 12) * 5;
    const totalDurationMins = (durationHours * 60) + durationMinutes;
    
    // Calculate arrival time
    const arrTime = new Date(depTime.getTime() + totalDurationMins * 60000);
    
    // Create stops (most flights direct, some with stops)
    const stops = i % 5 === 0 ? 1 : (i % 8 === 0 ? 2 : 0);
    
    // Generate price (more direct = more expensive)
    const price = basePrice * (1.0 + ((4 - stops) * 0.2)) * (1.0 + ((durationHours < 2) ? 0.1 : 0));
    
    // Random set of amenities
    const flightAmenities: string[] = [];
    amenities.forEach(amenity => {
      if (Math.random() > 0.5) {
        flightAmenities.push(amenity.label);
      }
    });
    
    // Flight number
    const airline = airlines[i % airlines.length];
    const airlinePrefix = airline.substring(0, 2).toUpperCase();
    const flightNum = 1000 + Math.floor(Math.random() * 9000);
    
    flights.push({
      id: `flight-${airlinePrefix}${flightNum}-${depTime.toISOString().split('T')[0]}`,
      airline: airline,
      flightNumber: `${airlinePrefix}${flightNum}`,
      from: origin,
      to: destination,
      departureAirport: originAirport,
      arrivalAirport: destinationAirport,
        // ✅ Add city names here
      departureCity: origin,
      arrivalCity: destination,
      
      departure: depTime.toISOString(),
      arrival: arrTime.toISOString(),
      duration: `${durationHours}h ${durationMinutes}m`,
      price: Math.round(price).toFixed(2),
      class: i % 4 === 0 ? 'Business' : 'Economy',
      amenities: flightAmenities,
      stops: stops,
      status: 'scheduled'
    });
  }
  
  return flights;
}

//generating sample vendors for the flight selected
export function generateSampleVendors(flightId: string, count: number = 10): { id: string; name: string; price: number; bookingUrl: string; rating: number }[] {
  const vendors = [];
  const basePrice = 250 + (Math.random() * 100); // Base price range between $250 and $350

  for (let i = 0; i < count; i++) {
    // Generate a unique vendor name with a random suffix
    const vendorBaseNames = ["Goibibo", "Cleartrip", "BudgetTicket", "Tripify", "Yatra", "MakeMyTrip", "Expedia", "Skyscanner", "Kayak", "Travelocity"];
    const vendorName = vendorBaseNames[i % vendorBaseNames.length];
    const vendorSuffix = Math.floor(Math.random() * 100).toString().padStart(2, '0');
    const fullVendorName = `${vendorName}${i < vendorBaseNames.length ? '' : `-${vendorSuffix}`}`;

    // Generate price with slight variation based on index (simulating different offers)
    const priceVariation = 1 + ((i % 5) * 0.05); // 0% to 20% variation
    const price = Math.round(basePrice * priceVariation).toFixed(2);

    // Generate a unique ID for each vendor
    const vendorId = `${fullVendorName.toLowerCase().replace(/ /g, '-')}-${flightId}`;

    // Generate a booking URL with the flightId
    const domain = fullVendorName.toLowerCase().replace(/ /g, '');
    const bookingUrl = `https://www.${domain}.com/flight/${flightId}`;

    // Generate a rating between 3.5 and 4.5 with 0.1 increments
    const ratingBase = 3.5 + (Math.floor(i / 2) * 0.1);
    const ratingVariation = Math.random() * 0.1;
    const rating = Number((ratingBase + ratingVariation).toFixed(1));

    vendors.push({
      id: vendorId,
      name: fullVendorName,
      price: Number(price),
      bookingUrl: bookingUrl,
      rating: rating,
    });
  }

  // Sort vendors by price in ascending order
  return vendors.sort((a, b) => a.price - b.price);
}


export function generateHotels(count: number): HotelBooking[] {
  return Array(count).fill(null).map(() => {
    const checkIn = generateFutureDate();
    const checkOut = new Date(checkIn);
    checkOut.setDate(checkOut.getDate() + Math.floor(Math.random() * 5) + 1);
    const currentDate = new Date();

    return {
      id: generateId(),
      name: randomFromArray(hotelNames),
      location: randomFromArray(Object.values(cities)),
      checkIn: checkIn.toISOString(),
      checkOut: checkOut.toISOString(),
      price: randomPrice(100, 1000),
      rating: Math.floor(Math.random() * 2) + 3,
      image: `https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&q=80&w=1470`,
      isFavorite: Math.random() > 0.7, // 30% chance of being favorited
      roomsAvailable: Math.floor(Math.random() * 10) + 1, // 1-10 rooms available
      lastUpdated: currentDate.toISOString(), // Current timestamp
      amenities: ['WiFi', 'Breakfast', 'Pool', 'Fitness Center'].filter(() => Math.random() > 0.3) // Random amenities
    };
  });
}

export function generateRides(count: number): RideBooking[] {
  const rideStatuses: Array<'pending' | 'accepted' | 'arriving' | 'in_progress' | 'completed' | 'cancelled'> = ['pending', 'accepted', 'arriving', 'in_progress', 'completed', 'cancelled'];
  
  return Array(count).fill(null).map(() => {
    const from = randomFromArray(Object.values(cities));
    const to = randomFromArray(Object.values(cities).filter(c => c !== from));
    const pickupTime = generateFutureDate(0, 7).toISOString(); // Next 7 days
    const status = randomFromArray(rideStatuses);

    return {
      id: generateId(),
      type: randomFromArray(rideTypes),
      from,
      to,
      price: randomPrice(20, 200),
      driver: `Driver ${Math.floor(Math.random() * 100)}`,
      pickupTime,
      status,
      currentLocation: {
        lat: 40.7128 + (Math.random() - 0.5) * 0.1,
        lng: -74.0060 + (Math.random() - 0.5) * 0.1
      },
      estimatedArrival: status === 'arriving' ? new Date(Date.now() + 5 * 60 * 1000).toISOString() : undefined,
      trackingId: `RIDE-${Math.random().toString(36).substring(2, 10).toUpperCase()}`
    };
  });
}

export function generateDining(count: number): DiningBooking[] {
  const locations = [
    "Downtown", "Waterfront", "Uptown", "Historic District", 
    "Arts District", "Financial District", "Chinatown", 
    "Little Italy", "West End", "Harbor View"
  ];
  
  const restaurantImages = [
    "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&q=80&w=2070",
    "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&q=80&w=2070",
    "https://images.unsplash.com/photo-1559925393-0761761e60c4?auto=format&fit=crop&q=80&w=2070",
    "https://images.unsplash.com/photo-1552566626-52f8b828add9?auto=format&fit=crop&q=80&w=2070",
    "https://images.unsplash.com/photo-1544148103-0773bf10d330?auto=format&fit=crop&q=80&w=2070",
    "https://images.unsplash.com/photo-1616645500309-4c67a49eb978?auto=format&fit=crop&q=80&w=2070",
    "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&q=80&w=2070",
    "https://images.unsplash.com/photo-1466978913421-dad2ebd01d17?auto=format&fit=crop&q=80&w=2070"
  ];
  
  return Array(count).fill(null).map(() => {
    const reservationDate = generateFutureDate(0, 14); // Next 2 weeks
    const hour = Math.floor(Math.random() * 12) + 1;
    const meridian = Math.random() > 0.5 ? 'AM' : 'PM';
    const time = `${hour}:00 ${meridian}`;
    
    // Generate a random rating between 3.5 and 5.0
    const rating = (Math.floor(Math.random() * 15) + 35) / 10;
    
    return {
      id: generateId(),
      restaurant: randomFromArray(restaurants),
      cuisine: randomFromArray(cuisines),
      date: reservationDate.toISOString(),
      time,
      guests: Math.floor(Math.random() * 6) + 1,
      price: randomPrice(50, 300),
      rating,
      location: randomFromArray(locations),
      image: randomFromArray(restaurantImages),
      reservationTime: reservationDate.toISOString()
    };
  });
}

export function generateTravelMemories(count: number): TravelMemory[] {
  const locations = [
    {
      city: "Paris",
      country: "France",
      tags: ["culture", "food", "architecture"],
      image: "https://images.unsplash.com/photo-1499856871958-5b9627545d1a?auto=format&fit=crop&q=80&w=2070"
    },
    {
      city: "Kyoto",
      country: "Japan",
      tags: ["culture", "temples", "nature"],
      image: "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&q=80&w=2070"
    },
    {
      city: "Santorini",
      country: "Greece",
      tags: ["beach", "relaxation", "sunset"],
      image: "https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?auto=format&fit=crop&q=80&w=2070"
    },
    {
      city: "New York",
      country: "USA",
      tags: ["city", "food", "shopping"],
      image: "https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?auto=format&fit=crop&q=80&w=2070"
    },
    {
      city: "Bali",
      country: "Indonesia",
      tags: ["adventure", "nature", "beach"],
      image: "https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&q=80&w=2070"
    },
    {
      city: "Venice",
      country: "Italy",
      tags: ["romance", "culture", "architecture"],
      image: "https://images.unsplash.com/photo-1514890547357-a9ee288728e0?auto=format&fit=crop&q=80&w=2070"
    },
    {
      city: "Cape Town",
      country: "South Africa",
      tags: ["nature", "adventure", "wine"],
      image: "https://images.unsplash.com/photo-1580060839134-75a5edca2e99?auto=format&fit=crop&q=80&w=2070"
    },
    {
      city: "Dubai",
      country: "UAE",
      tags: ["luxury", "shopping", "desert"],
      image: "https://images.unsplash.com/photo-1512453979798-5ea266f8880c?auto=format&fit=crop&q=80&w=2070"
    }
  ];

  const descriptions = [
    "An unforgettable journey through the heart of {city}, where every corner told a story of its rich heritage and vibrant present.",
    "Exploring the hidden gems of {city} revealed a tapestry of cultural wonders and breathtaking moments.",
    "From sunrise to sunset, {city} captivated us with its unique blend of tradition and modernity.",
    "Our adventure in {city} was filled with unexpected discoveries and magical moments that will stay with us forever.",
    "The streets of {city} came alive with local flavors, friendly faces, and unforgettable experiences."
  ];

  return Array(count).fill(null).map((_, index) => {
    const location = locations[index % locations.length];
    const { city, country, tags, image } = location;
    const description = descriptions[index % descriptions.length].replace("{city}", city);

    // Generate a date within the last 3 years
    const date = new Date();
    date.setFullYear(date.getFullYear() - Math.floor(Math.random() * 3));
    date.setMonth(Math.floor(Math.random() * 12));
    date.setDate(Math.floor(Math.random() * 28) + 1);

    return {
      id: (index + 1).toString(),
      title: `Discovering ${city}`,
      location: `${city}, ${country}`,
      date: date.toISOString(),
      description,
      imageUrl: image,
      tags: [...tags],
      animation: {
        type: "fade",
        duration: 0.5,
      },
    };
  });
}

export interface MockLocalEvent {
  name: string;
  type: 'sport' | 'cultural' | 'entertainment';
  date: string;
  venue: string;
  description: string;
  ticketPrice?: number;
  category: string;
}

export function generateLocalEvents(city: string): MockLocalEvent[] {
  const events: MockLocalEvent[] = [
    {
      name: "Local Soccer Championship",
      type: "sport",
      date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(), // 7 days from now
      venue: `${city} Stadium`,
      description: "Annual soccer championship featuring local teams competing for the city title.",
      ticketPrice: 45,
      category: "Sports"
    },
    {
      name: "Cultural Festival",
      type: "cultural",
      date: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(), // 14 days from now
      venue: `${city} Convention Center`,
      description: "A celebration of local arts, music, and traditional performances.",
      ticketPrice: 25,
      category: "Arts & Culture"
    },
    {
      name: "Food & Wine Festival",
      type: "entertainment",
      date: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(), // 5 days from now
      venue: `${city} Square`,
      description: "Taste local cuisine and wine from the region's best restaurants and wineries.",
      ticketPrice: 35,
      category: "Food"
    }
  ];

  return events;
}

export function generateProactiveSuggestions(count: number = 3) {
  const destinations = [
    {
      city: "Barcelona",
      reason: "Upcoming major soccer tournament and cultural festivals",
      timing: "Next month",
      weather: "Sunny, perfect for outdoor events",
      budget: 2500
    },
    {
      city: "Tokyo",
      reason: "Cherry blossom season and traditional festivals",
      timing: "Spring 2025",
      weather: "Mild and pleasant",
      budget: 3500
    },
    {
      city: "New York",
      reason: "Broadway season and major sports events",
      timing: "Fall 2024",
      weather: "Cool and comfortable",
      budget: 3000
    }
  ];

  return destinations.slice(0, count).map(dest => ({
    destination: dest.city,
    reason: dest.reason,
    timing: dest.timing,
    confidence: 0.85 + Math.random() * 0.1,
    estimatedBudget: dest.budget,
    activities: ["Sightseeing", "Local Events", "Cultural Tours", "Sports"],
    weatherPrediction: dest.weather,
    localEvents: generateLocalEvents(dest.city),
    popularAttractions: ["Famous Landmark", "Historic Site", "Local Market"],
    seasonalHighlights: ["Special Festival", "Seasonal Activity", "Local Tradition"],
    eventHighlight: {
      name: generateLocalEvents(dest.city)[0].name,
      date: generateLocalEvents(dest.city)[0].date,
      type: generateLocalEvents(dest.city)[0].type,
      description: generateLocalEvents(dest.city)[0].description,
      significance: "Major seasonal event"
    }
  }));
}

let idCounter = 0;
function generateId(): string {
  idCounter += 1;
  return idCounter.toString();
}

function randomFromArray<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomPrice(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min) + min);
}

function generateFutureDate(minDays: number = 1, maxDays: number = 30): Date {
  const date = new Date();
  const daysToAdd = Math.floor(Math.random() * (maxDays - minDays + 1)) + minDays;
  date.setDate(date.getDate() + daysToAdd);
  return date;
}

const hotelNames = ["Grand Hotel", "Luxury Suites", "City View Inn", "Ocean Resort"];
const rideTypes = ["Economy", "Premium", "SUV", "Luxury"];
const restaurants = [
  "Le Bistro", 
  "Sushi Master", 
  "Spice Garden", 
  "The Steakhouse", 
  "Pasta Palace",
  "Golden Dragon",
  "Taco Fiesta",
  "Thai Orchid",
  "Mediterranean Breeze",
  "Seafood Harbor",
  "Urban BBQ",
  "Green Vegetarian Cafe"
];

const cuisines = [
  "French", 
  "Japanese", 
  "Indian", 
  "American", 
  "Italian",
  "Chinese",
  "Mexican", 
  "Thai",
  "Mediterranean",
  "Seafood",
  "BBQ",
  "Vegetarian"
];