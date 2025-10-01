import { NotificationEvent, UserNotificationPreferences } from '../components/ui/notification-bell';

class NotificationService {
  private ws: WebSocket | null = null;
  private reconnectInterval = 5000;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private subscribers: Map<string, (notification: NotificationEvent) => void> = new Map();
  private userId: string | null = null;
  private isConnected = false;

  constructor() {
    this.connect = this.connect.bind(this);
    this.disconnect = this.disconnect.bind(this);
    this.handleMessage = this.handleMessage.bind(this);
  }

  async initialize(userId: string) {
    this.userId = userId;
    
    // Request notification permission
    await this.requestNotificationPermission();
    
    // Connect to WebSocket
    this.connect();
    
    // Register service worker for push notifications
    await this.registerServiceWorker();
  }

  async requestNotificationPermission() {
    if ('Notification' in window) {
      const permission = await Notification.requestPermission();
      console.log('Notification permission:', permission);
      return permission;
    }
    return 'denied';
  }

  async registerServiceWorker() {
    if ('serviceWorker' in navigator && 'PushManager' in window) {
      try {
        const registration = await navigator.serviceWorker.register('/sw.js');
        console.log('Service Worker registered:', registration);
        
        // Subscribe to push notifications
        await this.subscribeToPushNotifications(registration);
        
        return registration;
      } catch (error) {
        console.error('Service Worker registration failed:', error);
      }
    }
  }

  async subscribeToPushNotifications(registration: ServiceWorkerRegistration) {
    try {
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: process.env.VAPID_PUBLIC_KEY
      });
      
      // Send subscription to server
      await fetch('/api/notifications/push-subscription', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subscription })
      });
      
      console.log('Push subscription created:', subscription);
    } catch (error) {
      console.error('Push subscription failed:', error);
    }
  }

  connect() {
    if (!this.userId) return;

    const wsUrl = `ws://localhost:3001/notifications?userId=${this.userId}`;
    
    try {
      this.ws = new WebSocket(wsUrl);
      
      this.ws.onopen = () => {
        console.log('Notification WebSocket connected');
        this.isConnected = true;
        this.reconnectAttempts = 0;
        
        // Send authentication message
        this.send({
          type: 'auth',
          userId: this.userId,
          token: localStorage.getItem('token')
        });
      };

      this.ws.onmessage = this.handleMessage;

      this.ws.onclose = () => {
        console.log('Notification WebSocket disconnected');
        this.isConnected = false;
        this.attemptReconnect();
      };

      this.ws.onerror = (error) => {
        console.error('Notification WebSocket error:', error);
        this.isConnected = false;
      };
    } catch (error) {
      console.error('Failed to connect to notification WebSocket:', error);
      this.attemptReconnect();
    }
  }

  disconnect() {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.isConnected = false;
    this.reconnectAttempts = 0;
  }

  attemptReconnect() {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      console.log(`Attempting to reconnect (${this.reconnectAttempts}/${this.maxReconnectAttempts})...`);
      setTimeout(() => this.connect(), this.reconnectInterval);
    }
  }

  handleMessage(event: MessageEvent) {
    try {
      const message = JSON.parse(event.data);
      
      switch (message.type) {
        case 'notification':
          this.handleNotification(message.notification);
          break;
        case 'notifications_list':
          // Handle bulk notifications update
          break;
        case 'error':
          console.error('Notification service error:', message.error);
          break;
        default:
          console.log('Unknown message type:', message.type);
      }
    } catch (error) {
      console.error('Error handling WebSocket message:', error);
    }
  }

  handleNotification(notification: NotificationEvent) {
    // Show browser notification
    if (Notification.permission === 'granted') {
      new Notification(notification.title, {
        body: notification.message,
        icon: '/icons/icon-192x192.png',
        badge: '/icons/icon-72x72.png',
        tag: notification.id,
        data: notification
      });
    }

    // Notify subscribers
    this.subscribers.forEach(callback => {
      callback(notification);
    });
  }

  send(data: any) {
    if (this.ws && this.isConnected) {
      this.ws.send(JSON.stringify(data));
    }
  }

  subscribeToNotifications(callback: (notification: NotificationEvent) => void): () => void {
    const id = Date.now().toString();
    this.subscribers.set(id, callback);
    
    return () => {
      this.subscribers.delete(id);
    };
  }

  // API methods
  async getNotifications() {
    try {
      const response = await fetch('/api/notifications');
      if (!response.ok) throw new Error('Failed to fetch notifications');
      return await response.json();
    } catch (error) {
      console.error('Error fetching notifications:', error);
      return { notifications: [] };
    }
  }

  async getPreferences(): Promise<{ preferences: UserNotificationPreferences }> {
    try {
      const response = await fetch('/api/notifications/preferences');
      if (!response.ok) throw new Error('Failed to fetch preferences');
      return await response.json();
    } catch (error) {
      console.error('Error fetching preferences:', error);
      return {
        preferences: {
          enabled: true,
          categories: ['cultural', 'food', 'music', 'festival'],
          destinations: [],
          minPriority: 'medium',
          maxFrequency: 'hourly'
        }
      };
    }
  }

  async updatePreferences(preferences: UserNotificationPreferences): Promise<void> {
    try {
      const response = await fetch('/api/notifications/preferences', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ preferences })
      });
      
      if (!response.ok) throw new Error('Failed to update preferences');
      
      // Send update to WebSocket
      this.send({
        type: 'update_preferences',
        preferences
      });
    } catch (error) {
      console.error('Error updating preferences:', error);
      throw error;
    }
  }

  async markNotificationRead(notificationId: string): Promise<void> {
    try {
      const response = await fetch(`/api/notifications/${notificationId}/read`, {
        method: 'POST'
      });
      
      if (!response.ok) throw new Error('Failed to mark notification as read');
      
      // Send update to WebSocket
      this.send({
        type: 'mark_read',
        notificationId
      });
    } catch (error) {
      console.error('Error marking notification as read:', error);
      throw error;
    }
  }

  async clearAllNotifications(): Promise<void> {
    try {
      const response = await fetch('/api/notifications', {
        method: 'DELETE'
      });
      
      if (!response.ok) throw new Error('Failed to clear notifications');
      
      // Send update to WebSocket
      this.send({
        type: 'clear_all'
      });
    } catch (error) {
      console.error('Error clearing notifications:', error);
      throw error;
    }
  }

  async getNotificationStats() {
    try {
      const response = await fetch('/api/notifications/stats');
      if (!response.ok) throw new Error('Failed to fetch notification stats');
      return await response.json();
    } catch (error) {
      console.error('Error fetching notification stats:', error);
      return { stats: { total: 0, unread: 0, byType: {}, byPriority: {} } };
    }
  }

  async sendTestNotification(title: string, message: string, type: string = 'general') {
    try {
      const response = await fetch('/api/notifications/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, message, type })
      });
      
      if (!response.ok) throw new Error('Failed to send test notification');
      return await response.json();
    } catch (error) {
      console.error('Error sending test notification:', error);
      throw error;
    }
  }

  // Cleanup
  destroy() {
    this.disconnect();
    this.subscribers.clear();
  }
}

export const notificationService = new NotificationService();