import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/hooks/use-auth";
import { useLocation } from "wouter";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { insertUserSchema, verificationSchema } from "@shared/schema";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Brain,
  Plane,
  MapPin,
  Clock,
  Shield,
  Sparkles,
  User,
  Phone,
  Mail,
  LockKeyhole,
  Copy as CopyIcon,
  Star,
  Globe,
  Heart,
  Camera,
  Navigation,
  Calendar,
  Loader2,
  CheckCircle,
  Play,
  X,
  ChevronRight,
  Award,
  Zap,
  TrendingUp,
} from "lucide-react";
import { SiGoogle } from "react-icons/si";
import { Logo } from "@/components/ui/logo";
import { useToast } from "@/hooks/use-toast";
import axios from "axios";
import { useMutation } from "@tanstack/react-query";

const loginSchema = insertUserSchema.pick({
  username: true,
  password: true,
}).transform((data) => ({
  ...data,
  username: data.username.trim(),
}));

interface FeatureCardProps {
  icon: React.ElementType;
  title: string;
  description: string;
  gradient: string;
  delay: number;
}

function FeatureCard({ icon: Icon, title, description, gradient, delay }: FeatureCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.5 }}
      className={`relative p-6 rounded-2xl bg-gradient-to-br ${gradient} backdrop-blur-sm border border-white/20 hover:border-white/30 transition-all duration-300 group hover:scale-105`}
    >
      <div className="relative z-10">
        <div className="flex items-center gap-3 mb-3">
          <div className="p-2 bg-white/20 rounded-xl backdrop-blur-sm">
            <Icon className="h-6 w-6 text-white" />
          </div>
          <h3 className="font-semibold text-white text-lg">{title}</h3>
        </div>
        <p className="text-white/90 text-sm leading-relaxed">{description}</p>
      </div>
      
      {/* Floating particles effect */}
      <div className="absolute inset-0 overflow-hidden rounded-2xl">
        {[...Array(3)].map((_, i) => (
          <motion.div
            key={i}
            className="absolute w-2 h-2 bg-white/30 rounded-full"
            animate={{
              x: [0, 20, -10, 0],
              y: [0, -15, 10, 0],
              opacity: [0.3, 0.8, 0.3],
            }}
            transition={{
              duration: 4 + i,
              repeat: Infinity,
              delay: i * 0.5,
            }}
            style={{
              left: `${20 + i * 30}%`,
              top: `${20 + i * 20}%`,
            }}
          />
        ))}
      </div>
    </motion.div>
  );
}

