import { useState, useRef, useEffect } from "react";
import { useAuth } from '@/hooks/use-auth';
import { useMutation } from '@tanstack/react-query';
import { useLocation } from 'wouter';
import { motion, AnimatePresence } from 'framer-motion';
import { SendHorizonal, Loader2, Bot, User, MapPin, Calendar, Activity, Info, Mic, MicOff, Globe, Clock, DollarSign, Plane, Volume2, VolumeX, X, Search, Lightbulb, Sparkles, Compass, Star } from 'lucide-react';
import { Input } from './input';
import { Button } from './button';
import { ScrollArea } from './scroll-area';
import { apiRequest } from '@/lib/api';

interface ChatMessage {
  role: 'assistant' | 'user';
  content: string;
  timestamp: Date;
  messageType?: 'general' | 'recommendation' | 'booking' | 'planning' | 'proactive';
  suggestions?: string[];
  entities?: {
    locations?: string[];
    dates?: string[];
    activities?: string[];
    preferences?: string[];
  };
  recommendations?: {
    destination: string;
    reason: string;
    bestTimeToVisit: string;
    estimatedBudget: number;
    activities: string[];
    localInsights?: {
      culturalNotes: string[];
      bestTimeToVisit: string;
      localCustoms: string[];
      weatherTips: string[];
    };
    practicalInfo?: {
      visaRequirements: string;
      transportationOptions: string[];
      safetyTips: string[];
      recommendedAreas: string[];
    };
  }[];
  smartBooking?: {
    type: 'flight' | 'hotel' | 'package';
    provider: string;
    description: string;
    estimatedPrice: number;
    savings?: {
      amount: number;
      percentage: number;
      comparison: string;
    };
    timing?: {
      bestBookingWindow: string;
      priceAlert: string;
    };
    features?: string[];
    alternatives?: {
      option: string;
      priceChange: number;
      tradeoffs: string[];
    }[];
  }[];
  context?: {
    previousQuery?: string;
    relatedTopics?: string[];
    followUpQuestions?: string[];
    conversationPhase?: 'discovery' | 'planning' | 'booking' | 'confirmation';
  };
}

interface TravelChatbotProps {
  isOpen: boolean;
}

// export function TravelChatbot() {
//   const { user } = useAuth();
//   const [messages, setMessages] = useState<ChatMessage[]>([
//     {
//       role: 'assistant',
//       content: "👋 Hello! " + user?.username + ", I'm your AI travel companion. I specialize in:\n\n" +
//         "🌍 Creating personalized travel plans\n" +
//         "🏨 Finding perfect accommodations\n" +
//         "🍴 Recommending local cuisine\n" +
//         "🎭 Sharing cultural insights\n" +
//         "💰 Managing travel budgets\n" +
//         "✈️ Booking transportation\n\n" +
//         "You can either type or use voice commands. How may I assist with your travel plans today?",
//       timestamp: new Date(),
//       suggestions: [
//         "✈️ Plan a trip",
//         "🌟 Best destinations",
//         "🎭 Local experiences",
//         "💰 Budget advice"
//       ]
//     }
//   ]);
//   const [inputValue, setInputValue] = useState('');
//   const [isListening, setIsListening] = useState(false);
//   const scrollAreaRef = useRef<HTMLDivElement>(null);
//   const inputRef = useRef<HTMLInputElement>(null);
//   const recognition = useRef<any>(null);

//   useEffect(() => {
//     if ('webkitSpeechRecognition' in window) {
//       const SpeechRecognition = window.webkitSpeechRecognition;
//       recognition.current = new SpeechRecognition();
//       recognition.current.continuous = false;
//       recognition.current.interimResults = false;
//       recognition.current.lang = 'en-US';

//       recognition.current.onresult = (event: any) => {
//         const transcript = event.results[0][0].transcript;
//         setInputValue(transcript);
//         handleSend(transcript);
//       };

//       recognition.current.onend = () => {
//         setIsListening(false);
//       };

//       recognition.current.onerror = (event: any) => {
//         console.error('Speech recognition error:', event.error);
//         setIsListening(false);
//       };
//     }
//   }, []);

//   const toggleVoiceInput = () => {
//     if (!recognition.current) {
//       console.warn('Speech recognition not supported');
//       return;
//     }

//     if (isListening) {
//       recognition.current.stop();
//     } else {
//       recognition.current.start();
//       setIsListening(true);
//     }
//   };

//   const chatMutation = useMutation({
//     mutationFn: async (message: string) => {
//       const chatHistory = messages.map(msg => ({
//         role: msg.role,
//         content: msg.content
//       }));

