import { notificationService } from './server/services/notificationService.js';

// Create a test notification
const testNotification = {
  id: 'manual-test-' + Date.now(),
  type: 'event',
  title: 'Manual Test Notification',
  message: 'This is a manually created test notification from the notification service',
  priority: 'high',
  timestamp: new Date(),
  userId: 'test-user-123',
  destination: 'Test Destination',
  category: 'test',
  actionUrl: '/test',
  data: { read: false, manual: true }
};

// Send notification
try {
  notificationService.sendNotificationToUser('test-user-123', testNotification);
  console.log('✅ Manual notification created successfully');
  console.log('Notification details:', JSON.stringify(testNotification, null, 2));
  
  // Check if notification was stored
  const notifications = notificationService.getUserNotifications('test-user-123');
  console.log('Total notifications for user:', notifications.length);
  
} catch (error) {
  console.error('❌ Error creating manual notification:', error);
}