export default function BeautifulAuthPage() {
  const { user, loginMutation, registerMutation } = useAuth();
  const [, setLocation] = useLocation();
  const [showOTPDialog, setShowOTPDialog] = useState(false);
  const [recipientValue, setRecipientValue] = useState("");
  const [isVerified, setIsVerified] = useState(false);
  const [verificationMethod, setVerificationMethod] = useState<'email' | 'phone'>('email');
  const [currentSlide, setCurrentSlide] = useState(0);
  const [showDemoModal, setShowDemoModal] = useState(false);
  const [currentDemoSection, setCurrentDemoSection] = useState(0);
  const { toast } = useToast();

  const form = useForm({
    resolver: zodResolver(insertUserSchema),
    defaultValues: {
      username: "",
      password: "",
      phone_number: "",
    },
  });

  const loginForm = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      username: "",
      password: "",
    },
  });

  const otpForm = useForm({
    resolver: zodResolver(verificationSchema.pick({ otp: true })),
    defaultValues: {
      otp: "",
    },
  });

  const [testOtp, setTestOtp] = useState<string | null>(null);

  // Auto-slide background images
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % 4);
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  const sendOTPMutation = useMutation({
    mutationFn: async (recipient: string) => {
      const response = await axios.post("/api/send-otp", { recipient });
      return response.data;
    },
    onSuccess: (data) => {
      if (data.isTestMode && data.testOtp) {
        setTestOtp(data.testOtp);
        toast({
          title: "Test Mode Active",
          description: `Test OTP Code: ${data.testOtp}`,
          duration: 10000,
        });
      } else {
        toast({
          title: "Verification Code Sent",
          description: "Please check your phone for the verification code.",
        });
        setTestOtp(null);
      }
      setShowOTPDialog(true);
    },
    onError: (error: any) => {
      const message = error.response?.data?.message || error.message || 'Failed to send verification code';
      toast({
        title: "Failed to Send Code",
        description: message,
        variant: "destructive",
      });
    },
  });

  const verifyOTPMutation = useMutation({
    mutationFn: async (otp: string) => {
      const response = await axios.post("/api/verify-otp", {
        recipient: recipientValue,
        otp,
      });
      return response.data;
    },
    onSuccess: () => {
      setIsVerified(true);
      setShowOTPDialog(false);
      toast({
        title: "Verification Successful",
        description: "You can now complete your registration.",
      });
    },
    onError: (error: any) => {
      const message = error.response?.data?.message || 'Invalid verification code';
      toast({
        title: "Verification Failed",
        description: message,
        variant: "destructive",
      });
    },
  });

  // Background images for slideshow
  const backgroundImages = [
    "https://images.unsplash.com/photo-1488646953014-85cb44e25828?auto=format&fit=crop&q=80&w=2070", // Travel planning
    "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&q=80&w=2070", // Beautiful beach
    "https://images.unsplash.com/photo-1469474968028-56623f02e42e?auto=format&fit=crop&q=80&w=2070", // Mountain landscape
    "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&q=80&w=2070", // City skyline
  ];

  // Demo video sections showcasing app functionality
  const demoSections = [
    {
      title: "AI-Powered Trip Planning",
      description: "Watch how our AI creates personalized itineraries in seconds",
      icon: Brain,
      gradient: "from-purple-600 to-pink-600",
      features: [
        "Smart destination recommendations",
        "Personalized activity suggestions",
        "Optimal route planning",
        "Real-time weather integration"
      ],
      demoContent: "Our AI analyzes your preferences, budget, and travel dates to create the perfect itinerary. Simply tell us where you want to go and what you enjoy - we'll handle the rest!",
      stats: { users: '50K+', satisfaction: '98%', destinations: '200+' }
    },
    {
      title: "Flight Booking Made Easy",
      description: "Search, compare, and book flights with best prices guaranteed",
      icon: Plane,
      gradient: "from-blue-600 to-cyan-600",
      features: [
        "Real-time price comparison",
        "Multiple airline options",
        "Flexible date search",
        "Instant booking confirmation"
      ],
      demoContent: "Find the perfect flight with our advanced search. Compare prices across airlines, set price alerts, and book instantly with secure payment processing.",
      stats: { airlines: '500+', routes: '10K+', savings: 'Up to 40%' }
    },
    {
      title: "Hotel & Accommodation",
      description: "Discover and book the perfect stay for your trip",
      icon: MapPin,
      gradient: "from-green-600 to-emerald-600",
      features: [
        "Wide range of accommodations",
        "Real guest reviews",
        "Best price guarantee",
        "Interactive map view"
      ],
      demoContent: "Browse thousands of hotels, from budget-friendly to luxury resorts. View real photos, read guest reviews, and book with confidence.",
      stats: { properties: '1M+', reviews: '5M+', priceMatch: '100%' }
    },
    {
      title: "Smart Transportation",
      description: "Get around easily with integrated ride booking and navigation",
      icon: Navigation,
      gradient: "from-orange-600 to-red-600",
      features: [
        "Airport transfers",
        "Local ride booking",
        "Public transport info",
        "Real-time navigation"
      ],
      demoContent: "Book rides from the airport to your hotel, get around the city with local transportation options, and never get lost with our smart navigation.",
      stats: { cities: '500+', accuracy: '99%', options: '50+' }
    },
    {
      title: "Restaurant & Dining",
      description: "Find and book the best dining experiences",
      icon: Heart,
      gradient: "from-pink-600 to-rose-600",
      features: [
        "Restaurant reservations",
        "Local cuisine recommendations",
        "Dietary preference filters",
        "Delivery & takeout options"
      ],
      demoContent: "Discover amazing restaurants, make reservations at popular spots, and explore local cuisine with personalized recommendations based on your taste preferences.",
      stats: { restaurants: '100K+', cuisines: '50+', ratings: '4.8/5' }
    },
    {
      title: "Real-Time Travel Updates",
      description: "Stay informed with live updates and notifications",
      icon: Clock,
      gradient: "from-indigo-600 to-purple-600",
      features: [
        "Flight status alerts",
        "Weather updates",
        "Traffic notifications",
        "Booking reminders"
      ],
      demoContent: "Get real-time updates about your flights, weather conditions at your destination, traffic alerts, and important booking reminders - all in one place.",
      stats: { alerts: '1M+', accuracy: '95%', response: '< 1min' }
    }
  ];

  const features = [
    {
      icon: Brain,
      title: "AI Trip Planning",
      description: "Let our AI create personalized itineraries based on your preferences and interests.",
      gradient: "from-purple-500/80 to-pink-500/80",
      delay: 0.1,
    },
    {
      icon: Plane,
      title: "Flight Booking",
      description: "Find and book the best flights with real-time prices and instant confirmations.",
      gradient: "from-blue-500/80 to-cyan-500/80",
      delay: 0.2,
    },
    {
      icon: MapPin,
      title: "Hotel Reservations",
      description: "Discover perfect accommodations from luxury resorts to cozy boutique hotels.",
      gradient: "from-green-500/80 to-emerald-500/80",
      delay: 0.3,
    },
    {
      icon: Navigation,
      title: "Smart Navigation",
      description: "Get optimized routes and real-time navigation to make the most of your trip.",
      gradient: "from-orange-500/80 to-red-500/80",
      delay: 0.4,
    },
  ];

  // Redirect if already logged in
  if (user) {
    setLocation('/dashboard');
    return null;
  }

  const handleLogin = async (values: any) => {
    try {
      await loginMutation.mutateAsync(values);
      toast({
        title: "Welcome back!",
        description: "Successfully logged in to your account.",
      });
      setLocation('/dashboard');
    } catch (error: any) {
      toast({
        title: "Login Failed",
        description: error.message || "Please check your credentials.",
        variant: "destructive",
      });
    }
  };

  const handleRegister = async (values: any) => {
    if (!isVerified) {
      const recipient = values.phone_number;
      setRecipientValue(recipient);
      sendOTPMutation.mutate(recipient);
      return;
    }

    try {
      await registerMutation.mutateAsync(values);
      toast({
        title: "Account Created!",
        description: "Welcome to your travel journey.",
      });
      setLocation('/dashboard');
    } catch (error: any) {
      toast({
        title: "Registration Failed",
        description: error.message || "Please try again.",
        variant: "destructive",
      });
    }
  };

  const handleGoogleLogin = () => {
    window.location.href = '/auth/google';
  };

  const handleOTPSubmit = async (values: any) => {
    verifyOTPMutation.mutate(values.otp);
  };

  const copyTestOtp = () => {
    if (testOtp) {
      navigator.clipboard.writeText(testOtp);
      toast({
        title: "Copied!",
        description: "Test OTP has been copied to clipboard.",
      });
    }
  };

  const nextDemoSection = () => {
    setCurrentDemoSection((prev) => (prev + 1) % demoSections.length);
  };

  const prevDemoSection = () => {
    setCurrentDemoSection((prev) => (prev - 1 + demoSections.length) % demoSections.length);
  };

  const goToDemoSection = (index: number) => {
    setCurrentDemoSection(index);
  };

  // Auto-advance demo sections
  useEffect(() => {
    if (showDemoModal) {
      const timer = setInterval(() => {
        setCurrentDemoSection((prev) => (prev + 1) % demoSections.length);
      }, 8000); // Auto-advance every 8 seconds
      return () => clearInterval(timer);
    }
  }, [showDemoModal, demoSections.length]);

  // Keyboard navigation for demo modal
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!showDemoModal) return;
      
      switch (event.key) {
        case 'ArrowLeft':
          prevDemoSection();
          break;
        case 'ArrowRight':
        case ' ':
          nextDemoSection();
          break;
        case 'Escape':
          setShowDemoModal(false);
          break;
        case '1':
        case '2':
        case '3':
        case '4':
        case '5':
        case '6':
          const sectionIndex = parseInt(event.key) - 1;
          if (sectionIndex < demoSections.length) {
            goToDemoSection(sectionIndex);
          }
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showDemoModal, demoSections.length]);

  return (
    <div className="min-h-screen flex relative overflow-hidden">
      {/* Background Slideshow */}
      <div className="absolute inset-0 z-0">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentSlide}
            initial={{ opacity: 0, scale: 1.1 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ duration: 1.5 }}
            className="absolute inset-0"
          >
            <img
              src={backgroundImages[currentSlide]}
              alt="Travel background"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-br from-blue-900/70 via-purple-900/60 to-pink-900/70" />
          </motion.div>
        </AnimatePresence>
        
        {/* Animated overlay patterns */}
        <div className="absolute inset-0">
          {[...Array(20)].map((_, i) => (
            <motion.div
              key={i}
              className="absolute w-1 h-1 bg-white/20 rounded-full"
              animate={{
                x: [0, 100, -50, 0],
                y: [0, -80, 30, 0],
                opacity: [0.2, 0.8, 0.2],
              }}
              transition={{
                duration: 8 + i * 0.5,
                repeat: Infinity,
                delay: i * 0.2,
              }}
              style={{
                left: `${Math.random() * 100}%`,
                top: `${Math.random() * 100}%`,
              }}
            />
          ))}
        </div>
      </div>

      {/* Left Side - Features */}
      <div className="hidden lg:flex lg:w-1/2 relative z-10 p-12 flex-col justify-center">
        <motion.div
          initial={{ opacity: 0, x: -50 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.8 }}
          className="max-w-lg"
        >
          <div className="flex items-center gap-3 mb-8">
            <Logo className="h-10 w-10" />
            <h1 className="text-3xl font-bold text-white">TravelAI</h1>
          </div>
          
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.6 }}
            className="text-4xl font-bold text-white mb-4 leading-tight"
          >
            Your AI-Powered
            <br />
            <span className="bg-gradient-to-r from-yellow-400 to-pink-400 bg-clip-text text-transparent">
              Travel Companion
            </span>
          </motion.h2>
          
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5, duration: 0.6 }}
            className="text-xl text-white/90 mb-8 leading-relaxed"
          >
            Discover the world with intelligent trip planning, seamless bookings, 
            and personalized recommendations tailored just for you.
          </motion.p>

          {/* Feature Grid */}
          <div className="grid grid-cols-2 gap-4 mb-8">
            {features.map((feature, index) => (
              <FeatureCard key={index} {...feature} />
            ))}
          </div>

          {/* Stats */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.7, duration: 0.6 }}
            className="flex items-center gap-8 text-white/80"
          >
            <div className="flex items-center gap-2">
              <Star className="h-5 w-5 text-yellow-400 fill-current" />
              <span className="text-sm">50k+ Happy Travelers</span>
            </div>
            <div className="flex items-center gap-2">
              <Globe className="h-5 w-5 text-blue-400" />
              <span className="text-sm">200+ Destinations</span>
            </div>
          </motion.div>
        </motion.div>
      </div>

      {/* Right Side - Auth Form */}
      <div className="w-full lg:w-1/2 relative z-10 flex items-center justify-center p-6">
        <motion.div
          initial={{ opacity: 0, x: 50 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.8, delay: 0.2 }}
          className="w-full max-w-md"
        >
          <Card className="backdrop-blur-xl bg-white/95 border-white/20 shadow-2xl">
            <CardHeader className="text-center pb-4">
              <div className="mx-auto mb-4 lg:hidden">
                <Logo className="h-12 w-12 mx-auto mb-2" />
                <h1 className="text-2xl font-bold text-gray-900">TravelAI</h1>
              </div>
              <CardTitle className="text-2xl font-bold text-gray-900">
                Welcome to Your Journey
              </CardTitle>
              <CardDescription className="text-gray-600">
                Sign in to start planning your next adventure
              </CardDescription>
            </CardHeader>

            <CardContent>
              <Tabs defaultValue="login" className="w-full">
                <TabsList className="grid w-full grid-cols-2 mb-6">
                  <TabsTrigger value="login">Sign In</TabsTrigger>
                  <TabsTrigger value="register">Sign Up</TabsTrigger>
                </TabsList>

                <TabsContent value="login">
                  <Form {...loginForm}>
                    <form onSubmit={loginForm.handleSubmit(handleLogin)} className="space-y-4">
                      <FormField
                        control={loginForm.control}
                        name="username"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="flex items-center gap-2">
                              <User className="h-4 w-4" />
                              Username
                            </FormLabel>
                            <FormControl>
                              <Input
                                placeholder="Enter your username"
                                className="bg-white/80 border-gray-300 focus:border-blue-500"
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={loginForm.control}
                        name="password"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="flex items-center gap-2">
                              <LockKeyhole className="h-4 w-4" />
                              Password
                            </FormLabel>
                            <FormControl>
                              <Input
                                type="password"
                                placeholder="Enter your password"
                                className="bg-white/80 border-gray-300 focus:border-blue-500"
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <Button
                        type="submit"
                        className="w-full bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white font-medium h-11"
                        disabled={loginMutation.isPending}
                      >
                        {loginMutation.isPending ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Signing In...
                          </>
                        ) : (
                          <>
                            <User className="mr-2 h-4 w-4" />
                            Sign In
                          </>
                        )}
                      </Button>
                    </form>
                  </Form>
                </TabsContent>

                <TabsContent value="register">
                  <Form {...form}>
                    <form onSubmit={form.handleSubmit(handleRegister)} className="space-y-4">
                      <FormField
                        control={form.control}
                        name="username"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="flex items-center gap-2">
                              <User className="h-4 w-4" />
                              Username
                            </FormLabel>
                            <FormControl>
                              <Input
                                placeholder="Choose a username"
                                className="bg-white/80 border-gray-300 focus:border-blue-500"
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="password"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="flex items-center gap-2">
                              <LockKeyhole className="h-4 w-4" />
                              Password
                            </FormLabel>
                            <FormControl>
                              <Input
                                type="password"
                                placeholder="Create a strong password"
                                className="bg-white/80 border-gray-300 focus:border-blue-500"
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="phone_number"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="flex items-center gap-2">
                              <Phone className="h-4 w-4" />
                              Phone Number
                              {isVerified && <CheckCircle className="h-4 w-4 text-green-500" />}
                            </FormLabel>
                            <FormControl>
                              <Input
                                placeholder="+1 (555) 123-4567"
                                className="bg-white/80 border-gray-300 focus:border-blue-500"
                                disabled={isVerified}
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <Button
                        type="submit"
                        className="w-full bg-gradient-to-r from-green-600 to-blue-600 hover:from-green-700 hover:to-blue-700 text-white font-medium h-11"
                        disabled={registerMutation.isPending || sendOTPMutation.isPending}
                      >
                        {registerMutation.isPending || sendOTPMutation.isPending ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            {isVerified ? 'Creating Account...' : 'Sending Code...'}
                          </>
                        ) : (
                          <>
                            {isVerified ? (
                              <>
                                <CheckCircle className="mr-2 h-4 w-4" />
                                Create Account
                              </>
                            ) : (
                              <>
                                <Phone className="mr-2 h-4 w-4" />
                                Verify Phone
                              </>
                            )}
                          </>
                        )}
                      </Button>
                    </form>
                  </Form>
                </TabsContent>
              </Tabs>

              {/* Divider */}
              <div className="relative my-6">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t border-gray-300" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-white px-3 text-gray-500">Or continue with</span>
                </div>
              </div>

              {/* Google Login */}
              <Button
                variant="outline"
                onClick={handleGoogleLogin}
                className="w-full border-gray-300 hover:bg-gray-50 h-11"
              >
                <SiGoogle className="mr-2 h-4 w-4 text-red-500" />
                Continue with Google
              </Button>

              {/* Demo Video Button */}
              <Button
                variant="ghost"
                onClick={() => setShowDemoModal(true)}
                className="w-full bg-gradient-to-r from-purple-100 to-pink-100 hover:from-purple-200 hover:to-pink-200 border-2 border-purple-200 text-purple-700 h-11 font-medium"
              >
                <Play className="mr-2 h-4 w-4" />
                Watch Demo Tour
              </Button>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* OTP Verification Dialog */}
      <Dialog open={showOTPDialog} onOpenChange={setShowOTPDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-green-600" />
              Verify Your Phone Number
            </DialogTitle>
            <DialogDescription>
              We've sent a verification code to your phone number.
            </DialogDescription>
          </DialogHeader>

          <Form {...otpForm}>
            <form onSubmit={otpForm.handleSubmit(handleOTPSubmit)} className="space-y-4">
              <FormField
                control={otpForm.control}
                name="otp"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Verification Code</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Enter 6-digit code"
                        className="text-center text-lg tracking-widest"
                        maxLength={6}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {testOtp && (
                <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                  <div className="flex items-center justify-between">
                    <div className="text-sm">
                      <strong className="text-yellow-800">Test Mode:</strong>
                      <span className="ml-2 font-mono text-yellow-700">{testOtp}</span>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={copyTestOtp}
                      className="text-yellow-600 hover:text-yellow-700"
                    >
                      <CopyIcon className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}

              <div className="flex gap-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowOTPDialog(false)}
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={verifyOTPMutation.isPending}
                  className="flex-1 bg-green-600 hover:bg-green-700"
                >
                  {verifyOTPMutation.isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Verifying...
                    </>
                  ) : (
                    <>
                      <CheckCircle className="mr-2 h-4 w-4" />
                      Verify
                    </>
                  )}
                </Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Slide indicators */}
      <div className="absolute bottom-6 left-6 z-20 hidden lg:flex gap-2">
        {backgroundImages.map((_, index) => (
          <button
            key={index}
            className={`w-2 h-2 rounded-full transition-all duration-300 ${
              index === currentSlide ? 'bg-white w-8' : 'bg-white/50'
            }`}
            onClick={() => setCurrentSlide(index)}
          />
        ))}
      </div>

      {/* Demo Video Modal */}
      <Dialog open={showDemoModal} onOpenChange={setShowDemoModal}>
        <DialogContent className="max-w-6xl h-[90vh] p-0 overflow-hidden">
          <div className="flex h-full">
            {/* Left Side - Demo Content */}
            <div className="flex-1 p-8 overflow-y-auto">
              <div className="mb-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className={`p-3 rounded-xl bg-gradient-to-r ${demoSections[currentDemoSection].gradient}`}>
                      <demoSections[currentDemoSection].icon className="h-6 w-6 text-white" />
                    </div>
                    <div>
                      <h2 className="text-2xl font-bold text-gray-900">
                        {demoSections[currentDemoSection].title}
                      </h2>
                      <p className="text-gray-600">
                        {demoSections[currentDemoSection].description}
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setShowDemoModal(false)}
                    className="rounded-full"
                  >
                    <X className="h-5 w-5" />
                  </Button>
                </div>

                {/* Enhanced Demo Video Placeholder */}
                <div 
                  className="relative bg-gradient-to-br from-gray-100 via-white to-gray-50 rounded-2xl h-72 mb-6 flex items-center justify-center border-2 border-dashed border-gray-300 hover:border-gray-400 transition-all duration-300 group cursor-pointer overflow-hidden"
                  title="Click to start interactive demo"
                >
                  <div className="absolute inset-0 bg-gradient-to-r from-blue-500/5 to-purple-500/5 rounded-2xl"></div>
                  {/* Animated background particles */}
                  <div className="absolute inset-0">
                    {[...Array(6)].map((_, i) => (
                      <div
                        key={i}
                        className="absolute w-2 h-2 bg-gradient-to-r from-blue-400 to-purple-400 rounded-full opacity-30 animate-pulse"
                        style={{
                          left: `${Math.random() * 100}%`,
                          top: `${Math.random() * 100}%`,
                          animationDelay: `${i * 0.5}s`,
                          animationDuration: `${2 + Math.random() * 2}s`
                        }}
                      />
                    ))}
                  </div>
                  <div className="text-center z-10">
                    <div className="w-20 h-20 bg-gradient-to-r from-blue-500 to-purple-500 rounded-full flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform duration-300 shadow-lg relative overflow-hidden">
                      <div className="absolute inset-0 bg-gradient-to-r from-white/20 to-transparent"></div>
                      <Play className="h-10 w-10 text-white ml-1 group-hover:scale-95 transition-transform duration-200" />
                    </div>
                    <p className="text-gray-700 font-semibold text-lg mb-2 group-hover:text-gray-900 transition-colors duration-200">Interactive Demo</p>
                    <p className="text-gray-500 text-sm group-hover:text-gray-600 transition-colors duration-200">Experience {demoSections[currentDemoSection].title} in action</p>
                    <div className="flex justify-center space-x-2 mt-4">
                      {[...Array(3)].map((_, i) => (
                        <div 
                          key={i} 
                          className="w-2 h-2 bg-gradient-to-r from-blue-400 to-purple-400 rounded-full animate-bounce" 
                          style={{ animationDelay: `${i * 0.2}s` }}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="absolute top-4 right-4 bg-white/95 backdrop-blur-sm px-3 py-1.5 rounded-full text-sm font-semibold text-gray-700 shadow-sm group-hover:shadow-md transition-shadow duration-200">
                    {currentDemoSection + 1} / {demoSections.length}
                  </div>
                  {/* Hover overlay effect */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/5 to-transparent rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                  {/* Click ripple effect */}
                  <div className="absolute inset-0 rounded-2xl group-active:scale-95 transition-transform duration-150"></div>
                </div>

                {/* Statistics */}
                {demoSections[currentDemoSection].stats && (
                  <div className="grid grid-cols-3 gap-3 mb-6">
                    {Object.entries(demoSections[currentDemoSection].stats).map(([key, value]) => (
                      <div key={key} className="bg-white border border-gray-200 rounded-xl p-4 text-center hover:shadow-md transition-all duration-200">
                        <div className={`text-2xl font-bold bg-gradient-to-r ${demoSections[currentDemoSection].gradient} bg-clip-text text-transparent mb-1`}>
                          {value}
                        </div>
                        <div className="text-gray-600 text-xs uppercase tracking-wide font-medium">
                          {key.replace(/([A-Z])/g, ' $1').trim()}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Features List */}
                <div className="grid grid-cols-2 gap-4 mb-6">
                  {demoSections[currentDemoSection].features.map((feature, index) => (
                    <div key={index} className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
                      <div className={`p-1.5 rounded-full bg-gradient-to-r ${demoSections[currentDemoSection].gradient}`}>
                        <CheckCircle className="h-3 w-3 text-white" />
                      </div>
                      <span className="text-sm text-gray-700 font-medium">{feature}</span>
                    </div>
                  ))}
                </div>

                {/* Demo Content */}
                <div className={`bg-gradient-to-r ${demoSections[currentDemoSection].gradient} from-5% to-transparent p-6 rounded-xl border border-white border-opacity-30 backdrop-blur-sm`}>
                  <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                    <Sparkles className="h-5 w-5 text-blue-600" />
                    How it works
                  </h3>
                  <p className="text-gray-700 leading-relaxed text-sm">
                    {demoSections[currentDemoSection].demoContent}
                  </p>
                  <div className="mt-4 flex items-center gap-2 text-xs text-gray-600">
                    <TrendingUp className="h-3 w-3" />
                    <span>Powered by advanced AI algorithms</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Side - Navigation & Stats */}
            <div className="w-80 bg-gray-50 border-l p-6 flex flex-col">
              <div className="mb-6">
                <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                  <Award className="h-5 w-5 text-yellow-500" />
                  App Features Tour
                </h3>
                
                {/* Progress Indicator */}
                <div className="mb-4">
                  <div className="flex justify-between text-sm text-gray-600 mb-2">
                    <span>Progress</span>
                    <span>{Math.round(((currentDemoSection + 1) / demoSections.length) * 100)}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div 
                      className="bg-gradient-to-r from-blue-500 to-purple-500 h-2 rounded-full transition-all duration-300"
                      style={{ width: `${((currentDemoSection + 1) / demoSections.length) * 100}%` }}
                    />
                  </div>
                </div>

                {/* Section Navigation */}
                <div className="space-y-2">
                  {demoSections.map((section, index) => (
                    <button
                      key={index}
                      onClick={() => goToDemoSection(index)}
                      className={`w-full text-left p-3 rounded-lg transition-all duration-200 flex items-center gap-3 ${
                        index === currentDemoSection 
                          ? 'bg-white shadow-md border-2 border-blue-200' 
                          : 'bg-white/50 hover:bg-white border border-gray-200'
                      }`}
                    >
                      <div className={`p-2 rounded-lg bg-gradient-to-r ${section.gradient}`}>
                        <section.icon className="h-4 w-4 text-white" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900 truncate">
                          {section.title}
                        </p>
                        <p className="text-xs text-gray-500 truncate">
                          {section.description}
                        </p>
                      </div>
                      {index === currentDemoSection && (
                        <ChevronRight className="h-4 w-4 text-blue-500" />
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {/* App Stats */}
              <div className="mt-auto bg-white p-4 rounded-xl border border-gray-200">
                <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-green-500" />
                  TravelAI Statistics
                </h4>
                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-gray-600">Active Users</span>
                    <span className="font-semibold text-gray-900">50,000+</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-gray-600">Destinations</span>
                    <span className="font-semibold text-gray-900">200+</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-gray-600">Success Rate</span>
                    <span className="font-semibold text-green-600">98.5%</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-gray-600">Avg. Savings</span>
                    <span className="font-semibold text-blue-600">$150/trip</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Navigation Controls */}
          <div className="absolute bottom-6 left-1/2 transform -translate-x-1/2 flex items-center gap-4">
            <Button
              variant="outline"
              size="sm"
              onClick={prevDemoSection}
              disabled={currentDemoSection === 0}
              className="rounded-full hover:bg-gray-100 transition-colors duration-200"
              title="Previous section (← arrow key)"
            >
              <ChevronRight className="h-4 w-4 rotate-180 mr-1" />
              Previous
            </Button>
            
            <div className="flex gap-1">
              {demoSections.map((_, index) => (
                <button
                  key={index}
                  onClick={() => goToDemoSection(index)}
                  className={`w-2 h-2 rounded-full transition-all duration-300 hover:scale-110 ${
                    index === currentDemoSection ? 'bg-blue-500 w-6' : 'bg-gray-300 hover:bg-gray-400'
                  }`}
                  title={`Go to section ${index + 1} (${demoSections[index].title})`}
                />
              ))}
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={nextDemoSection}
              disabled={currentDemoSection === demoSections.length - 1}
              className="rounded-full hover:bg-gray-100 transition-colors duration-200"
              title="Next section (→ arrow key or spacebar)"
            >
              Next
              <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          </div>

          {/* Get Started Button */}
          <div className="absolute bottom-6 right-6">
            <Button
              onClick={() => {
                setShowDemoModal(false);
                setLocation('/auth');
              }}
              className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white rounded-full px-6"
            >
              <Zap className="mr-2 h-4 w-4" />
              Get Started Now
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}