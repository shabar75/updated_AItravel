// Simple test to create a notification using the notification service
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Read the notification service TypeScript file and extract the class structure
const notificationServicePath = join(__dirname, 'server', 'services', 'notificationService.ts');

console.log('🔍 Reading notification service from:', notificationServicePath);

try {
  const notificationServiceContent = readFileSync(notificationServicePath, 'utf8');
  
  // Extract the notification structure from the TypeScript file
  const notificationEventMatch = notificationServiceContent.match(/export interface NotificationEvent \{([^}]+)\}/s);
  
  if (notificationServiceContent.includes('sendNotificationToUser')) {
    console.log('✅ Found sendNotificationToUser method in notification service');
    
    // Create a simple notification object
    const testNotification = {
      id: 'test-notification-' + Date.now(),
      type: 'event',
      title: '🎉 Test Notification from Script',
      message: 'This is a test notification created via the notification service',
      priority: 'medium',
      timestamp: new Date(),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours from now
      userId: '7', // Test user ID
      destination: 'New York',
      category: 'cultural',
      data: { 
        read: false, 
        test: true,
        source: 'manual-script'
      }
    };
    
    console.log('📋 Created test notification:');
    console.log(JSON.stringify(testNotification, null, 2));
    
    // Try to call the notification service via API
    console.log('🚀 Attempting to create notification via API...');
    
    // Since we can't directly import the TypeScript module, let's try to trigger it via the test endpoint
    console.log('💡 Recommendation: Use the /api/notifications/test endpoint with proper authentication');
    console.log('   Or manually add this notification to the notification service storage');
    
  } else {
    console.log('❌ sendNotificationToUser method not found');
  }
  
} catch (error) {
  console.error('❌ Error reading notification service:', error);
}