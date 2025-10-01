/**
 * Trip Data Synchronization System
 * Automatically syncs data between trip planning and booking
 */

import { JourneyPlan, getJourneyPlan, setJourneyPlan, hasJourneyPlan } from './journey-storage';

export interface TripDataSyncState {
  planningData: {
    destination: string;
    dates: {
      start: Date | undefined;
      end: Date | undefined;
    };
    travelers: {
      adults: number;
      children: number;
      infants: number;
    };
    preferences: {
      budget: string;
      flightClass: string;
      hotelRating: string;
      interests: string[];
    };
  };
  bookingData: {
    flight?: {
      origin: string;
      destination: string;
      departureDate: Date;
      returnDate?: Date;
      passengers: number;
      class: string;
      selectedFlight?: any;
    };
    hotel?: {
      location: string;
      checkIn: Date;
      checkOut: Date;
      rooms: number;
      guests: number;
      rating: string;
      selectedHotel?: any;
    };
    activities?: any[];
  };
  lastUpdated: Date;
  syncStatus: 'synced' | 'pending' | 'error';
}

const SYNC_STORAGE_KEY = 'tripDataSync';
const SYNC_EVENT_KEY = 'tripDataSyncUpdate';

/**
 * Get current trip data sync state
 */
export function getTripDataSync(): TripDataSyncState | null {
  try {
    const stored = localStorage.getItem(SYNC_STORAGE_KEY);
    if (!stored) return null;

    const data = JSON.parse(stored);
    // Convert date strings back to Date objects
    if (data.planningData?.dates?.start) {
      data.planningData.dates.start = new Date(data.planningData.dates.start);
    }
    if (data.planningData?.dates?.end) {
      data.planningData.dates.end = new Date(data.planningData.dates.end);
    }
    if (data.bookingData?.flight?.departureDate) {
      data.bookingData.flight.departureDate = new Date(data.bookingData.flight.departureDate);
    }
    if (data.bookingData?.flight?.returnDate) {
      data.bookingData.flight.returnDate = new Date(data.bookingData.flight.returnDate);
    }
    if (data.bookingData?.hotel?.checkIn) {
      data.bookingData.hotel.checkIn = new Date(data.bookingData.hotel.checkIn);
    }
    if (data.bookingData?.hotel?.checkOut) {
      data.bookingData.hotel.checkOut = new Date(data.bookingData.hotel.checkOut);
    }
    if (data.lastUpdated) {
      data.lastUpdated = new Date(data.lastUpdated);
    }

    return data;
  } catch (error) {
    console.warn('Failed to parse trip data sync:', error);
    return null;
  }
}

/**
 * Save trip data sync state
 */
export function setTripDataSync(state: TripDataSyncState): void {
  try {
    localStorage.setItem(SYNC_STORAGE_KEY, JSON.stringify(state));
    // Dispatch event for real-time updates across components
    window.dispatchEvent(new CustomEvent(SYNC_EVENT_KEY, { detail: state }));
  } catch (error) {
    console.warn('Failed to save trip data sync:', error);
  }
}

/**
 * Clear trip data sync
 */
export function clearTripDataSync(): void {
  try {
    localStorage.removeItem(SYNC_STORAGE_KEY);
    window.dispatchEvent(new CustomEvent(SYNC_EVENT_KEY, { detail: null }));
  } catch (error) {
    console.warn('Failed to clear trip data sync:', error);
  }
}

/**
 * Check if trip data sync exists
 */
export function hasTripDataSync(): boolean {
  return localStorage.getItem(SYNC_STORAGE_KEY) !== null;
}

/**
 * Subscribe to trip data sync updates
 */
export function subscribeToTripDataSync(
  callback: (state: TripDataSyncState | null) => void
): () => void {
  const handler = (event: CustomEvent) => {
    callback(event.detail);
  };

  window.addEventListener(SYNC_EVENT_KEY, handler as EventListener);
  
  // Return unsubscribe function
  return () => {
    window.removeEventListener(SYNC_EVENT_KEY, handler as EventListener);
  };
}

/**
 * Initialize trip data sync from journey plan
 */
export function initializeTripDataSync(journeyPlan: JourneyPlan): TripDataSyncState {
  const syncState: TripDataSyncState = {
    planningData: {
      destination: journeyPlan.destination,
      dates: {
        start: journeyPlan.dates.departure,
        end: journeyPlan.dates.return,
      },
      travelers: {
        adults: journeyPlan.passengers.adults,
        children: journeyPlan.passengers.children,
        infants: journeyPlan.passengers.infants,
      },
      preferences: {
        budget: journeyPlan.preferences.budget,
        flightClass: journeyPlan.preferences.flightClass,
        hotelRating: journeyPlan.preferences.hotelRating,
        interests: journeyPlan.preferences.diningType || [],
      },
    },
    bookingData: {},
    lastUpdated: new Date(),
    syncStatus: 'synced',
  };

  setTripDataSync(syncState);
  return syncState;
}

/**
 * Update planning data and sync to booking data
 */
export function updatePlanningData(updates: Partial<TripDataSyncState['planningData']>): void {
  const current = getTripDataSync();
  if (!current) return;

  const updated = {
    ...current,
    planningData: {
      ...current.planningData,
      ...updates,
    },
    lastUpdated: new Date(),
    syncStatus: 'pending',
  };

  // Auto-sync to booking data
  updated.bookingData = syncPlanningToBooking(updated.planningData, updated.bookingData);
  updated.syncStatus = 'synced';

  setTripDataSync(updated);
}

/**
 * Update booking data and sync to planning data
 */
