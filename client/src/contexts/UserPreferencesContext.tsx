import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';

export interface UserPreferences {
  budget?: number;
  travelStyle?: string[];
  interests?: string[];
  preferredClass?: string;
  climatePreference?: string;
  tripDurationPreference?: string;
  accommodationPreferences?: string[];
  transportPreferences?: string[];
  cuisinePreferences?: string[];
  favoriteDestinations?: string[];
  homeLocation?: string;
  budgetLevel?: string;
  groupSize?: number;
  preferredDestinations?: string[];
}

interface UserPreferencesContextType {
  preferences: UserPreferences;
  isLoading: boolean;
  isError: boolean;
  updatePreferences: (newPreferences: UserPreferences) => Promise<void>;
  refetchPreferences: () => void;
}

const UserPreferencesContext = createContext<UserPreferencesContextType | undefined>(undefined);

export const useUserPreferences = () => {
  const context = useContext(UserPreferencesContext);
  if (context === undefined) {
    throw new Error('useUserPreferences must be used within a UserPreferencesProvider');
  }
  return context;
};

interface UserPreferencesProviderProps {
  children: ReactNode;
}

export const UserPreferencesProvider: React.FC<UserPreferencesProviderProps> = ({ children }) => {
  const queryClient = useQueryClient();
  const [preferences, setPreferences] = useState<UserPreferences>({});

  // Fetch user preferences
  const { data: userPreferences, isLoading, isError, refetch } = useQuery({
    queryKey: ['userPreferences'],
    queryFn: async () => {
      try {
        const response = await axios.get('/api/user/preferences');
        const preferences = response.data.preferences || {};
        
        // Map the preferences to include both camelCase and snake_case variants
        // and add computed properties for the flights/hotels pages
        const mappedPreferences: UserPreferences = {
          ...preferences,
          // Add computed properties that the flights/hotels pages expect
          budgetLevel: preferences.budget ? 
            (preferences.budget < 500 ? 'budget' : 
             preferences.budget < 1500 ? 'mid-range' : 
             preferences.budget < 3000 ? 'luxury' : 'ultra-luxury') : undefined,
          groupSize: preferences.groupSize || (preferences.interests?.includes('solo') ? 1 : 2),
          preferredDestinations: preferences.favoriteDestinations || [],
          homeLocation: preferences.homeLocation || preferences.lastLocation,
        };
        
        return mappedPreferences;
      } catch (error: any) {
        if (error.response?.status === 404) {
          return {}; // No preferences set yet
        }
        throw error;
      }
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
    cacheTime: 10 * 60 * 1000, // 10 minutes
  });

  // Update local state when preferences are fetched
  useEffect(() => {
    if (userPreferences) {
      setPreferences(userPreferences);
    }
  }, [userPreferences]);

  // Update preferences function
  const updatePreferences = async (newPreferences: UserPreferences) => {
    try {
      await axios.post('/api/user/preferences', { preferences: newPreferences });
      setPreferences(newPreferences);
      // Invalidate and refetch queries that depend on preferences
      queryClient.invalidateQueries({ queryKey: ['userPreferences'] });
    } catch (error) {
      console.error('Failed to update preferences:', error);
      throw error;
    }
  };

  // Refetch preferences function
  const refetchPreferences = () => {
    refetch();
  };

  const contextValue: UserPreferencesContextType = {
    preferences,
    isLoading,
    isError,
    updatePreferences,
    refetchPreferences,
  };

  return (
    <UserPreferencesContext.Provider value={contextValue}>
      {children}
    </UserPreferencesContext.Provider>
  );
};