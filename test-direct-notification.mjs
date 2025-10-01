import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Try to load the compiled TypeScript file
const serverPath = join(__dirname, 'server');
const distPath = join(serverPath, 'dist');
const servicesPath = join(distPath, 'services');

console.log('Attempting to load notification service...');

try {
  // Try different possible paths for the compiled service
  const possiblePaths = [
    join(servicesPath, 'notificationService.js'),
    join(serverPath, 'services', 'notificationService.js'),
    join(distPath, 'notificationService.js'),
    join(__dirname, 'dist', 'services', 'notificationService.js')
  ];

  let notificationService;
  let loadedPath = null;

  for (const path of possiblePaths) {
    try {
      console.log(`Trying path: ${path}`);
      const module = require(path);
      if (module.notificationService) {
        notificationService = module.notificationService;
        loadedPath = path;
        break;
      }
    } catch (e) {
      console.log(`Failed to load from ${path}: ${e.message}`);
    }
  }

  if (!notificationService) {
    console.log('Could not find compiled notification service. Creating a mock test...');
    
    // Create a test notification object that matches the structure
    const testNotification = {
      id: `notif-test-${Date.now()}`,
      type: 'event',
      title: '🎉 Direct Test Notification',
      message: 'This notification was created directly via the notification service API',
      priority: 'medium',
      timestamp: new Date(),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours from now
      userId: '7',
      destination: 'Test City',
      category: 'test',
      actionUrl: 'http://localhost:3000/notifications',
      data: {
        test: true,
        createdBy: 'direct-api-test',
        read: false
      }
    };

    console.log('Test notification object created:');
    console.log(JSON.stringify(testNotification, null, 2));
    
    console.log('\nTo actually send this notification, you would call:');
    console.log('notificationService.sendNotificationToUser("7", testNotification);');
    
    // Try to call the API endpoint to create this notification
    console.log('\nAttempting to create notification via API...');
    
    try {
      const response = await fetch('http://localhost:5001/api/notifications', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(testNotification)
      });
      
      if (response.ok) {
        console.log('Notification created successfully via API!');
      } else {
        console.log(`API call failed: ${response.status} ${response.statusText}`);
        const errorText = await response.text();
        console.log('Error response:', errorText);
      }
    } catch (apiError) {
      console.log('API call failed:', apiError.message);
    }
    
  } else {
    console.log(`Successfully loaded notification service from: ${loadedPath}`);
    
    // Create test notification
    const testNotification = {
      id: `notif-test-${Date.now()}`,
      type: 'event',
      title: '🎉 Direct Test Notification',
      message: 'This notification was created directly via the notification service API',
      priority: 'medium',
      timestamp: new Date(),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours from now
      userId: '7',
      destination: 'Test City',
      category: 'test',
      actionUrl: 'http://localhost:3000/notifications',
      data: {
        test: true,
        createdBy: 'direct-api-test',
        read: false
      }
    };

    console.log('Sending test notification...');
    notificationService.sendNotificationToUser('7', testNotification);
    console.log('Test notification sent successfully!');
  }

} catch (error) {
  console.error('Error loading notification service:', error);
  console.log('\nMake sure the server is compiled and running.');
  console.log('Run: npm run build:server');
}