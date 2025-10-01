import { Server as SocketIOServer } from 'socket.io';
import { Server as HTTPServer } from 'http';
import { notificationService, NotificationEvent } from './services/notificationService';
import { User } from '@shared/schema';

export interface AuthenticatedSocket extends Socket {
  userId?: string;
  user?: User;
}

export interface NotificationMessage {
  type: 'notification' | 'event_update' | 'preference_update' | 'connection_status';
  data: any;
  timestamp: string;
  userId?: string;
}

export class NotificationWebSocketServer {
  private io: SocketIOServer;
  private connectedUsers: Map<string, string> = new Map(); // userId -> socketId
  private userSockets: Map<string, AuthenticatedSocket> = new Map();

  constructor(server: HTTPServer) {
    this.io = new SocketIOServer(server, {
      cors: {
        origin: process.env.CLIENT_URL || "http://localhost:5173",
        methods: ["GET", "POST"],
        credentials: true
      },
      transports: ['websocket', 'polling']
    });

    this.setupSocketHandlers();
    this.setupNotificationListeners();
  }

  private setupSocketHandlers(): void {
    this.io.on('connection', (socket: AuthenticatedSocket) => {
      console.log('New WebSocket connection:', socket.id);

      socket.on('authenticate', (data: { userId: string; token: string }) => {
        this.handleAuthentication(socket, data);
      });

      socket.on('subscribe_notifications', (data: { categories?: string[]; destinations?: string[] }) => {
        this.handleSubscribeNotifications(socket, data);
      });

      socket.on('unsubscribe_notifications', () => {
        this.handleUnsubscribeNotifications(socket);
      });

      socket.on('mark_notification_read', (data: { notificationId: string }) => {
        this.handleMarkNotificationRead(socket, data);
      });

      socket.on('update_preferences', (data: { preferences: any }) => {
        this.handleUpdatePreferences(socket, data);
      });

      socket.on('get_notifications', () => {
        this.handleGetNotifications(socket);
      });

      socket.on('disconnect', () => {
        this.handleDisconnection(socket);
      });
    });
  }

  private setupNotificationListeners(): void {
    // Listen for new notifications from notification service
    notificationService.on('notification', (data: { userId: string; notification: NotificationEvent }) => {
      this.sendNotificationToUser(data.userId, data.notification);
    });
  }

  private handleAuthentication(socket: AuthenticatedSocket, data: { userId: string; token: string }): void {
    try {
      // Verify token (you would implement proper JWT verification here)
      // For now, we'll trust the userId provided
      socket.userId = data.userId;
      
      // Store connection mapping
      this.connectedUsers.set(data.userId, socket.id);
      this.userSockets.set(data.userId, socket);

      // Send authentication success
      socket.emit('auth_status', { 
        success: true, 
        userId: data.userId,
        message: 'Authentication successful'
      });

      console.log(`User ${data.userId} authenticated with socket ${socket.id}`);

      // Send any pending notifications
      this.sendPendingNotifications(data.userId);

    } catch (error) {
      console.error('Authentication error:', error);
      socket.emit('auth_status', { 
        success: false, 
        error: 'Authentication failed'
      });
    }
  }

  private handleSubscribeNotifications(socket: AuthenticatedSocket, data: { categories?: string[]; destinations?: string[] }): void {
    if (!socket.userId) {
      socket.emit('error', { message: 'User not authenticated' });
      return;
    }

    try {
      // Update user notification preferences
      const preferences = {
        enabled: true,
        categories: data.categories || [],
        destinations: data.destinations || [],
        minPriority: 'low' as const,
        maxFrequency: 'immediate' as const
      };

      notificationService.updateUserPreferences(socket.userId, preferences);

      socket.emit('subscription_status', {
        success: true,
        message: 'Subscribed to notifications',
        preferences
      });

      console.log(`User ${socket.userId} subscribed to notifications`);

    } catch (error) {
      console.error('Subscription error:', error);
      socket.emit('subscription_status', {
        success: false,
        error: 'Failed to subscribe to notifications'
      });
    }
  }

  private handleUnsubscribeNotifications(socket: AuthenticatedSocket): void {
    if (!socket.userId) {
      socket.emit('error', { message: 'User not authenticated' });
      return;
    }

    try {
      // Disable notifications for user
      const preferences = {
        enabled: false,
        categories: [],
        destinations: [],
        minPriority: 'low' as const,
        maxFrequency: 'daily' as const
      };

      notificationService.updateUserPreferences(socket.userId, preferences);

      socket.emit('unsubscription_status', {
        success: true,
        message: 'Unsubscribed from notifications'
      });

      console.log(`User ${socket.userId} unsubscribed from notifications`);

    } catch (error) {
      console.error('Unsubscription error:', error);
      socket.emit('unsubscription_status', {
        success: false,
        error: 'Failed to unsubscribe from notifications'
      });
    }
  }