//       const response = await apiRequest('POST', '/api/chatbot', {
//         message,
//         chatHistory,
//         preferences: user?.preferences
//       });
//       return response.json();
//     },
//     onSuccess: (data) => {
//       const newMessage: ChatMessage = {
//         role: 'assistant',
//         content: data.response.message,
//         timestamp: new Date(),
//         suggestions: data.response.suggestions,
//         entities: data.response.entities,
//         recommendations: data.response.recommendations,
//         context: data.response.context
//       };
//       setMessages(prev => [...prev, newMessage]);

//       if (data.response.context?.followUpQuestions?.length > 0) {
//         speakResponse(data.response.message);
//       }
//     }
//   });

//   const speakResponse = (text: string) => {
//     if ('speechSynthesis' in window) {
//       const utterance = new SpeechSynthesisUtterance(text);
//       utterance.lang = 'en-US';
//       utterance.rate = 1;
//       utterance.pitch = 1;
//       window.speechSynthesis.speak(utterance);
//     }
//   };

//   const handleSend = async (text?: string) => {
//     const messageToSend = text || inputValue;
//     if (!messageToSend.trim()) return;

//     const userMessage: ChatMessage = {
//       role: 'user',
//       content: messageToSend,
//       timestamp: new Date()
//     };

//     setMessages(prev => [...prev, userMessage]);
//     setInputValue('');
//     await chatMutation.mutate(messageToSend);
//   };

//   const handleSuggestionClick = (suggestion: string) => {
//     setInputValue(suggestion);
//     inputRef.current?.focus();
//   };

//   useEffect(() => {
//     if (scrollAreaRef.current) {
//       scrollAreaRef.current.scrollTop = scrollAreaRef.current.scrollHeight;
//     }
//   }, [messages]);

//   return (
//     <div className="absolute inset-0 flex flex-col">
//       <ScrollArea ref={scrollAreaRef} className="flex-1 px-8 py-6">
//         <AnimatePresence initial={false}>
//           {messages.map((message, index) => (
//             <motion.div
//               key={index}
//               initial={{ opacity: 0, y: 20 }}
//               animate={{ opacity: 1, y: 0 }}
//               exit={{ opacity: 0, y: -20 }}
//               className={`flex gap-4 mb-8 ${
//                 message.role === 'user' ? 'justify-end' : 'justify-start'
//               }`}
//             >
//               <div
//                 className={`flex gap-4 max-w-[85%] ${
//                   message.role === 'user' ? 'flex-row-reverse' : 'flex-row'
//                 }`}
//               >
//                 <div
//                   className={`w-12 h-12 rounded-full flex items-center justify-center ${
//                     message.role === 'user' ? 'bg-primary' : 'bg-primary/10'
//                   }`}
//                 >
//                   {message.role === 'user' ? (
//                     <User className="w-6 h-6 text-primary-foreground" />
//                   ) : (
//                     <Bot className="w-6 h-6 text-primary" />
//                   )}
//                 </div>
//                 <div
//                   className={`rounded-lg p-6 ${
//                     message.role === 'user'
//                       ? 'bg-primary text-primary-foreground'
//                       : 'bg-muted/50'
//                   }`}
//                 >
//                   <p className="text-sm whitespace-pre-wrap leading-relaxed">{message.content}</p>

//                   {message.entities && (
//                     <div className="mt-4 space-y-2 text-sm opacity-90">
//                       {message.entities.locations && message.entities.locations.length > 0 && (
//                         <div className="flex items-center gap-2">
//                           <Globe className="w-4 h-4" />
//                           <span>{message.entities.locations.join(', ')}</span>
//                         </div>
//                       )}
//                       {message.entities.dates && message.entities.dates.length > 0 && (
//                         <div className="flex items-center gap-2">
//                           <Clock className="w-4 h-4" />
//                           <span>{message.entities.dates.join(', ')}</span>
//                         </div>
//                       )}
//                       {message.entities.activities && message.entities.activities.length > 0 && (
//                         <div className="flex items-center gap-2">
//                           <Activity className="w-4 h-4" />
//                           <span>{message.entities.activities.join(', ')}</span>
//                         </div>
//                       )}
//                     </div>
//                   )}

//                   {message.recommendations && message.recommendations.length > 0 && (
//                     <div className="mt-6 space-y-4">
//                       {message.recommendations.map((rec, idx) => (
//                         <div key={idx} className="bg-background/5 rounded-lg p-4">
//                           <div className="flex items-center gap-2 text-base font-medium">
//                             <Globe className="w-5 h-5" />
//                             {rec.destination}
//                           </div>
//                           <p className="mt-2 text-sm opacity-90">{rec.reason}</p>
//                           <div className="mt-3 flex items-center gap-6 text-sm">
//                             <span className="flex items-center gap-2">
//                               <Clock className="w-4 h-4" />
//                               {rec.bestTimeToVisit}
//                             </span>
//                             <span className="flex items-center gap-2">
//                               <DollarSign className="w-4 h-4" />
//                               {rec.estimatedBudget}
//                             </span>
//                           </div>
//                           {rec.localInsights && (
//                             <div className="mt-4 text-sm">
//                               <div className="flex items-center gap-2 mb-2">
//                                 <Info className="w-4 h-4" />
//                                 <span className="font-medium">Local Insights</span>
//                               </div>
//                               <ul className="list-disc list-inside space-y-1 opacity-90">
//                                 {rec.localInsights.culturalNotes.slice(0, 2).map((note, i) => (
//                                   <li key={i}>{note}</li>
//                                 ))}
//                               </ul>
//                             </div>
//                           )}
//                         </div>
//                       ))}
//                     </div>
//                   )}

