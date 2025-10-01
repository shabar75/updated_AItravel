import React, { useState, Suspense, lazy } from 'react';
import { useAuth } from '@/hooks/use-auth';
import DashboardNav from '@/components/layout/dashboard-nav';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ArrowLeft, User, Phone, Mail, Shield, Settings, CreditCard, History, Contact, Bell } from 'lucide-react';
import { useLocation } from 'wouter';
import { LoadingIndicator } from '@/components/ui/loading-indicator';
import SlideshowBackground from '@/components/ui/slideshowbackground';

// Lazy load components
const UserProfile = lazy(() => import('@/components/user-profile'));
const AIUserPreferences = lazy(() => import('@/components/ai-user-preferences'));
const NotificationSettings = lazy(() => import('@/components/ui/notification-bell').then(module => ({ default: module.NotificationSettings })));

// Import page navigation
import { PageNavigation } from '@/components/ui/page-navigation';

const ProfilePage: React.FC = () => {
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const [activeTab, setActiveTab] = useState<'profile' | 'preferences' | 'notifications' | 'account'>('profile');

  const handleGoBack = () => {
    setLocation('/');
  };

  return (
    <div className="flex h-screen relative">
      <SlideshowBackground travelType="adventure" />
      
      {/* Sidebar Navigation */}
      <aside className="w-64 border-r z-10 bg-white/80 backdrop-blur-sm">
        <DashboardNav />
      </aside>
      
      {/* Main Content */}
      <main className="flex-1 overflow-y-auto p-8 z-10">
        <div className="max-w-4xl mx-auto space-y-6">
          {/* Page Navigation */}
          <PageNavigation variant="minimal" showTitle={false} className="mb-4" />
          {/* Header */}
          <div className="flex items-center justify-between">
            <Button
              variant="ghost"
              onClick={handleGoBack}
              className="flex items-center gap-2"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Dashboard
            </Button>
            <h1 className="text-2xl font-bold text-gray-900">Profile Settings</h1>
            <div></div> {/* Spacer for centering */}
          </div>

          {/* User Info Summary */}
          <Card className="bg-white/80 backdrop-blur-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="h-5 w-5" />
                Account Overview
              </CardTitle>
              <CardDescription>
                Your account information and verification status
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-blue-100 rounded-lg">
                    <User className="h-4 w-4 text-blue-600" />
                  </div>
                  <div>
                    <p className="text-sm text-gray-500">Username</p>
                    <p className="font-medium">{user?.username || 'Not set'}</p>
                  </div>
                </div>
                
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-green-100 rounded-lg">
                    <Mail className="h-4 w-4 text-green-600" />
                  </div>
                  <div>
                    <p className="text-sm text-gray-500">Email</p>
                    <p className="font-medium">{user?.email || 'Not set'}</p>
                    {user?.email_verified && (
                      <p className="text-xs text-green-600 flex items-center gap-1">
                        <Shield className="h-3 w-3" />
                        Verified
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="p-2 bg-purple-100 rounded-lg">
                    <Phone className="h-4 w-4 text-purple-600" />
                  </div>
                  <div>
                    <p className="text-sm text-gray-500">Phone</p>
                    <p className="font-medium">{user?.phone_number || 'Not set'}</p>
                    {user?.phone_verified && (
                      <p className="text-xs text-green-600 flex items-center gap-1">
                        <Shield className="h-3 w-3" />
                        Verified
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Tabs for different sections */}
          <div className="bg-white/80 backdrop-blur-sm rounded-lg">
            <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as any)} className="w-full">
              <TabsList className="grid w-full grid-cols-4">
                <TabsTrigger value="profile" className="flex items-center gap-2">
                  <User className="h-4 w-4" />
                  User Profile
                </TabsTrigger>
                <TabsTrigger value="preferences" className="flex items-center gap-2">
                  <Settings className="h-4 w-4" />
                  Travel Preferences
                </TabsTrigger>
                <TabsTrigger value="notifications" className="flex items-center gap-2">
                  <Bell className="h-4 w-4" />
                  Notifications
                </TabsTrigger>
                <TabsTrigger value="account" className="flex items-center gap-2">
                  <Shield className="h-4 w-4" />
                  Account Settings
                </TabsTrigger>
              </TabsList>
              
              <TabsContent value="profile" className="mt-6">
                <Suspense fallback={
                  <div className="flex items-center justify-center p-8">
                    <LoadingIndicator />
                    <span className="ml-2">Loading profile...</span>
                  </div>
                }>
                  <UserProfile />
                </Suspense>
              </TabsContent>
              
              <TabsContent value="preferences" className="mt-6">
                <Suspense fallback={
                  <div className="flex items-center justify-center p-8">
                    <LoadingIndicator />
                    <span className="ml-2">Loading preferences...</span>
                  </div>
                }>
                  <AIUserPreferences />
                </Suspense>
              </TabsContent>
              
              <TabsContent value="notifications" className="mt-6">
                <Suspense fallback={
                  <div className="flex items-center justify-center p-8">
                    <LoadingIndicator />
                    <span className="ml-2">Loading notification settings...</span>
                  </div>
                }>
                  <NotificationSettings />
                </Suspense>
              </TabsContent>
              
              <TabsContent value="account" className="mt-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Account Settings</CardTitle>
                    <CardDescription>
                      Manage your account security and additional settings
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      <Button 
                        variant="outline" 
                        onClick={() => setLocation('/security')}
                        className="w-full justify-start"
                      >
                        <Shield className="mr-2 h-4 w-4" />
                        Security Settings
                      </Button>
                      <Button 
                        variant="outline" 
                        onClick={() => setLocation('/payment-methods')}
                        className="w-full justify-start"
                      >
                        <CreditCard className="mr-2 h-4 w-4" />
                        Payment Methods
                      </Button>
                      <Button 
                        variant="outline" 
                        onClick={() => setLocation('/booking-history')}
                        className="w-full justify-start"
                      >
                        <History className="mr-2 h-4 w-4" />
                        Booking History
                      </Button>
                      <Button 
                        variant="outline" 
                        onClick={() => setLocation('/contacts')}
                        className="w-full justify-start"
                      >
                        <Contact className="mr-2 h-4 w-4" />
                        Contacts
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </main>
    </div>
  );
};

export default ProfilePage;