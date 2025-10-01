import { EventEmitter } from 'events';
import { User, TripPlan } from '@shared/schema';
import { aiService } from './aiService';
import { destinationService } from './destinationService';

export interface NotificationEvent {
  id: string;
  type: 'event' | 'activity' | 'deal' | 'weather' | 'reminder';
  title: string;
  message: string;
  priority: 'low' | 'medium' | 'high';
  timestamp: Date;
  expiresAt?: Date;
  userId?: string;
  destination?: string;
  category?: string;
  actionUrl?: string;
  data?: any;
}

export interface UserNotificationPreferences {
  enabled: boolean;
  categories: string[];
  destinations: string[];
  minPriority: 'low' | 'medium' | 'high';
  quietHours?: {
    start: string; // HH:MM format
    end: string;   // HH:MM format
  };
  maxFrequency: 'immediate' | 'hourly' | 'daily' | 'weekly';
}

export interface EventData {
  id: string;
  name: string;
  description: string;
  type: 'cultural' | 'sport' | 'entertainment' | 'food' | 'music' | 'festival';
  startDate: Date;
  endDate: Date;
  location: {
    city: string;
    country: string;
    venue?: string;
    coordinates?: { lat: number; lng: number };
  };
  categories: string[];
  price?: {
    min?: number;
    max?: number;
    currency?: string;
  };
  bookingUrl?: string;
  imageUrl?: string;
  tags: string[];
}

export class NotificationService extends EventEmitter {
  private activeNotifications: Map<string, NotificationEvent[]> = new Map();
  private userPreferences: Map<string, UserNotificationPreferences> = new Map();
  private eventCache: Map<string, EventData[]> = new Map();
  private notificationIntervals: Map<string, NodeJS.Timeout> = new Map();

  constructor() {
    super();
    this.setupEventListeners();
  }

  private setupEventListeners(): void {
    this.on('newEvent', this.handleNewEvent.bind(this));
    this.on('userPreferenceUpdate', this.handlePreferenceUpdate.bind(this));
  }

  /**
   * Initialize notification service for a user
   */
  async initializeUserNotifications(userId: string, preferences: UserNotificationPreferences): Promise<void> {
    this.userPreferences.set(userId, preferences);
    
    if (preferences.enabled) {
      await this.startUserNotificationService(userId);
    }
  }

  /**
   * Start notification service for a specific user
   */
  private async startUserNotificationService(userId: string): Promise<void> {
    const preferences = this.userPreferences.get(userId);
    if (!preferences || !preferences.enabled) return;

    // Clear existing interval
    const existingInterval = this.notificationIntervals.get(userId);
    if (existingInterval) {
      clearInterval(existingInterval);
    }

    // Set up periodic event checking
    const interval = this.getIntervalMs(preferences.maxFrequency);
    const intervalId = setInterval(() => {
      this.checkForNewEvents(userId);
    }, interval);

    this.notificationIntervals.set(userId, intervalId);

    // Initial check
    await this.checkForNewEvents(userId);
  }

  /**
   * Check for new events that match user preferences
   */
  private async checkForNewEvents(userId: string): Promise<void> {
    const preferences = this.userPreferences.get(userId);
    if (!preferences) return;

    try {
      // Get user's upcoming trips
      const userTrips = await this.getUserUpcomingTrips(userId);
      
      for (const trip of userTrips) {
        const destination = trip.destination?.split(',')[0]?.trim();
        if (!destination) continue;

        // Check for events at destination
        const events = await this.getEventsForDestination(destination, trip.startDate, trip.endDate);
        const filteredEvents = this.filterEventsByPreferences(events, preferences, userId);

        // Create notifications for matching events
        for (const event of filteredEvents) {
          const notification = this.createEventNotification(event, trip, userId);
          await this.sendNotification(userId, notification);
        }
      }
    } catch (error) {
      console.error('Error checking for new events:', error);
    }
  }

  /**
   * Get events for a specific destination
   */
  private async getEventsForDestination(destination: string, startDate: Date, endDate: Date): Promise<EventData[]> {
    const cacheKey = `${destination}-${startDate.toISOString()}-${endDate.toISOString()}`;
    
    // Check cache first
    if (this.eventCache.has(cacheKey)) {
      return this.eventCache.get(cacheKey)!;
    }

    try {
      // Get destination info
      const destinationInfo = await destinationService.searchDestinations(destination);
      if (!destinationInfo.length) return [];

      const location = destinationInfo[0];
      
      // Generate events using AI service
      const events = await this.generateEventsForLocation(location, startDate, endDate);
      
      // Cache results
      this.eventCache.set(cacheKey, events);
      
      // Set cache expiration
      setTimeout(() => {
        this.eventCache.delete(cacheKey);
      }, 60 * 60 * 1000); // 1 hour

      return events;
    } catch (error) {
      console.error('Error getting events for destination:', error);
      return [];
    }
  }