//                   {message.suggestions && (
//                     <div className="mt-4 flex flex-wrap gap-2">
//                       {message.suggestions.map((suggestion, idx) => (
//                         <button
//                           key={idx}
//                           onClick={() => handleSuggestionClick(suggestion)}
//                           className="text-sm px-4 py-2 rounded-full bg-background/10 hover:bg-background/20 transition-colors"
//                         >
//                           {suggestion}
//                         </button>
//                       ))}
//                     </div>
//                   )}

//                   {message.context?.followUpQuestions && (
//                     <div className="mt-4 text-sm">
//                       <p className="font-medium opacity-75">Related questions:</p>
//                       <ul className="mt-2 space-y-2">
//                         {message.context.followUpQuestions.map((q, i) => (
//                           <li
//                             key={i}
//                             className="cursor-pointer hover:underline opacity-90 flex items-center gap-2"
//                             onClick={() => handleSuggestionClick(q)}
//                           >
//                             <Plane className="w-3 h-3" />
//                             {q}
//                           </li>
//                         ))}
//                       </ul>
//                     </div>
//                   )}
//                 </div>
//               </div>
//             </motion.div>
//           ))}
//           {chatMutation.isPending && (
//             <motion.div
//               initial={{ opacity: 0, y: 20 }}
//               animate={{ opacity: 1, y: 0 }}
//               className="flex gap-4 mb-4"
//             >
//               <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
//                 <Loader2 className="w-6 h-6 text-primary animate-spin" />
//               </div>
//               <div className="rounded-lg p-6 bg-muted/50">
//                 <div className="flex gap-2">
//                   <span className="animate-bounce">•</span>
//                   <span className="animate-bounce" style={{ animationDelay: '0.2s' }}>•</span>
//                   <span className="animate-bounce" style={{ animationDelay: '0.4s' }}>•</span>
//                 </div>
//               </div>
//             </motion.div>
//           )}
//         </AnimatePresence>
//       </ScrollArea>

//       <div className="p-6 border-t bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
//         <div className="flex gap-2">
//           <Input
//             ref={inputRef}
//             value={inputValue}
//             onChange={(e) => setInputValue(e.target.value)}
//             onKeyPress={(e) => e.key === 'Enter' && handleSend()}
//             placeholder="Ask me anything about your travel plans..."
//             className="flex-1"
//           />
//           <Button
//             variant="outline"
//             size="icon"
//             className={`transition-colors ${isListening ? 'bg-red-100 hover:bg-red-200' : ''}`}
//             onClick={toggleVoiceInput}
//           >
//             {isListening ? (
//               <MicOff className="w-4 h-4" />
//             ) : (
//               <Mic className="w-4 h-4" />
//             )}
//           </Button>
//           <Button
//             onClick={() => handleSend()}
//             disabled={chatMutation.isPending || !inputValue.trim()}
//             size="icon"
//           >
//             {chatMutation.isPending ? (
//               <Loader2 className="w-4 h-4 animate-spin" />
//             ) : (
//               <SendHorizonal className="w-4 h-4" />
//             )}
//           </Button>
//         </div>
//       </div>
//     </div>
//   );
// }

