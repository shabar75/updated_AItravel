const CACHE_NAME = 'travelai-v1.0.0';
const STATIC_CACHE_NAME = 'travelai-static-v1.0.0'; 
const DYNAMIC_CACHE_NAME = 'travelai-dynamic-v1.0.0';

// Assets to cache on install
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icons/icon-192x192.png',
  '/icons/icon-512x512.png'
];

// API endpoints that can be safely cached (excluding sensitive data)
const CACHEABLE_APIS = [
  '/api/health',
  '/api/validate-emergency-numbers'
];

// Install event - cache static assets
self.addEventListener('install', (event) => {
  console.log('Service Worker: Installing...');
  event.waitUntil(
    caches.open(STATIC_CACHE_NAME)
      .then((cache) => {
        console.log('Service Worker: Caching static assets');
        return cache.addAll(STATIC_ASSETS);
      })
      .then(() => {
        console.log('Service Worker: Static assets cached');
        return self.skipWaiting();
      })
      .catch((error) => {
        console.error('Service Worker: Error caching static assets:', error);
      })
  );
});

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
  console.log('Service Worker: Activating...');
  event.waitUntil(
    caches.keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames.map((cacheName) => {
            if (cacheName !== STATIC_CACHE_NAME && cacheName !== DYNAMIC_CACHE_NAME) {
              console.log('Service Worker: Deleting old cache:', cacheName);
              return caches.delete(cacheName);
            }
          })
        );
      })
      .then(() => {
        console.log('Service Worker: Activated');
        return self.clients.claim();
      })
  );
});

// Fetch event - serve from cache, fallback to network
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  
  // Skip non-GET requests
  if (request.method !== 'GET') {
    return;
  }
  
  // Skip chrome-extension and other non-http requests
  if (!url.protocol.includes('http')) {
    return;
  }

  event.respondWith(
    caches.match(request)
      .then((cachedResponse) => {
        // Return cached version if available
        if (cachedResponse) {
          console.log('Service Worker: Serving from cache:', request.url);
          return cachedResponse;
        }

        // Fetch from network
        return fetch(request)
          .then((networkResponse) => {
            // Don't cache if not a valid response
            if (!networkResponse || networkResponse.status !== 200 || networkResponse.type !== 'basic') {
              return networkResponse;
            }

            // Clone the response since it can only be used once
            const responseToCache = networkResponse.clone();
            
            // Determine which cache to use
            let targetCache = DYNAMIC_CACHE_NAME;
            
            // Cache static assets in static cache
            if (STATIC_ASSETS.some(asset => request.url.includes(asset))) {
              targetCache = STATIC_CACHE_NAME;
            }
            
            // Cache API responses that are safe to cache
            if (CACHEABLE_APIS.some(api => request.url.includes(api))) {
              caches.open(targetCache)
                .then((cache) => {
                  console.log('Service Worker: Caching API response:', request.url);
                  cache.put(request, responseToCache);
                });
            }
            // Cache static resources (images, css, js)
            else if (request.url.includes('/icons/') || 
                     request.url.includes('.css') || 
                     request.url.includes('.js') ||
                     request.url.includes('.png') ||
                     request.url.includes('.jpg') ||
                     request.url.includes('.svg')) {
              caches.open(targetCache)
                .then((cache) => {
                  console.log('Service Worker: Caching resource:', request.url);
                  cache.put(request, responseToCache);
                });
            }

            return networkResponse;
          })
          .catch((error) => {
            console.log('Service Worker: Network request failed:', error);
            
            // Return offline page for navigation requests
            if (request.destination === 'document') {
              return caches.match('/index.html');
            }
            
            // Return a generic offline response for other requests
            return new Response('Offline', {
              status: 503,
              statusText: 'Service Unavailable'
            });
          });
      })
  );
});

// Background sync for offline actions
self.addEventListener('sync', (event) => {
  console.log('Service Worker: Background sync triggered:', event.tag);
  
  if (event.tag === 'background-sync') {
    event.waitUntil(
      // Handle offline actions here
      Promise.resolve()
    );
  }
});

