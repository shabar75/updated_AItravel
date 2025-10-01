// Test script to add a manual event which should trigger a notification
import { notificationService } from './server/services/notificationService.js';

// Create a test event that should trigger a notification
const testEvent = {
  id: 'manual-test-event-' + Date.now(),
  name: 'Test Event in New York',
  description: 'A test event to trigger notifications',
  type: 'cultural',
  startDate: new Date(Date.now() + 24 * 60 * 60 * 1000), // Tomorrow
  endDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000), // Day after tomorrow
  location: {
    city: 'New York',
    country: 'USA',
    venue: 'Test Venue'
  },
  categories: ['culture', 'test'],
  price: {
    min: 10,
    max: 50,
    currency: 'USD'
  },
  tags: ['test', 'notification', 'manual']
};

console.log('Adding manual event...');
console.log('Event:', JSON.stringify(testEvent, null, 2));

try {
  // Add the manual event - this should trigger notifications
  notificationService.addManualEvent(testEvent);
  console.log('✅ Manual event added successfully');
  
  // Wait a bit to see if notifications are created
  setTimeout(() => {
    console.log('Checking for notifications...');
    // This would check for notifications, but since we don't have a specific user,
    // let's just confirm the event was added
    console.log('Manual event addition completed');
  }, 2000);
  
} catch (error) {
  console.error('❌ Error adding manual event:', error);
  console.error('Error stack:', error.stack);
}