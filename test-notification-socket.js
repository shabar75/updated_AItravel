import { io } from 'socket.io-client';

// Connect to the notification WebSocket server
const socket = io('http://localhost:5001', {
  transports: ['websocket', 'polling']
});

socket.on('connect', () => {
  console.log('Connected to notification WebSocket server');
  
  // Authenticate with the test user
  socket.emit('authenticate', {
    userId: '7',
    token: 'test-token'
  });
});

socket.on('auth_status', (data) => {
  console.log('Auth status:', data);
  
  if (data.success) {
    console.log('Authentication successful, subscribing to notifications...');
    
    // Subscribe to notifications
    socket.emit('subscribe_notifications', {
      categories: ['travel', 'events', 'deals'],
      destinations: ['New York', 'London']
    });
  }
});

socket.on('subscription_status', (data) => {
  console.log('Subscription status:', data);
  
  if (data.success) {
    console.log('Subscribed to notifications, waiting for notifications...');
  }
});

socket.on('notification', (notification) => {
  console.log('Received notification:', notification);
});

socket.on('error', (error) => {
  console.error('WebSocket error:', error);
});

socket.on('disconnect', () => {
  console.log('Disconnected from WebSocket server');
});

// Keep the script running
setTimeout(() => {
  console.log('Keeping connection alive for 30 seconds...');
}, 30000);