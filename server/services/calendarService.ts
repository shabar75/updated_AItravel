import { google, calendar_v3 } from 'googleapis';
import { User } from '../../shared/schema.js';

export interface CalendarEvent {
  id?: string;
  summary: string;
  description?: string;
  start: {
    dateTime: string;
    timeZone?: string;
  };
  end: {
    dateTime: string;
    timeZone?: string;
  };
  location?: string;
  attendees?: Array<{
    email: string;
    displayName?: string;
    responseStatus?: 'needsAction' | 'declined' | 'tentative' | 'accepted';
  }>;
  conferenceData?: {
    createRequest?: {
      requestId: string;
      conferenceSolutionKey: {
        type: 'hangoutsMeet';
      };
    };
  };
}

export interface CalendarIntegration {
  provider: 'google' | 'outlook' | 'apple';
  enabled: boolean;
  accessToken?: string;
  refreshToken?: string;
  calendars: Array<{
    id: string;
    name: string;
    primary: boolean;
  }>;
}

export class CalendarService {
  private static getOAuth2Client(user: User) {
    const oauth2Client = new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET,
      `${process.env.HOST}/auth/google/callback`
    );

    if (user.access_token) {
      oauth2Client.setCredentials({
        access_token: user.access_token,
        refresh_token: user.refresh_token || undefined,
      });
    }