// Enhanced push notification handling
self.addEventListener('push', (event) => {
  console.log('Service Worker: Push notification received');
  
  let notificationData;
  try {
    notificationData = event.data ? event.data.json() : {
      title: 'TravelAI',
      body: 'You have a new travel update!',
      type: 'general'
    };
  } catch (error) {
    console.error('Service Worker: Error parsing push data:', error);
    notificationData = {
      title: 'TravelAI',
      body: event.data ? event.data.text() : 'You have a new travel update!',
      type: 'general'
    };
  }

  // Configure notification based on type
  const options = {
    body: notificationData.body,
    title: notificationData.title || 'TravelAI',
    icon: notificationData.icon || '/icons/icon-192x192.png',
    badge: notificationData.badge || '/icons/icon-72x72.png',
    tag: notificationData.tag || `travel-${notificationData.type || 'general'}`,
    requireInteraction: notificationData.requireInteraction || false,
    vibrate: notificationData.vibrate || [200, 100, 200],
    data: notificationData.data || {},
    actions: getNotificationActions(notificationData.type),
    image: notificationData.image,
    timestamp: notificationData.timestamp || Date.now()
  };

  // Add expiration for time-sensitive notifications
  if (notificationData.expiresAt) {
    options.data.expiresAt = notificationData.expiresAt;
  }

  event.waitUntil(
    self.registration.showNotification(options.title, options)
  );
});

// Enhanced notification click handling
self.addEventListener('notificationclick', (event) => {
  console.log('Service Worker: Notification clicked', event);
  
  event.notification.close();
  
  const notificationData = event.notification.data || {};
  
  // Handle different actions
  if (event.action === 'view') {
    event.waitUntil(
      clients.openWindow(notificationData.actionUrl || '/')
    );
  } else if (event.action === 'book') {
    event.waitUntil(
      clients.openWindow(notificationData.bookingUrl || '/booking')
    );
  } else if (event.action === 'details') {
    event.waitUntil(
      clients.openWindow(notificationData.detailsUrl || '/')
    );
  } else {
    // Default action - open main app
    event.waitUntil(
      clients.openWindow(notificationData.actionUrl || '/')
    );
  }
});

// Handle notification close events
self.addEventListener('notificationclose', (event) => {
  console.log('Service Worker: Notification closed');
  
  // Clean up any temporary data
  const notificationData = event.notification.data || {};
  if (notificationData.cleanup) {
    // Perform cleanup if needed
  }
});

// Helper function to get notification actions based on type
function getNotificationActions(type) {
  switch (type) {
    case 'event':
      return [
        { action: 'view', title: 'View Event' },
        { action: 'dismiss', title: 'Dismiss' }
      ];
    case 'booking_reminder':
      return [
        { action: 'book', title: 'Book Now' },
        { action: 'view', title: 'View Details' }
      ];
    case 'price_alert':
      return [
        { action: 'view', title: 'View Deal' },
        { action: 'dismiss', title: 'Dismiss' }
      ];
    case 'weather_advisory':
      return [
        { action: 'details', title: 'View Details' },
        { action: 'dismiss', title: 'Dismiss' }
      ];
    default:
      return [
        { action: 'view', title: 'View Details' },
        { action: 'dismiss', title: 'Dismiss' }
      ];
  }
}

// Background sync for pending notifications
self.addEventListener('sync', (event) => {
  console.log('Service Worker: Background sync triggered:', event.tag);
  
  if (event.tag === 'sync-notifications') {
    event.waitUntil(syncPendingNotifications());
  } else if (event.tag === 'background-sync') {
    event.waitUntil(handleOfflineActions());
  }
});

// Sync pending notifications when back online
async function syncPendingNotifications() {
  try {
    // Get pending notifications from IndexedDB or cache
    const pendingNotifications = await getPendingNotifications();
    
    for (const notification of pendingNotifications) {
      try {
        await self.registration.showNotification(notification.title, notification.options);
        await removePendingNotification(notification.id);
      } catch (error) {
        console.error('Service Worker: Error showing pending notification:', error);
      }
    }
  } catch (error) {
    console.error('Service Worker: Error syncing pending notifications:', error);
  }
}

// Handle offline actions
async function handleOfflineActions() {
  // Process any offline actions that were queued
  console.log('Service Worker: Processing offline actions');
}

// Helper functions for managing pending notifications
async function getPendingNotifications() {
  // Implementation would typically use IndexedDB
  return [];
}

async function removePendingNotification(id) {
  // Implementation would typically use IndexedDB
  console.log('Service Worker: Removing pending notification:', id);
}

// Handle push subscription changes
self.addEventListener('pushsubscriptionchange', (event) => {
  console.log('Service Worker: Push subscription changed');
  
  event.waitUntil(
    // Resubscribe to push notifications
    self.registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: process.env.VAPID_PUBLIC_KEY
    }).then(async (subscription) => {
      // Send new subscription to server
      await fetch('/api/notifications/push-subscription', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subscription })
      });
    }).catch((error) => {
      console.error('Service Worker: Error resubscribing to push:', error);
    })
  );
});