export function TravelChatbot({ isOpen }: TravelChatbotProps) {
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      content:
        "👋 Hello! " +
        (user?.username || 'Traveler') +
        ", I'm your AI travel assistant, here to make your trip planning effortless and exciting! I can help you with:\n\n" +
        "🌍 Discover perfect destinations\n" +
        "📅 Plan detailed itineraries\n" +
        "💰 Find the best deals and booking strategies\n" +
        "🎯 Get personalized recommendations\n" +
        "🎭 Explore local culture and hidden gems\n" +
        "✈️ Smart booking intelligence\n\n" +
        "Just tell me what you're looking for - whether it's a relaxing beach getaway, an adventurous mountain trek, a cultural city exploration, or anything in between! What kind of journey are you dreaming of?",
      timestamp: new Date(),
      messageType: 'general',
      suggestions: [
        "✈️ Plan a trip",
        "🌟 Best destinations",
        "🎭 Local experiences",
        "💰 Budget advice"
      ],
      context: {
        followUpQuestions: [],
        conversationPhase: 'discovery'
      }
    }
  ]);
  const [inputValue, setInputValue] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const recognition = useRef<any>(null);

  // Stop speech synthesis
  const stopSpeech = () => {
    if (window.speechSynthesis && window.speechSynthesis.speaking) {
      window.speechSynthesis.cancel();
    }
  };

  // Toggle mute state
  const toggleMute = () => {
    setIsMuted(prev => {
      const newMutedState = !prev;
      if (newMutedState) {
        stopSpeech(); // Stop speech when muting
      }
      return newMutedState;
    });
  };

  // Function to handle going back to previous page
  const handleClose = () => {
    // Try to go back in history, fallback to dashboard
    if (window.history.length > 1) {
      window.history.back();
    } else {
      setLocation('/dashboard');
    }
  };

  // Cleanup speech when isOpen changes or component unmounts
  useEffect(() => {
    if (!isOpen) {
      stopSpeech();
      if (recognition.current && isListening) {
        recognition.current.stop();
        setIsListening(false);
      }
    }

    // Cleanup on unmount
    return () => {
      stopSpeech();
      if (recognition.current) {
        recognition.current.stop();
      }
    };
  }, [isOpen, isListening]);

  useEffect(() => {
    if ('webkitSpeechRecognition' in window) {
      const SpeechRecognition = window.webkitSpeechRecognition;
      recognition.current = new SpeechRecognition();
      recognition.current.continuous = false;
      recognition.current.interimResults = false;
      recognition.current.lang = 'en-US';

      recognition.current.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setInputValue(transcript);
        handleSend(transcript);
      };

      recognition.current.onend = () => {
        setIsListening(false);
      };

      recognition.current.onerror = (event: any) => {
        console.error('Speech recognition error:', event.error);
        setIsListening(false);
      };
    }

    return () => {
      if (recognition.current) {
        recognition.current.stop();
      }
    };
  }, []);

  const toggleVoiceInput = () => {
    if (!recognition.current) {
      console.warn('Speech recognition not supported');
      return;
    }

    if (isListening) {
      recognition.current.stop();
    } else if (isOpen) {
      recognition.current.start();
      setIsListening(true);
    }
  };

  const chatMutation = useMutation({
    mutationFn: async (message: string) => {
      const chatHistory = messages.map(msg => ({
        role: msg.role,
        content: msg.content
      }));

      // Enhanced context analysis
      const lastMessage = messages[messages.length - 1];
      const conversationContext = {
        phase: lastMessage?.context?.conversationPhase || 'discovery',
        recentEntities: messages.slice(-3).flatMap(m => Object.values(m.entities || {})).flat(),
        userPreferences: user?.preferences || {}
      };

      const response = await apiRequest('POST', '/api/chatbot', {
        message,
        chatHistory,
        preferences: user?.preferences,
        conversationContext
      });
      return response.json();
    },
    onSuccess: async (data) => {
      const newMessage: ChatMessage = {
        role: 'assistant',
        content: data.response.message,
        timestamp: new Date(),
        messageType: data.response.type || 'general',
        suggestions: data.response.suggestions || [],
        entities: data.response.entities,
        recommendations: data.response.recommendations,
        context: {
          followUpQuestions: data.response.context?.followUpQuestions || [],
          conversationPhase: data.response.context?.conversationPhase || 'discovery'
        }
      };

      // Add smart booking recommendations if relevant
      if (data.response.entities?.locations?.length > 0 && 
          (data.response.type === 'booking' || data.response.type === 'planning' || data.response.type === 'recommendation')) {
        try {
          console.log('Fetching smart booking recommendations for:', data.response.entities.locations[0]);
          const bookingResponse = await apiRequest('POST', '/api/ai/smart-booking', {
            destination: data.response.entities.locations[0],
            dates: {
              start: new Date().toISOString().split('T')[0],
              end: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
            },
            preferences: user?.preferences || {}
          });
          
          if (bookingResponse.ok) {
            const bookingData = await bookingResponse.json();
            if (bookingData.recommendations && Array.isArray(bookingData.recommendations)) {
              newMessage.smartBooking = bookingData.recommendations;
              console.log('Smart booking recommendations added:', bookingData.recommendations.length);
            }
          } else if (bookingResponse.status === 401) {
            console.log('Authentication required for smart booking features');
            // Add a suggestion to sign in for enhanced features
            newMessage.suggestions = [
              ...(newMessage.suggestions || []),
              '🔐 Sign in for smart booking features'
            ];
          } else {
            console.log('Smart booking API error:', bookingResponse.status);
          }
        } catch (error) {
          console.log('Smart booking not available:', error instanceof Error ? error.message : 'Unknown error');
          // Don't break the chat flow - just log the error
        }
      }

      setMessages(prev => [...prev, newMessage]);

      if (isOpen && !isMuted && data.response.context?.followUpQuestions?.length > 0) {
        speakResponse(data.response.message);
      }
    },
    onError: (error) => {
      console.error('Chat mutation error:', error);
      
      let errorContent = "I apologize, but I'm experiencing some technical difficulties. Please try again in a moment or rephrase your question.";
      let suggestions = [
        "🔄 Try again",
        "❓ Ask a different question",
        "🏠 Go to dashboard"
      ];
      
      // Provide more specific error messages based on error type
      if (error instanceof Error) {
        if (error.message.includes('fetch')) {
          errorContent = "I'm having trouble connecting to the server. Please check your internet connection and try again.";
          suggestions = [
            "🔄 Try again",
            "📶 Check connection",
            "🏠 Go to dashboard"
          ];
        } else if (error.message.includes('timeout')) {
          errorContent = "The request is taking longer than expected. Please try again with a simpler question.";
          suggestions = [
            "🔄 Try again",
            "📝 Ask simpler question",
            "🏠 Go to dashboard"
          ];
        }
      }
      
      const errorMessage: ChatMessage = {
        role: 'assistant',
        content: errorContent,
        timestamp: new Date(),
        messageType: 'general',
        suggestions
      };
      setMessages(prev => [...prev, errorMessage]);
    }
  });

  const speakResponse = (text: string) => {
    if (isOpen && !isMuted && 'speechSynthesis' in window) {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'en-US';
      utterance.rate = 1;
      utterance.pitch = 1;
      window.speechSynthesis.speak(utterance);
    }
  };

  const handleSend = async (text?: string) => {
    const messageToSend = text || inputValue;
    if (!messageToSend.trim()) return;

    const userMessage: ChatMessage = {
      role: 'user',
      content: messageToSend,
      timestamp: new Date(),
      context: { followUpQuestions: [] }
    };

    setMessages(prev => [...prev, userMessage]);
    setInputValue('');
    await chatMutation.mutate(messageToSend);
  };

  const handleSuggestionClick = (suggestion: string) => {
    // Enhanced suggestion handling with context awareness
    const cleanSuggestion = suggestion.replace(/^[\u{1F600}-\u{1F64F}]|[\u{1F300}-\u{1F5FF}]|[\u{1F680}-\u{1F6FF}]|[\u{1F1E0}-\u{1F1FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]/gu, '').trim();
    
    // For smart suggestions, send immediately for better UX
    if (suggestion.includes('🚀') || suggestion.includes('💡') || suggestion.includes('🎯')) {
      handleSend(cleanSuggestion);
    } else {
      setInputValue(cleanSuggestion);
      inputRef.current?.focus();
    }
  };

  // Enhanced proactive suggestions loader with better trip planning guidance
  const loadProactiveSuggestions = async () => {
    try {
      console.log('Loading proactive suggestions...');
      const response = await apiRequest('GET', '/api/ai/proactive-suggestions');
      
      if (!response.ok) {
        if (response.status === 401) {
          console.log('Authentication required for proactive suggestions');
          const authMessage: ChatMessage = {
            role: 'assistant',
            content: "🔐 **Sign in for Personalized Suggestions**\n\nTo get personalized travel recommendations based on your preferences and travel history, please sign in to your account.",
            timestamp: new Date(),
            messageType: 'general',
            suggestions: [
              "🔑 Sign in",
              "📝 Create account",
              "🌍 Browse general destinations"
            ]
          };
          setMessages(prev => [...prev, authMessage]);
          return;
        }
        throw new Error(`API responded with status: ${response.status}`);
      }
      
      const suggestions = await response.json();
      console.log('Proactive suggestions response:', suggestions);
      
      if (suggestions?.suggestions?.length > 0) {
        const proactiveMessage: ChatMessage = {
          role: 'assistant',
          content: "🎯 **Smart Travel Opportunities** \n\nBased on current trends, seasonal factors, and your preferences, here are some perfectly timed destinations:",
          timestamp: new Date(),
          messageType: 'proactive',
          recommendations: suggestions.suggestions.map((s: any) => ({
            destination: s.destination,
            reason: s.reason,
            bestTimeToVisit: s.timing,
            estimatedBudget: s.estimatedBudget,
            activities: s.activities || []
          })),
          suggestions: [
            "💡 Get smart booking deals for these destinations",
            "🌟 Create detailed itinerary for my favorite",
            "🎯 Compare these options side by side",
            "📊 Show me the best booking timing"
          ]
        };
        setMessages(prev => [...prev, proactiveMessage]);
      } else {
        const noSuggestionsMessage: ChatMessage = {
          role: 'assistant',
          content: "🎯 **Let's Plan Your Perfect Trip**\n\nI can help you discover amazing destinations and create detailed itineraries. To get started, tell me about your travel preferences:",
          timestamp: new Date(),
          messageType: 'general',
          suggestions: [
            "🏖️ I want a beach vacation in [month]",
            "🏔️ Mountain adventure with hiking",
            "🏛️ Cultural exploration in Europe",
            "🍕 Food tour in Asia",
            "💰 Budget trip under $1000",
            "🎒 Backpacking adventure"
          ]
        };
        setMessages(prev => [...prev, noSuggestionsMessage]);
      }
    } catch (error) {
      console.error('Error loading proactive suggestions:', error);
      const errorMessage: ChatMessage = {
        role: 'assistant',
        content: "🎯 **Let's Start Planning Your Trip**\n\nI'm ready to help you plan an amazing journey! What type of travel experience interests you most?",
        timestamp: new Date(),
        messageType: 'general',
        suggestions: [
          "✈️ Help me plan a complete trip",
          "🌟 Suggest destinations for my budget",
          "📅 Create detailed itinerary",
          "🏨 Find perfect accommodations",
          "💰 Budget planning and savings tips"
        ]
      };
      setMessages(prev => [...prev, errorMessage]);
    }
  };

  useEffect(() => {
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTop = scrollAreaRef.current.scrollHeight;
    }
  }, [messages]);

  return (
    <div className="absolute inset-0 flex flex-col">
      {/* Close Button Header */}
      <div className="flex items-center justify-end p-4 border-b bg-background/95">
        <Button
          variant="ghost"
          size="icon"
          onClick={handleClose}
          className="hover:bg-destructive/10 hover:text-destructive transition-colors"
          title="Close and go back"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>
      
      <ScrollArea ref={scrollAreaRef} className="flex-1 px-8 py-6">
        <AnimatePresence initial={false}>
          {messages.map((message, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className={`flex gap-4 mb-8 ${
                message.role === 'user' ? 'justify-end' : 'justify-start'
              }`}
            >
              <div
                className={`flex gap-4 max-w-[85%] ${
                  message.role === 'user' ? 'flex-row-reverse' : 'flex-row'
                }`}
              >
                <div
                  className={`w-12 h-12 rounded-full flex items-center justify-center ${
                    message.role === 'user' ? 'bg-primary' : 'bg-primary/10'
                  }`}
                >
                  {message.role === 'user' ? (
                    <User className="w-6 h-6 text-primary-foreground" />
                  ) : (
                    <Bot className="w-6 h-6 text-primary" />
                  )}
                </div>
                <div
                  className={`rounded-lg p-6 ${
                    message.role === 'user'
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted/50'
                  }`}
                >
                  <p className="text-sm whitespace-pre-wrap leading-relaxed">{message.content}</p>

                  {message.entities && (
                    <div className="mt-4 p-3 bg-gradient-to-r from-green-50 to-emerald-50 rounded-lg border border-green-200">
                      <div className="flex items-center gap-2 mb-3">
                        <Search className="w-4 h-4 text-green-600" />
                        <span className="font-semibold text-green-800">🔍 Trip Context Detected</span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {message.entities.locations && message.entities.locations.length > 0 && (
                          <span className="text-xs bg-gradient-to-r from-green-100 to-emerald-100 text-green-800 px-3 py-1 rounded-full border border-green-200 font-medium">📍 {message.entities.locations.join(', ')}</span>
                        )}
                        {message.entities.dates && message.entities.dates.length > 0 && (
                          <span className="text-xs bg-gradient-to-r from-green-100 to-emerald-100 text-green-800 px-3 py-1 rounded-full border border-green-200 font-medium">📅 {message.entities.dates.join(', ')}</span>
                        )}
                        {message.entities.activities && message.entities.activities.length > 0 && (
                          <span className="text-xs bg-gradient-to-r from-green-100 to-emerald-100 text-green-800 px-3 py-1 rounded-full border border-green-200 font-medium">🎯 {message.entities.activities.join(', ')}</span>
                        )}
                        {message.entities.preferences && message.entities.preferences.length > 0 && (
                          <span className="text-xs bg-gradient-to-r from-green-100 to-emerald-100 text-green-800 px-3 py-1 rounded-full border border-green-200 font-medium">⭐ {message.entities.preferences.join(', ')}</span>
                        )}
                      </div>
                    </div>
                  )}

                  {message.recommendations && message.recommendations.length > 0 && (
                    <div className="mt-6 space-y-4">
                      <div className="flex items-center gap-2 text-base font-medium text-purple-600">
                        <Compass className="w-5 h-5" />
                        🎯 Personalized Travel Intelligence
                      </div>
                      {message.recommendations.map((rec, idx) => (
                        <div key={idx} className="bg-gradient-to-r from-purple-50 to-pink-50 border border-purple-200 rounded-lg p-5 shadow-sm">
                          <div className="flex items-center gap-3 mb-3">
                            <div className="p-2 bg-purple-100 rounded-lg">
                              <Compass className="w-5 h-5 text-purple-600" />
                            </div>
                            <div className="font-bold text-xl text-purple-900">{rec.destination}</div>
                          </div>
                          
                          <p className="text-sm text-gray-800 mb-4 leading-relaxed">{rec.reason}</p>
                          
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                            <div className="p-3 bg-white rounded-lg border border-purple-100">
                              <div className="flex items-center gap-2 mb-2">
                                <Calendar className="w-4 h-4 text-purple-600" />
                                <span className="font-semibold text-purple-800">🌟 Optimal Timing</span>
                              </div>
                              <div className="text-sm text-purple-700">{rec.bestTimeToVisit}</div>
                            </div>
                            <div className="p-3 bg-white rounded-lg border border-purple-100">
                              <div className="flex items-center gap-2 mb-2">
                                <DollarSign className="w-4 h-4 text-purple-600" />
                                <span className="font-semibold text-purple-800">💰 Budget Range</span>
                              </div>
                              <div className="text-sm text-purple-700">{rec.estimatedBudget}</div>
                            </div>
                          </div>
                          
                          {rec.localInsights && (
                            <div className="p-4 bg-white rounded-lg border border-purple-200 shadow-sm">
                              <div className="flex items-center gap-2 mb-3">
                                <Sparkles className="w-4 h-4 text-purple-600" />
                                <span className="font-semibold text-purple-800">🎯 Insider Knowledge</span>
                              </div>
                              <p className="text-sm text-gray-800 leading-relaxed">{rec.localInsights}</p>
                            </div>
                          )}
                          
                          {rec.highlights && rec.highlights.length > 0 && (
                            <div className="mt-4">
                              <div className="flex items-center gap-2 mb-3">
                                <Star className="w-4 h-4 text-yellow-500" />
                                <span className="font-semibold text-gray-700">✨ Must-Experience Highlights</span>
                              </div>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                {rec.highlights.map((highlight, i) => (
                                  <div key={i} className="flex items-center gap-2 p-2 bg-white rounded-lg border border-gray-100">
                                    <div className="w-2 h-2 bg-purple-400 rounded-full"></div>
                                    <span className="text-sm text-gray-700">{highlight}</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                          
                          {rec.actionableTips && rec.actionableTips.length > 0 && (
                            <div className="mt-4 p-4 bg-gradient-to-r from-purple-100 to-pink-100 rounded-lg border border-purple-200">
                              <div className="flex items-center gap-2 mb-3">
                                <Lightbulb className="w-4 h-4 text-purple-700" />
                                <span className="font-semibold text-purple-800">🚀 Pro Travel Tips</span>
                              </div>
                              <ul className="space-y-2">
                                {rec.actionableTips.map((tip, i) => (
                                  <li key={i} className="text-sm text-purple-700 flex items-start gap-2">
                                    <span className="text-purple-500 mt-0.5">•</span>
                                    <span>{tip}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                  {message.smartBooking && message.smartBooking.length > 0 && (
                    <div className="mt-6 space-y-4">
                      <div className="flex items-center gap-2 text-base font-medium text-blue-600">
                        <Plane className="w-5 h-5" />
                        💡 Smart Booking Intelligence
                      </div>
                      {message.smartBooking.map((booking, idx) => (
                        <div key={idx} className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-lg p-4 shadow-sm">
                          <div className="flex items-center justify-between mb-3">
                            <div className="flex items-center gap-3">
                              <div className="p-2 bg-blue-100 rounded-lg">
                                <span className="text-lg capitalize font-semibold text-blue-800">{booking.type}</span>
                              </div>
                              <div className="text-sm text-gray-600">via {booking.provider}</div>
                            </div>
                            <div className="text-right">
                              <div className="font-bold text-xl text-blue-900">${booking.estimatedPrice}</div>
                              {booking.savings && (
                                <div className="text-sm font-medium text-green-600 bg-green-100 px-2 py-1 rounded-full">
                                  💰 Save ${booking.savings.amount} ({booking.savings.percentage}%)
                                </div>
                              )}
                            </div>
                          </div>
                          
                          <p className="text-sm text-gray-800 mb-3 leading-relaxed">{booking.description}</p>
                          
                          {booking.timing && (
                            <div className="mt-3 p-3 bg-white rounded-lg border border-blue-100">
                              <div className="flex items-center gap-2 mb-2">
                                <Clock className="w-4 h-4 text-blue-600" />
                                <span className="font-medium text-blue-800">Optimal Booking Strategy</span>
                              </div>
                              <div className="text-sm text-blue-700 space-y-1">
                                <div>📅 <strong>Best booking window:</strong> {booking.timing.bestBookingWindow}</div>
                                <div>⚡ <strong>Price alert:</strong> {booking.timing.priceAlert}</div>
                              </div>
                            </div>
                          )}
                          
                          {booking.features && booking.features.length > 0 && (
                            <div className="mt-3">
                              <div className="flex items-center gap-2 mb-2">
                                <Star className="w-4 h-4 text-yellow-500" />
                                <span className="font-medium text-gray-700">Key Benefits</span>
                              </div>
                              <div className="flex flex-wrap gap-2">
                                {booking.features.map((feature, i) => (
                                  <span key={i} className="text-xs bg-gradient-to-r from-blue-100 to-indigo-100 text-blue-800 px-3 py-1 rounded-full border border-blue-200">
                                    ✨ {feature}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}
                          
                          {booking.alternatives && booking.alternatives.length > 0 && (
                            <div className="mt-4 p-3 bg-gray-50 rounded-lg">
                              <div className="font-medium text-gray-700 mb-2">Alternative Options:</div>
                              {booking.alternatives.map((alt, i) => (
                                <div key={i} className="text-sm text-gray-600 mb-2 last:mb-0">
                                  <div className="font-medium">{alt.option} (${alt.priceChange > 0 ? '+' : ''}{alt.priceChange})</div>
                                  <div className="text-xs opacity-75">{alt.tradeoffs.join(', ')}</div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {message.suggestions && message.suggestions.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      {message.suggestions.map((suggestion, idx) => {
                        const isActionSuggestion = suggestion.includes('🚀') || suggestion.includes('💡') || suggestion.includes('🎯');
                        return (
                          <button
                            key={idx}
                            onClick={() => handleSuggestionClick(suggestion)}
                            className={`text-sm px-4 py-2 rounded-full transition-all duration-200 ${
                              isActionSuggestion 
                                ? 'bg-blue-100 hover:bg-blue-200 text-blue-800 border border-blue-300' 
                                : 'bg-background/10 hover:bg-background/20'
                            }`}
                          >
                            {suggestion}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {message.context?.followUpQuestions && message.context.followUpQuestions.length > 0 && (
                    <div className="mt-4 text-sm">
                      <p className="font-medium opacity-75">Related questions:</p>
                      <ul className="mt-2 space-y-2">
                        {message.context.followUpQuestions.map((q, i) => (
                          <li
                            key={i}
                            className="cursor-pointer hover:underline opacity-90 flex items-center gap-2"
                            onClick={() => handleSuggestionClick(q)}
                          >
                            <Plane className="w-3 h-3" />
                            {q}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
              </div>
            </motion.div>
          ))}
          {chatMutation.isPending && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex gap-4 mb-2"
            >
              <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                <Loader2 className="w-6 h-6 text-primary animate-spin" />
              </div>
              <div className="rounded-lg p-6 bg-muted/50">
                <div className="flex gap-2">
                  <span className="animate-bounce">•</span>
                  <span className="animate-bounce" style={{ animationDelay: '0.2s' }}>•</span>
                  <span className="animate-bounce" style={{ animationDelay: '0.4s' }}>•</span>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </ScrollArea>

      <div className="p-2 border-t bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Input
              ref={inputRef}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleSend()}
              placeholder="Ask me anything - destinations, planning, booking, tips, or local insights..."
              className="pr-12"
            />
            {messages.length <= 1 && (
              <button
                onClick={loadProactiveSuggestions}
                className="absolute right-2 top-1/2 transform -translate-y-1/2 text-blue-500 hover:text-blue-700 transition-colors"
                title="Get proactive suggestions"
              >
                🎯
              </button>
            )}
          </div>
          <Button
            variant="outline"
            size="icon"
            className={`transition-colors ${isMuted ? 'bg-gray-200 hover:bg-gray-300' : ''}`}
            onClick={toggleMute}
            title={isMuted ? "Unmute speech" : "Mute speech"}
          >
            {isMuted ? (
              <VolumeX className="w-4 h-4" />
            ) : (
              <Volume2 className="w-4 h-4" />
            )}
          </Button>
          <Button
            variant="outline"
            size="icon"
            className={`transition-colors ${isListening ? 'bg-red-100 hover:bg-red-200' : ''}`}
            onClick={toggleVoiceInput}
            title={isListening ? "Stop listening" : "Start voice input"}
          >
            {isListening ? (
              <MicOff className="w-4 h-4" />
            ) : (
              <Mic className="w-4 h-4" />
            )}
          </Button>
          <Button
            onClick={() => handleSend()}
            disabled={chatMutation.isPending || !inputValue.trim()}
            size="icon"
            title="Send message"
          >
            {chatMutation.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <SendHorizonal className="w-4 h-4" />
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}