  private handleMarkNotificationRead(socket: AuthenticatedSocket, data: { notificationId: string }): void {
    if (!socket.userId) {
      socket.emit('error', { message: 'User not authenticated' });
      return;
    }

    try {
      notificationService.markNotificationRead(socket.userId, data.notificationId);
      
      socket.emit('mark_read_status', {
        success: true,
        notificationId: data.notificationId
      });

    } catch (error) {
      console.error('Mark read error:', error);
      socket.emit('mark_read_status', {
        success: false,
        error: 'Failed to mark notification as read'
      });
    }
  }

  private handleUpdatePreferences(socket: AuthenticatedSocket, data: { preferences: any }): void {
    if (!socket.userId) {
      socket.emit('error', { message: 'User not authenticated' });
      return;
    }

    try {
      notificationService.updateUserPreferences(socket.userId, data.preferences);
      
      socket.emit('preferences_updated', {
        success: true,
        preferences: data.preferences
      });

      console.log(`User ${socket.userId} updated notification preferences`);

    } catch (error) {
      console.error('Preferences update error:', error);
      socket.emit('preferences_update_error', {
        success: false,
        error: 'Failed to update preferences'
      });
    }
  }

  private handleGetNotifications(socket: AuthenticatedSocket): void {
    if (!socket.userId) {
      socket.emit('error', { message: 'User not authenticated' });
      return;
    }

    try {
      const notifications = notificationService.getUserNotifications(socket.userId);
      
      socket.emit('notifications_list', {
        success: true,
        notifications: notifications.map(notif => ({
          id: notif.id,
          type: notif.type,
          title: notif.title,
          message: notif.message,
          priority: notif.priority,
          timestamp: notif.timestamp,
          destination: notif.destination,
          category: notif.category,
          actionUrl: notif.actionUrl,
          read: notif.data?.read || false
        }))
      });

    } catch (error) {
      console.error('Get notifications error:', error);
      socket.emit('notifications_error', {
        success: false,
        error: 'Failed to get notifications'
      });
    }
  }

  private handleDisconnection(socket: AuthenticatedSocket): void {
    console.log('Socket disconnected:', socket.id);

    if (socket.userId) {
      // Remove from connected users
      this.connectedUsers.delete(socket.userId);
      this.userSockets.delete(socket.userId);
      
      console.log(`User ${socket.userId} disconnected`);
    }
  }

  /**
   * Send notification to specific user
   */
  public sendNotificationToUser(userId: string, notification: NotificationEvent): void {
    const socket = this.userSockets.get(userId);
    
    if (socket) {
      // Send real-time notification
      socket.emit('new_notification', {
        type: 'notification',
        data: {
          id: notification.id,
          type: notification.type,
          title: notification.title,
          message: notification.message,
          priority: notification.priority,
          timestamp: notification.timestamp,
          destination: notification.destination,
          category: notification.category,
          actionUrl: notification.actionUrl
        },
        timestamp: new Date().toISOString(),
        userId
      });

      console.log(`Real-time notification sent to user ${userId}:`, notification.title);
    } else {
      console.log(`User ${userId} not connected, notification stored for later`);
    }
  }

  /**
   * Send pending notifications to user
   */
  private sendPendingNotifications(userId: string): void {
    try {
      const notifications = notificationService.getUserNotifications(userId);
      const unreadNotifications = notifications.filter(n => !n.data?.read);

      if (unreadNotifications.length > 0) {
        const socket = this.userSockets.get(userId);
        if (socket) {
          socket.emit('pending_notifications', {
            type: 'notification',
            data: {
              count: unreadNotifications.length,
              notifications: unreadNotifications.map(notif => ({
                id: notif.id,
                type: notif.type,
                title: notif.title,
                message: notif.message,
                priority: notif.priority,
                timestamp: notif.timestamp,
                destination: notif.destination,
                category: notif.category,
                actionUrl: notif.actionUrl
              }))
            },
            timestamp: new Date().toISOString(),
            userId
          });
        }
      }
    } catch (error) {
      console.error('Error sending pending notifications:', error);
    }
  }

  /**
   * Broadcast event update to all connected users
   */
  public broadcastEventUpdate(eventData: any): void {
    this.io.emit('event_update', {
      type: 'event_update',
      data: eventData,
      timestamp: new Date().toISOString()
    });
  }

  /**
   * Get connected users count
   */
  public getConnectedUsersCount(): number {
    return this.connectedUsers.size;
  }

  /**
   * Check if user is connected
   */
  public isUserConnected(userId: string): boolean {
    return this.connectedUsers.has(userId);
  }

  /**
   * Get user socket
   */
  public getUserSocket(userId: string): AuthenticatedSocket | undefined {
    return this.userSockets.get(userId);
  }

  /**
   * Cleanup
   */
  public cleanup(): void {
    this.io.close();
    this.connectedUsers.clear();
    this.userSockets.clear();
  }
}

// Export singleton instance creator
export function createNotificationWebSocketServer(server: HTTPServer): NotificationWebSocketServer {
  return new NotificationWebSocketServer(server);
}