  /**
   * Generate events for a location using AI service
   */
  private async generateEventsForLocation(location: any, startDate: Date, endDate: Date): Promise<EventData[]> {
    try {
      // Use AI service to generate events
      const userBehavior = {
        interests: ['culture', 'food', 'adventure'],
        travelStyle: 'moderate',
        budgetRange: { min: 100, max: 500 }
      };

      const currentDate = new Date().toISOString();
      const suggestions = await aiService.generateProactiveSuggestions(userBehavior, currentDate);

      // Convert suggestions to events
      return suggestions.map((suggestion, index) => ({
        id: `event-${location.name}-${index}-${Date.now()}`,
        name: suggestion.destination ? `${suggestion.destination} Experience` : 'Local Event',
        description: suggestion.reason || 'Discover amazing local experiences',
        type: this.categorizeEventByActivities(suggestion.activities || []),
        startDate: startDate,
        endDate: endDate,
        location: {
          city: location.name,
          country: location.country || 'Unknown',
          coordinates: location.coordinates
        },
        categories: suggestion.activities || ['culture'],
        price: suggestion.estimatedBudget ? {
          min: Math.floor(suggestion.estimatedBudget * 0.8),
          max: Math.floor(suggestion.estimatedBudget * 1.2),
          currency: 'USD'
        } : undefined,
        tags: suggestion.activities || ['local', 'experience']
      }));
    } catch (error) {
      console.error('Error generating events:', error);
      return [];
    }
  }

  /**
   * Categorize event based on activities
   */
  private categorizeEventByActivities(activities: string[]): EventData['type'] {
    const activityMap: Record<string, EventData['type']> = {
      'culture': 'cultural',
      'museum': 'cultural',
      'art': 'cultural',
      'food': 'food',
      'cooking': 'food',
      'restaurant': 'food',
      'sport': 'sport',
      'hiking': 'sport',
      'adventure': 'sport',
      'music': 'music',
      'concert': 'music',
      'festival': 'festival',
      'entertainment': 'entertainment'
    };

    for (const activity of activities) {
      const lowerActivity = activity.toLowerCase();
      for (const [key, type] of Object.entries(activityMap)) {
        if (lowerActivity.includes(key)) {
          return type;
        }
      }
    }

    return 'entertainment';
  }

  /**
   * Filter events by user preferences
   */
  private filterEventsByPreferences(events: EventData[], preferences: UserNotificationPreferences, userId: string): EventData[] {
    return events.filter(event => {
      // Check priority
      if (this.getEventPriority(event) < this.getPriorityValue(preferences.minPriority)) {
        return false;
      }

      // Check categories
      if (preferences.categories.length > 0) {
        const hasMatchingCategory = event.categories.some(category => 
          preferences.categories.some(prefCat => 
            category.toLowerCase().includes(prefCat.toLowerCase()) ||
            prefCat.toLowerCase().includes(category.toLowerCase())
          )
        );
        if (!hasMatchingCategory) return false;
      }

      // Check destinations
      if (preferences.destinations.length > 0) {
        const hasMatchingDestination = preferences.destinations.some(dest =>
          event.location.city.toLowerCase().includes(dest.toLowerCase()) ||
          event.location.country.toLowerCase().includes(dest.toLowerCase())
        );
        if (!hasMatchingDestination) return false;
      }

      // Check quiet hours
      if (preferences.quietHours && this.isInQuietHours(preferences.quietHours)) {
        return false;
      }

      return true;
    });
  }

  /**
   * Get event priority
   */
  private getEventPriority(event: EventData): number {
    const priorityMap = {
      'festival': 3,
      'music': 2,
      'cultural': 2,
      'food': 1,
      'entertainment': 1,
      'sport': 1
    };

    return priorityMap[event.type] || 1;
  }

  /**
   * Get priority value
   */
  private getPriorityValue(priority: 'low' | 'medium' | 'high'): number {
    const values = { 'low': 1, 'medium': 2, 'high': 3 };
    return values[priority];
  }

  /**
   * Check if current time is in quiet hours
   */
  private isInQuietHours(quietHours: { start: string; end: string }): boolean {
    const now = new Date();
    const currentTime = now.getHours() * 60 + now.getMinutes();
    
    const [startHour, startMin] = quietHours.start.split(':').map(Number);
    const [endHour, endMin] = quietHours.end.split(':').map(Number);
    
    const startTime = startHour * 60 + startMin;
    const endTime = endHour * 60 + endMin;

    if (startTime <= endTime) {
      return currentTime >= startTime && currentTime <= endTime;
    } else {
      return currentTime >= startTime || currentTime <= endTime;
    }
  }

  /**
   * Create event notification
   */
  private createEventNotification(event: EventData, trip: any, userId: string): NotificationEvent {
    const priority = this.getEventPriority(event) === 3 ? 'high' : 
                    this.getEventPriority(event) === 2 ? 'medium' : 'low';

    return {
      id: `notif-${event.id}`,
      type: 'event',
      title: `🎉 ${event.name} in ${event.location.city}`,
      message: `${event.description} happening during your trip to ${trip.destination}. ${event.categories.join(', ')} experience available.`,
      priority,
      timestamp: new Date(),
      expiresAt: event.startDate,
      userId,
      destination: event.location.city,
      category: event.type,
      actionUrl: event.bookingUrl,
      data: event
    };
  }