    return oauth2Client;
  }

  static async checkCalendarAccess(user: User): Promise<CalendarIntegration> {
    try {
      const oauth2Client = this.getOAuth2Client(user);
      
      if (!user.access_token) {
        return {
          provider: 'google',
          enabled: false,
          calendars: []
        };
      }

      const calendar = google.calendar({ version: 'v3', auth: oauth2Client });
      
      // Check if we can access the user's calendars
      const response = await calendar.calendarList.list();
      
      const calendars = response.data.items?.map(cal => ({
        id: cal.id || '',
        name: cal.summary || '',
        primary: cal.primary || false
      })) || [];

      return {
        provider: 'google',
        enabled: true,
        accessToken: user.access_token,
        refreshToken: user.refresh_token || undefined,
        calendars
      };

    } catch (error) {
      console.error('Calendar access check failed:', error);
      return {
        provider: 'google',
        enabled: false,
        calendars: []
      };
    }
  }

  static async createMeetingEvent(
    user: User, 
    event: CalendarEvent, 
    calendarId: string = 'primary'
  ): Promise<{ success: boolean; eventId?: string; meetingUrl?: string; error?: string }> {
    try {
      const oauth2Client = this.getOAuth2Client(user);
      const calendar = google.calendar({ version: 'v3', auth: oauth2Client });

      // Add conference data for Google Meet
      const eventWithConference: calendar_v3.Schema$Event = {
        summary: event.summary,
        description: event.description,
        start: event.start,
        end: event.end,
        location: event.location,
        attendees: event.attendees,
        conferenceData: {
          createRequest: {
            requestId: `meet-${Date.now()}`,
            conferenceSolutionKey: {
              type: 'hangoutsMeet'
            }
          }
        }
      };

      const response = await calendar.events.insert({
        calendarId,
        resource: eventWithConference,
        conferenceDataVersion: 1, // Required for Google Meet
        sendNotifications: true
      });

      const createdEvent = response.data;
      const meetingUrl = createdEvent.conferenceData?.entryPoints?.find(
        ep => ep.entryPointType === 'video'
      )?.uri;

      return {
        success: true,
        eventId: createdEvent.id || undefined,
        meetingUrl
      };

    } catch (error) {
      console.error('Failed to create calendar event:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  static async updateMeetingEvent(
    user: User,
    eventId: string,
    updates: Partial<CalendarEvent>,
    calendarId: string = 'primary'
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const oauth2Client = this.getOAuth2Client(user);
      const calendar = google.calendar({ version: 'v3', auth: oauth2Client });

      await calendar.events.patch({
        calendarId,
        eventId,
        resource: updates,
        sendNotifications: true
      });

      return { success: true };

    } catch (error) {
      console.error('Failed to update calendar event:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  static async deleteMeetingEvent(
    user: User,
    eventId: string,
    calendarId: string = 'primary'
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const oauth2Client = this.getOAuth2Client(user);
      const calendar = google.calendar({ version: 'v3', auth: oauth2Client });

      await calendar.events.delete({
        calendarId,
        eventId,
        sendNotifications: true
      });

      return { success: true };

    } catch (error) {
      console.error('Failed to delete calendar event:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  static async getAvailableTimeSlots(
    user: User,
    startDate: Date,
    endDate: Date,
    duration: number, // in minutes
    calendarId: string = 'primary'
  ): Promise<{ success: boolean; timeSlots?: Array<{ start: string; end: string }>; error?: string }> {
    try {
      const oauth2Client = this.getOAuth2Client(user);
      const calendar = google.calendar({ version: 'v3', auth: oauth2Client });

      // Get busy times
      const freeBusyResponse = await calendar.freebusy.query({
        resource: {
          timeMin: startDate.toISOString(),
          timeMax: endDate.toISOString(),
          items: [{ id: calendarId }]
        }
      });

      const busyTimes = freeBusyResponse.data.calendars?.[calendarId]?.busy || [];
      
      // Generate available slots (simplified algorithm)
      const availableSlots: Array<{ start: string; end: string }> = [];
      let currentTime = new Date(startDate);
      const endTime = new Date(endDate);

      while (currentTime < endTime) {
        const slotEnd = new Date(currentTime.getTime() + duration * 60000);
        
        // Check if this slot conflicts with any busy time
        const hasConflict = busyTimes.some(busy => {
          const busyStart = new Date(busy.start || '');
          const busyEnd = new Date(busy.end || '');
          return (currentTime < busyEnd && slotEnd > busyStart);
        });

        if (!hasConflict && slotEnd <= endTime) {
          availableSlots.push({
            start: currentTime.toISOString(),
            end: slotEnd.toISOString()
          });
        }

        // Move to next potential slot (15-minute intervals)
        currentTime = new Date(currentTime.getTime() + 15 * 60000);
      }

      return {
        success: true,
        timeSlots: availableSlots
      };

    } catch (error) {
      console.error('Failed to get available time slots:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  static async findMeetingTime(
    organizer: User,
    attendeeEmails: string[],
    duration: number,
    preferredDate: Date,
    workingHours: { start: number; end: number } = { start: 9, end: 17 }
  ): Promise<{ success: boolean; suggestedTimes?: Array<{ start: string; end: string }>; error?: string }> {
    try {
      const oauth2Client = this.getOAuth2Client(organizer);
      const calendar = google.calendar({ version: 'v3', auth: oauth2Client });

      // Get availability for organizer and attendees
      const startDate = new Date(preferredDate);
      startDate.setHours(workingHours.start, 0, 0, 0);
      
      const endDate = new Date(preferredDate);
      endDate.setHours(workingHours.end, 0, 0, 0);

      const calendarIds = ['primary', ...attendeeEmails];

      const freeBusyResponse = await calendar.freebusy.query({
        resource: {
          timeMin: startDate.toISOString(),
          timeMax: endDate.toISOString(),
          items: calendarIds.map(id => ({ id }))
        }
      });

      // Find common free times
      const allBusyTimes = Object.values(freeBusyResponse.data.calendars || {})
        .flatMap(cal => cal.busy || []);

      // Generate suggested times
      const suggestedTimes: Array<{ start: string; end: string }> = [];
      let currentTime = new Date(startDate);

      while (currentTime < endDate && suggestedTimes.length < 5) {
        const slotEnd = new Date(currentTime.getTime() + duration * 60000);
        
        const hasConflict = allBusyTimes.some(busy => {
          const busyStart = new Date(busy.start || '');
          const busyEnd = new Date(busy.end || '');
          return (currentTime < busyEnd && slotEnd > busyStart);
        });

        if (!hasConflict && slotEnd <= endDate) {
          suggestedTimes.push({
            start: currentTime.toISOString(),
            end: slotEnd.toISOString()
          });
        }

        currentTime = new Date(currentTime.getTime() + 30 * 60000); // 30-minute intervals
      }

      return {
        success: true,
        suggestedTimes
      };

    } catch (error) {
      console.error('Failed to find meeting time:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }
}

export default CalendarService;