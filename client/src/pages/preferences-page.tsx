import React, { useEffect, useState, Suspense, lazy } from 'react';
import { useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ArrowLeft, User, Settings } from 'lucide-react';
import { LoadingIndicator } from '@/components/ui/loading-indicator';

// Lazy load components
const AIUserPreferences = lazy(() => import('@/components/ai-user-preferences'));
const UserProfile = lazy(() => import('@/components/user-profile'));

const PreferencesPage: React.FC = () => {
  const [, setLocation] = useLocation();
  const [loading, setLoading] = useState(true);
  const [hasPreferences, setHasPreferences] = useState(false);

  // 🔹 Check if user already has preferences
  useEffect(() => {
    const checkPreferences = async () => {
      try {
        const res = await fetch("/api/user/preferences");
        if (res.ok) {
          const data = await res.json();
          if (data && Object.keys(data).length > 0) {
            setHasPreferences(true);
            // Allow users to view and edit existing preferences
          }
        }
      } catch (err) {
        console.error("Error checking preferences:", err);
      } finally {
        setLoading(false);
      }
    };

    checkPreferences();
  }, [setLocation]);

  const handleGoBack = () => {
    setLocation('/');
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <LoadingIndicator />
        <span className="ml-2">Checking preferences...</span>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="max-w-6xl mx-auto px-4 py-4">
          <div className="flex items-center gap-4">
            <Button
              variant="outline"
              size="icon"
              onClick={handleGoBack}
              className="shrink-0"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <h1 className="text-2xl font-bold">Profile & Preferences</h1>
              <p className="text-muted-foreground">
                Manage your profile and customize your travel experience
              </p>
            </div>
          </div>
        </div>
      </div>
      
      <div className="max-w-6xl mx-auto px-4 py-6">
        <Tabs defaultValue="profile" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="profile" className="flex items-center gap-2">
              <User className="h-4 w-4" />
              User Profile
            </TabsTrigger>
            <TabsTrigger value="preferences" className="flex items-center gap-2">
              <Settings className="h-4 w-4" />
              Travel Preferences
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
        </Tabs>
      </div>
    </div>
  );
};

export default PreferencesPage;
