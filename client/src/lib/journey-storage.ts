/**
 * Utility functions for managing journey planner data in sessionStorage
 */

export interface JourneyPlan {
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

/**
 * Retrieves journey plan data from sessionStorage
 * @returns JourneyPlan object or null if not found or invalid
 */
export function getJourneyPlan(): JourneyPlan | null {
  try {
    const storedData = sessionStorage.getItem('journeyPlan');
    if (!storedData) {
      return null;
    }

    const parsedData = JSON.parse(storedData);
    
    // Convert date strings back to Date objects
    if (parsedData.dates) {
      if (parsedData.dates.departure) {
        parsedData.dates.departure = new Date(parsedData.dates.departure);
      }
      if (parsedData.dates.return) {
        parsedData.dates.return = new Date(parsedData.dates.return);
      }
    }

    return parsedData as JourneyPlan;
  } catch (error) {
    console.warn('Failed to parse journey plan from sessionStorage:', error);
    return null;
  }
}

/**
 * Saves journey plan data to sessionStorage
 * @param journeyPlan - The journey plan data to store
 */
export function setJourneyPlan(journeyPlan: JourneyPlan): void {
  try {
    sessionStorage.setItem('journeyPlan', JSON.stringify(journeyPlan));
  } catch (error) {
    console.warn('Failed to save journey plan to sessionStorage:', error);
  }
}

/**
 * Clears journey plan data from sessionStorage
 */
export function clearJourneyPlan(): void {
  try {
    sessionStorage.removeItem('journeyPlan');
  } catch (error) {
    console.warn('Failed to clear journey plan from sessionStorage:', error);
  }
}

/**
 * Checks if journey plan data exists in sessionStorage
 * @returns boolean indicating if journey plan data exists
 */
export function hasJourneyPlan(): boolean {
  return sessionStorage.getItem('journeyPlan') !== null;
}

/**
 * Gets flight-specific data from journey plan
 */
export function getFlightSearchData() {
  const plan = getJourneyPlan();
  if (!plan) return null;

  return {
    destination: plan.destination,
    departureDate: plan.dates.departure,
    returnDate: plan.dates.return,
    passengers: plan.passengers.adults.toString(),
    cabinClass: plan.preferences.flightClass,
    tripType: plan.dates.return ? 'round-trip' : 'one-way',
    children: plan.passengers.children,
    infants: plan.passengers.infants
  };
}

/**
 * Gets hotel-specific data from journey plan
 */
export function getHotelSearchData() {
  const plan = getJourneyPlan();
  if (!plan) return null;

  return {
    location: plan.destination,
    checkInDate: plan.dates.departure,
    checkOutDate: plan.dates.return,
    rooms: plan.rooms.toString(),
    adults: plan.passengers.adults.toString(),
    children: plan.passengers.children.toString(),
    stars: plan.preferences.hotelRating
  };
}

/**
 * Gets ride-specific data from journey plan  
 */
export function getRideSearchData() {
  const plan = getJourneyPlan();
  if (!plan) return null;

  return {
    destination: plan.destination,
    date: plan.dates.departure,
    passengers: plan.passengers.adults + plan.passengers.children
  };
}

/**
 * Gets dining-specific data from journey plan
 */
export function getDiningSearchData() {
  const plan = getJourneyPlan();
  if (!plan) return null;

  return {
    location: plan.destination,
    date: plan.dates.departure,
    partySize: plan.passengers.adults + plan.passengers.children,
    preferences: plan.preferences.diningType
  };
}