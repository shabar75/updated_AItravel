// Simple test to create notification directly
import { notificationService } from './server/services/notificationService.js';

// Create a test notification
const testNotification = {
  id: 'manual-test-' + Date.now(),
  type: 'event',
  title: 'Direct Test Notification',
  message: 'This is a directly created test notification',
  priority: 'high',
  timestamp: new Date(),
  userId: '7', // Using the test user ID from our login
  destination: 'Test Destination',
  category: 'test',
  actionUrl: '/test',
  data: { read: false, manual: true }
};

console.log('Creating notification...');
console.log('Notification:', JSON.stringify(testNotification, null, 2));

// Send notification directly
try {
  notificationService.sendNotificationToUser('7', testNotification);
  console.log('✅ Direct notification created successfully');
  
  // Check if notification was stored
  const notifications = notificationService.getUserNotifications('7');
  console.log('Total notifications for user 7:', notifications.length);
  console.log('Notifications:', JSON.stringify(notifications, null, 2));
  
} catch (error) {
  console.error('❌ Error creating direct notification:', error);
  console.error('Error stack:', error.stack);
}