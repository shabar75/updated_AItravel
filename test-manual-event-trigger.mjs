// Create a manual event to trigger notifications
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

console.log('Creating manual event to trigger notifications...');

// Create a manual event that matches the EventData structure
const manualEvent = {
  id: `event-test-${Date.now()}`,
  name: '🎉 Test Cultural Event',
  description: 'This is a test cultural event to trigger notifications',
  type: 'cultural',
  categories: ['cultural', 'entertainment'],
  startDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000), // 2 days from now
  endDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000), // 3 days from now
  location: {
    city: 'Tokyo',
    country: 'Japan',
    coordinates: { lat: 35.6762, lng: 139.6503 }
  },
  bookingUrl: 'https://example.com/booking',
  price: {
    amount: 50,
    currency: 'USD'
  },
  rating: 4.5,
  image: 'https://example.com/image.jpg'
};

console.log('Manual event created:');
console.log(JSON.stringify(manualEvent, null, 2));

// Try to trigger this event via the notification service API
console.log('\nAttempting to trigger event via API...');

try {
  // First, let's try to call the notification service directly
  const response = await fetch('http://localhost:5001/api/notifications/trigger-event', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      event: manualEvent,
      userId: '7'
    })
  });
  
  if (response.ok) {
    console.log('Event triggered successfully via API!');
    const result = await response.json();
    console.log('Response:', result);
  } else {
    console.log(`API call failed: ${response.status} ${response.statusText}`);
    const errorText = await response.text();
    console.log('Error response:', errorText);
  }
} catch (apiError) {
  console.log('API call failed:', apiError.message);
  console.log('The trigger-event endpoint might not exist. Let\'s try a different approach.');
}

// Alternative approach: Try to create a trip that would trigger notifications
console.log('\nTrying alternative approach: Creating a trip...');

try {
  const tripResponse = await fetch('http://localhost:5001/api/ai/trip-plan', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      destination: 'Tokyo, Japan',
      startDate: '2024-01-15',
      endDate: '2024-01-18',
      preferences: {
        pace: 'moderate',
        interests: ['culture', 'food'],
        budget: 'moderate',
        tripType: 'leisure'
      }
    })
  });
  
  if (tripResponse.ok) {
    console.log('Trip created successfully! This should trigger notifications.');
    const tripResult = await tripResponse.json();
    console.log('Trip response:', tripResult);
  } else {
    console.log(`Trip creation failed: ${tripResponse.status} ${tripResponse.statusText}`);
    const errorText = await tripResponse.text();
    console.log('Trip error response:', errorText.substring(0, 500));
  }
} catch (tripError) {
  console.log('Trip creation failed:', tripError.message);
}

console.log('\nScript completed. Check your notifications!');