export function updateBookingData(updates: Partial<TripDataSyncState['bookingData']>): void {
  const current = getTripDataSync();
  if (!current) return;

  const updated = {
    ...current,
    bookingData: {
      ...current.bookingData,
      ...updates,
    },
    lastUpdated: new Date(),
    syncStatus: 'pending',
  };

  // Auto-sync to planning data
  updated.planningData = syncBookingToPlanning(updated.bookingData, updated.planningData);
  updated.syncStatus = 'synced';

  setTripDataSync(updated);
}

/**
 * Auto-initialize from existing journey plan if available
 */
export function autoInitializeTripDataSync(): TripDataSyncState | null {
  if (hasTripDataSync()) {
    return getTripDataSync();
  }

  if (hasJourneyPlan()) {
    const journeyPlan = getJourneyPlan();
    if (journeyPlan) {
      return initializeTripDataSync(journeyPlan);
    }
  }

  return null;
}

/**
 * Clear all trip-related data
 */
export function clearAllTripData(): void {
  clearTripDataSync();
  clearJourneyPlan();
  // Clear any other trip-related storage
  localStorage.removeItem('quickBookingData');
  localStorage.removeItem('bookingDetails');
}

/**
 * Get booking-ready data for flights
 */
export function getFlightBookingData() {
  const sync = getTripDataSync();
  if (!sync?.bookingData?.flight) return null;

  return {
    origin: sync.bookingData.flight.origin,
    destination: sync.bookingData.flight.destination,
    departureDate: sync.bookingData.flight.departureDate,
    returnDate: sync.bookingData.flight.returnDate,
    passengers: sync.bookingData.flight.passengers,
    cabinClass: sync.bookingData.flight.class,
    tripType: sync.bookingData.flight.returnDate ? 'round-trip' : 'one-way',
  };
}

/**
 * Get booking-ready data for hotels
 */
export function getHotelBookingData() {
  const sync = getTripDataSync();
  if (!sync?.bookingData?.hotel) return null;

  return {
    location: sync.bookingData.hotel.location,
    checkInDate: sync.bookingData.hotel.checkIn,
    checkOutDate: sync.bookingData.hotel.checkOut,
    rooms: sync.bookingData.hotel.rooms,
    guests: sync.bookingData.hotel.guests,
    rating: sync.bookingData.hotel.rating,
  };
}

/**
 * Sync planning data to booking data
 */
function syncPlanningToBooking(
  planningData: TripDataSyncState['planningData'],
  currentBookingData: TripDataSyncState['bookingData']
): TripDataSyncState['bookingData'] {
  const synced = { ...currentBookingData };

  // Sync flight data
  if (!synced.flight) {
    synced.flight = {
      origin: '',
      destination: planningData.destination,
      departureDate: planningData.dates.start || new Date(),
      returnDate: planningData.dates.end,
      passengers: planningData.travelers.adults + planningData.travelers.children,
      class: planningData.preferences.flightClass,
    };
  } else {
    // Update existing flight data with planning data
    synced.flight.destination = planningData.destination;
    synced.flight.departureDate = planningData.dates.start || synced.flight.departureDate;
    synced.flight.returnDate = planningData.dates.end;
    synced.flight.passengers = planningData.travelers.adults + planningData.travelers.children;
    synced.flight.class = planningData.preferences.flightClass;
  }

  // Sync hotel data
  if (!synced.hotel) {
    synced.hotel = {
      location: planningData.destination,
      checkIn: planningData.dates.start || new Date(),
      checkOut: planningData.dates.end || new Date(Date.now() + 24 * 60 * 60 * 1000),
      rooms: 1,
      guests: planningData.travelers.adults + planningData.travelers.children,
      rating: planningData.preferences.hotelRating,
    };
  } else {
    // Update existing hotel data with planning data
    synced.hotel.location = planningData.destination;
    synced.hotel.checkIn = planningData.dates.start || synced.hotel.checkIn;
    synced.hotel.checkOut = planningData.dates.end || synced.hotel.checkOut;
    synced.hotel.guests = planningData.travelers.adults + planningData.travelers.children;
    synced.hotel.rating = planningData.preferences.hotelRating;
  }

  return synced;
}

/**
 * Sync booking data to planning data
 */
function syncBookingToPlanning(
  bookingData: TripDataSyncState['bookingData'],
  currentPlanningData: TripDataSyncState['planningData']
): TripDataSyncState['planningData'] {
  const synced = { ...currentPlanningData };

  // Sync flight booking to planning
  if (bookingData.flight) {
    if (!synced.destination && bookingData.flight.destination) {
      synced.destination = bookingData.flight.destination;
    }
    if (bookingData.flight.departureDate && !synced.dates?.start) {
      synced.dates = {
        ...synced.dates,
        start: bookingData.flight.departureDate
      };
    }
    if (bookingData.flight.returnDate && !synced.dates?.end) {
      synced.dates = {
        ...synced.dates,
        end: bookingData.flight.returnDate
      };
    }
  }

  // Sync hotel booking to planning
  if (bookingData.hotel) {
    if (!synced.destination && bookingData.hotel.location) {
      synced.destination = bookingData.hotel.location;
    }
    if (bookingData.hotel.checkIn && !synced.dates?.start) {
      synced.dates = {
        ...synced.dates,
        start: bookingData.hotel.checkIn
      };
    }
    if (bookingData.hotel.checkOut && !synced.dates?.end) {
      synced.dates = {
        ...synced.dates,
        end: bookingData.hotel.checkOut
      };
    }
  }

  return synced;
}