  /**
   * Send notification to user (public method)
   */
  async sendNotificationToUser(userId: string, notification: NotificationEvent): Promise<void> {
    return this.sendNotification(userId, notification);
  }

  /**
   * Send notification to user
   */
  private async sendNotification(userId: string, notification: NotificationEvent): Promise<void> {
    // Store notification
    const userNotifications = this.activeNotifications.get(userId) || [];
    userNotifications.push(notification);
    this.activeNotifications.set(userId, userNotifications);

    // Emit notification event
    this.emit('notification', { userId, notification });

    // Send push notification if available
    await this.sendPushNotification(userId, notification);
  }

  /**
   * Send push notification
   */
  private async sendPushNotification(userId: string, notification: NotificationEvent): Promise<void> {
    // This would integrate with a push notification service
    // For now, we'll just log it
    console.log(`Push notification for user ${userId}:`, notification.title);
  }

  /**
   * Get user's upcoming trips
   */
  private async getUserUpcomingTrips(userId: string): Promise<any[]> {
    // This would integrate with your trip database
    // For now, return mock data
    return [
      {
        destination: 'Tokyo, Japan',
        startDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days from now
        endDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)   // 14 days from now
      }
    ];
  }

  /**
   * Get interval in milliseconds based on frequency
   */
  private getIntervalMs(frequency: string): number {
    const intervals = {
      'immediate': 5 * 60 * 1000,      // 5 minutes
      'hourly': 60 * 60 * 1000,        // 1 hour
      'daily': 24 * 60 * 60 * 1000,    // 24 hours
      'weekly': 7 * 24 * 60 * 60 * 1000 // 7 days
    };

    return intervals[frequency as keyof typeof intervals] || 60 * 60 * 1000;
  }

  /**
   * Handle new event
   */
  private handleNewEvent(event: EventData): void {
    // Process event for all users who might be interested
    for (const [userId, preferences] of this.userPreferences.entries()) {
      if (preferences.enabled) {
        const filteredEvents = this.filterEventsByPreferences([event], preferences, userId);
        for (const filteredEvent of filteredEvents) {
          // Find user's trips to this destination
          this.getUserUpcomingTrips(userId).then(trips => {
            const matchingTrip = trips.find(trip => 
              trip.destination.toLowerCase().includes(event.location.city.toLowerCase())
            );
            if (matchingTrip) {
              const notification = this.createEventNotification(filteredEvent, matchingTrip, userId);
              this.sendNotification(userId, notification);
            }
          });
        }
      }
    }
  }

  /**
   * Handle user preference update
   */
  private handlePreferenceUpdate(userId: string): void {
    const preferences = this.userPreferences.get(userId);
    if (preferences && preferences.enabled) {
      this.startUserNotificationService(userId);
    } else {
      this.stopUserNotificationService(userId);
    }
  }

  /**
   * Stop notification service for a user
   */
  private stopUserNotificationService(userId: string): void {
    const interval = this.notificationIntervals.get(userId);
    if (interval) {
      clearInterval(interval);
      this.notificationIntervals.delete(userId);
    }
  }

  /**
   * Get notifications for a user
   */
  getUserNotifications(userId: string): NotificationEvent[] {
    const notifications = this.activeNotifications.get(userId) || [];
    
    // Filter out expired notifications
    const now = new Date();
    const validNotifications = notifications.filter(n => 
      !n.expiresAt || n.expiresAt > now
    );

    // Update cache
    this.activeNotifications.set(userId, validNotifications);

    return validNotifications.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  }

  /**
   * Mark notification as read
   */
  markNotificationRead(userId: string, notificationId: string): void {
    const notifications = this.activeNotifications.get(userId) || [];
    const notification = notifications.find(n => n.id === notificationId);
    if (notification) {
      notification.data = { ...notification.data, read: true };
    }
  }

  /**
   * Clear all notifications for a user
   */
  clearUserNotifications(userId: string): void {
    this.activeNotifications.delete(userId);
  }

  /**
   * Update user preferences
   */
  updateUserPreferences(userId: string, preferences: UserNotificationPreferences): void {
    this.userPreferences.set(userId, preferences);
    this.emit('userPreferenceUpdate', userId);
  }

  /**
   * Add manual event
   */
  addManualEvent(event: EventData): void {
    this.emit('newEvent', event);
  }

  /**
   * Cleanup
   */
  cleanup(): void {
    for (const interval of this.notificationIntervals.values()) {
      clearInterval(interval);
    }
    this.notificationIntervals.clear();
    this.activeNotifications.clear();
    this.userPreferences.clear();
    this.eventCache.clear();
  }
}

// Export singleton instance
export const notificationService = new NotificationService();