// Simple approach: Try to create a notification by calling the server directly
console.log('Creating notification via direct server call...');

// Create a simple notification object
const notification = {
  id: `notif-simple-${Date.now()}`,
  type: 'event',
  title: '🎉 Simple Test Notification',
  message: 'This is a simple test notification created via direct API call',
  priority: 'medium',
  timestamp: new Date(),
  userId: '7',
  destination: 'Test City',
  category: 'test',
  data: { read: false, test: true }
};

console.log('Notification object:', JSON.stringify(notification, null, 2));

// Try different approaches to create this notification

// Approach 1: Try to create it as a manual event
async function tryManualEvent() {
  console.log('\n1. Trying manual event approach...');
  try {
    const response = await fetch('http://localhost:5001/api/events/manual', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: notification.title,
        description: notification.message,
        type: notification.category,
        location: { city: notification.destination },
        userId: notification.userId
      })
    });
    
    if (response.ok) {
      console.log('✅ Manual event created successfully!');
      const result = await response.json();
      console.log('Response:', result);
      return true;
    } else {
      console.log(`❌ Manual event failed: ${response.status} ${response.statusText}`);
      const errorText = await response.text();
      console.log('Error:', errorText.substring(0, 200));
      return false;
    }
  } catch (error) {
    console.log('❌ Manual event error:', error.message);
    return false;
  }
}

// Approach 2: Try to trigger notification via admin endpoint
async function tryAdminNotification() {
  console.log('\n2. Trying admin notification approach...');
  try {
    const response = await fetch('http://localhost:5001/api/admin/notifications', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(notification)
    });
    
    if (response.ok) {
      console.log('✅ Admin notification created successfully!');
      const result = await response.json();
      console.log('Response:', result);
      return true;
    } else {
      console.log(`❌ Admin notification failed: ${response.status} ${response.statusText}`);
      const errorText = await response.text();
      console.log('Error:', errorText.substring(0, 200));
      return false;
    }
  } catch (error) {
    console.log('❌ Admin notification error:', error.message);
    return false;
  }
}

// Approach 3: Try to create a system notification
async function trySystemNotification() {
  console.log('\n3. Trying system notification approach...');
  try {
    const response = await fetch('http://localhost:5001/api/notifications/system', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        title: notification.title,
        message: notification.message,
        type: notification.type,
        priority: notification.priority,
        userId: notification.userId
      })
    });
    
    if (response.ok) {
      console.log('✅ System notification created successfully!');
      const result = await response.json();
      console.log('Response:', result);
      return true;
    } else {
      console.log(`❌ System notification failed: ${response.status} ${response.statusText}`);
      const errorText = await response.text();
      console.log('Error:', errorText.substring(0, 200));
      return false;
    }
  } catch (error) {
    console.log('❌ System notification error:', error.message);
    return false;
  }
}

// Run all approaches
async function runAllApproaches() {
  const results = await Promise.allSettled([
    tryManualEvent(),
    tryAdminNotification(),
    trySystemNotification()
  ]);
  
  console.log('\n📊 Results summary:');
  results.forEach((result, index) => {
    const approach = ['Manual Event', 'Admin Notification', 'System Notification'][index];
    console.log(`${approach}: ${result.status === 'fulfilled' && result.value ? '✅ Success' : '❌ Failed'}`);
  });
  
  // Final check
  console.log('\n🔍 Final notification check...');
  try {
    const response = await fetch('http://localhost:5001/api/notifications', {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      }
    });
    
    if (response.ok) {
      const data = await response.json();
      console.log(`Final notification count: ${data.count}`);
      if (data.count > 0) {
        console.log('🎉 Notifications found!', data.notifications);
      }
    }
  } catch (error) {
    console.log('Final check error:', error.message);
  }
}

runAllApproaches().then(() => {
  console.log('\n🎯 All approaches completed!');
});