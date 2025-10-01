/**
 * React Hook for Trip Data Synchronization
 * Provides automatic data synchronization between planning and booking
 */

import { useState, useEffect, useCallback } from 'react';
import {
  getTripDataSync,
  setTripDataSync,
  updatePlanningData,
  updateBookingData,
  subscribeToTripDataSync,
  autoInitializeTripDataSync,
  clearAllTripData,
  TripDataSyncState,
} from '../lib/trip-data-sync';

export interface UseTripDataSyncReturn {
  data: TripDataSyncState | null;
  isLoading: boolean;
  error: string | null;
  updatePlanning: (updates: Partial<TripDataSyncState['planningData']>) => void;
  updateBooking: (updates: Partial<TripDataSyncState['bookingData']>) => void;
  initialize: () => void;
  clear: () => void;
  syncFromJourneyPlan: (journeyPlan: any) => void;
}

/**
 * Hook for managing trip data synchronization
 */
export function useTripDataSync(): UseTripDataSyncReturn {
  const [data, setData] = useState<TripDataSyncState | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Initialize data on mount
  useEffect(() => {
    const initialize = () => {
      try {
        setIsLoading(true);
        const syncData = autoInitializeTripDataSync();
        setData(syncData);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to initialize trip data');
      } finally {
        setIsLoading(false);
      }
    };

    initialize();
  }, []);

  // Subscribe to real-time updates
  useEffect(() => {
    const unsubscribe = subscribeToTripDataSync((newData) => {
      setData(newData);
    });

    return unsubscribe;
  }, []);

  const updatePlanning = useCallback((updates: Partial<TripDataSyncState['planningData']>) => {
    try {
      updatePlanningData(updates);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update planning data');
    }
  }, []);

  const updateBooking = useCallback((updates: Partial<TripDataSyncState['bookingData']>) => {
    try {
      updateBookingData(updates);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update booking data');
    }
  }, []);

  const initialize = useCallback(() => {
    try {
      setIsLoading(true);
      const syncData = autoInitializeTripDataSync();
      setData(syncData);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to initialize trip data');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const clear = useCallback(() => {
    try {
      clearAllTripData();
      setData(null);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to clear trip data');
    }
  }, []);

  const syncFromJourneyPlan = useCallback((journeyPlan: any) => {
    try {
      setIsLoading(true);
      // Import the function to avoid circular dependency
      const { initializeTripDataSync } = require('../lib/trip-data-sync');
      const syncData = initializeTripDataSync(journeyPlan);
      setData(syncData);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to sync from journey plan');
    } finally {
      setIsLoading(false);
    }
  }, []);

  return {
    data,
    isLoading,
    error,
    updatePlanning,
    updateBooking,
    initialize,
    clear,
    syncFromJourneyPlan,
  };
}

/**
 * Hook for automatically syncing booking forms with trip data
 */
export function useAutoSyncedBookingForm(
  type: 'flight' | 'hotel',
  onDataLoaded?: (data: any) => void
) {
  const { data, isLoading, error } = useTripDataSync();
  const [formData, setFormData] = useState<any>(null);
  const [isSynced, setIsSynced] = useState(false);

  useEffect(() => {
    if (data && !isLoading && !isSynced) {
      let bookingData = null;
      
      if (type === 'flight' && data.bookingData?.flight) {
        bookingData = {
          origin: data.bookingData.flight.origin,
          destination: data.bookingData.flight.destination,
          departureDate: data.bookingData.flight.departureDate,
          returnDate: data.bookingData.flight.returnDate,
          passengers: data.bookingData.flight.passengers,
          cabinClass: data.bookingData.flight.class,
          tripType: data.bookingData.flight.returnDate ? 'round-trip' : 'one-way',
        };
      } else if (type === 'hotel' && data.bookingData?.hotel) {
        bookingData = {
          location: data.bookingData.hotel.location,
          checkInDate: data.bookingData.hotel.checkIn,
          checkOutDate: data.bookingData.hotel.checkOut,
          rooms: data.bookingData.hotel.rooms,
          guests: data.bookingData.hotel.guests,
          rating: data.bookingData.hotel.rating,
        };
      }

      if (bookingData) {
        setFormData(bookingData);
        setIsSynced(true);
        onDataLoaded?.(bookingData);
      }
    }
  }, [data, isLoading, type, isSynced, onDataLoaded]);

  const updateFormData = useCallback((updates: any) => {
    setFormData((prev: any) => ({ ...prev, ...updates }));
  }, []);

  return {
    formData,
    isLoading,
    error,
    isSynced,
    updateFormData,
  };
}

/**
 * Hook for syncing trip planning workflow with booking data
 */
export function useTripPlanningSync() {
  const { data, updatePlanning } = useTripDataSync();

  const syncFromBooking = useCallback((bookingData: any) => {
    if (!data) return;

    const updates: Partial<TripDataSyncState['planningData']> = {};

    // Sync from flight booking
    if (bookingData.flight) {
      updates.destination = bookingData.flight.destination || data.planningData.destination;
      updates.dates = {
        start: bookingData.flight.departureDate || data.planningData.dates.start,
        end: bookingData.flight.returnDate || data.planningData.dates.end,
      };
    }

    // Sync from hotel booking
    if (bookingData.hotel) {
      updates.destination = bookingData.hotel.location || data.planningData.destination;
      updates.dates = {
        start: bookingData.hotel.checkInDate || data.planningData.dates.start,
        end: bookingData.hotel.checkOutDate || data.planningData.dates.end,
      };
    }

    if (Object.keys(updates).length > 0) {
      updatePlanning(updates);
    }
  }, [data, updatePlanning]);

  return {
    syncFromBooking,
    currentPlanningData: data?.planningData,
  };
}