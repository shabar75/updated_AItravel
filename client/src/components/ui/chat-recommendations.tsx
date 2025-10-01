import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from "./card";
import { Button } from "./button";
import { Badge } from "./badge";
import { Skeleton } from "./skeleton";
import { useToast } from "@/hooks/use-toast";
import { MapPin, Users, Star, Clock, Navigation } from "lucide-react";
import { apiRequest } from '@/lib/api';
import { socket, isConnected } from '@/lib/socket';

interface ChatRecommendation {
  roomId: string;
  roomName: string;
  category: string;
  participantCount: number;
  distance: number;
  matchScore: number;
  localTimeZone: string;
  commonInterests: string[];
  locationContext: {
    city: string;
    country: string;
    landmarks: string[];
  };
}

export function ChatRecommendations() {
  const [location, setLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [joiningRoom, setJoiningRoom] = useState<string | null>(null);
  const { toast } = useToast();
  
  const handleJoinRoom = (room: ChatRecommendation) => {
    if (!isConnected()) {
      toast({
        title: "Connection Error",
        description: "Not connected to chat server. Please try again.",
        variant: "destructive"
      });
      return;
    }
   
    setJoiningRoom(room.roomId);
   
    // Emit join_room event to the server
    socket.emit('join_room', {
      roomId: room.roomId,
      roomName: room.roomName
    });
   
    toast({
      title: "Joined Room",
      description: `You've joined ${room.roomName}`,
    });
   
    setJoiningRoom(null);
  };

  const {
    data: recommendations,
    isLoading,
    error,
    refetch
  } = useQuery<ChatRecommendation[]>({
    queryKey: ['/api/chat-recommendations', location],
    queryFn: async () => {
      if (!location) return [];
      const response = await apiRequest('POST', '/api/chat-recommendations', { location });
      return response.json();
    },
    enabled: !!location
  });

  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setLocation({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude
          });
        },
        (error) => {
          console.error('Error getting location:', error);
        }
      );
    }
  }, []);

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <Card key={i} className="p-4">
            <div className="space-y-2">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
              <Skeleton className="h-8 w-20" />
            </div>
          </Card>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-4">
        <p className="text-sm text-muted-foreground mb-2">
          Failed to load recommendations
        </p>
        <Button variant="outline" size="sm" onClick={() => refetch()}>
          Try Again
        </Button>
      </div>
    );
  }

  if (!recommendations || recommendations.length === 0) {
    return (
      <div className="text-center py-4">
        <p className="text-sm text-muted-foreground">
          No chat rooms available in your area
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {recommendations.map((room) => (
        <Card key={room.roomId} className="p-3 hover:shadow-md transition-shadow">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="font-medium text-sm">{room.roomName}</h4>
              <Badge variant="secondary" className="text-xs">
                {room.category}
              </Badge>
            </div>
            
            <div className="flex items-center gap-4 text-xs text-muted-foreground">
              <div className="flex items-center gap-1">
                <Users className="h-3 w-3" />
                {room.participantCount}
              </div>
              <div className="flex items-center gap-1">
                <MapPin className="h-3 w-3" />
                {room.distance}km
              </div>
              <div className="flex items-center gap-1">
                <Star className="h-3 w-3" />
                {Math.round(room.matchScore * 100)}%
              </div>
            </div>

            {room.commonInterests.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {room.commonInterests.slice(0, 3).map((interest) => (
                  <Badge key={interest} variant="outline" className="text-xs px-1 py-0">
                    {interest}
                  </Badge>
                ))}
              </div>
            )}

            <Button
              size="sm"
              variant="outline"
              className="w-full"
              onClick={() => handleJoinRoom(room)}
              disabled={joiningRoom === room.roomId}
            >
              {joiningRoom === room.roomId ? "Joining..." : "Join Room"}
            </Button>
          </div>
        </Card>
      ))}
    </div>
  );
}