import { useState, useEffect } from 'react';
import { useLocation } from 'wouter';
import { useToast } from "@/hooks/use-toast";
import { BookingType } from '@shared/schema';
import { PaymentForm } from '@/components/ui/payment-form';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Button } from '@/components/ui/button';
import { ArrowLeft, ShoppingBag, Shield, CreditCard } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';

export default function Checkout() {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const { user } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  
  // Get booking details from local storage or another storage method
  // In a real app, these would come from your booking/cart state management
  const [bookingDetails, setBookingDetails] = useState(() => {
    const savedDetails = localStorage.getItem('bookingDetails');
    if (savedDetails) {
      try {
        return JSON.parse(savedDetails);
      } catch (error) {
        console.error('Error parsing booking details', error);
        return null;
      }
    }
    return null;
  });

  // Set default values for demonstration if no booking details are found
  const amount = bookingDetails?.amount || 599.99;
  const bookingType = (bookingDetails?.type as BookingType) || 'flight';
  
  // Demo booking details if none are provided
  const demoBookingDetails = {
    title: bookingDetails?.title || 'Premium Flight Booking',
    subtitle: bookingDetails?.subtitle || 'Round-trip with checked baggage',
    description: bookingDetails?.description || 'Including all taxes and fees',
    type: bookingDetails?.type || 'flight',
    image: bookingDetails?.image || null
  };

  // Handle successful payment
  const handlePaymentSuccess = () => {
    // Clear booking details from storage
    localStorage.removeItem('bookingDetails');
    
    // In a real app, you would update your state/database here
    
    // Redirect to confirmation page after a short delay
    setTimeout(() => {
      navigate('/booking-confirmation');
    }, 2000);
  };

  // Handle payment error
  const handlePaymentError = (message: string) => {
    console.error('Payment failed:', message);
    toast({
      title: 'Payment Failed',
      description: message || 'There was an error processing your payment',
      variant: 'destructive',
    });
  };

  // Return to previous page
  const handleBack = () => {
    navigate('/');
  };

  // If user is not logged in, show a message
  if (!user) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle className="text-2xl font-bold">Sign In Required</CardTitle>
            <CardDescription>
              Please sign in to complete your purchase
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center gap-4">
            <Shield className="w-16 h-16 text-muted-foreground" />
            <p className="text-center text-muted-foreground">
              For your security, we require an account to process payments
            </p>
            <Button 
              onClick={() => navigate('/auth-page')}
              className="w-full"
            >
              Sign In or Create Account
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background p-4 md:p-8 max-w-6xl mx-auto">
      <div className="mb-6">
        <Button
          variant="ghost"
          className="gap-2"
          onClick={handleBack}
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </Button>
      </div>
      
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        {/* Main checkout form */}
        <div className="lg:col-span-3">
          <h1 className="text-3xl font-bold mb-6">Checkout</h1>
          
          <PaymentForm
            amount={amount}
            bookingType={bookingType}
            onSuccess={handlePaymentSuccess}
            onError={handlePaymentError}
            metadata={{ userId: user.id }}
            bookingDetails={demoBookingDetails}
          />
        </div>
        
        {/* Order summary */}
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShoppingBag className="w-5 h-5" />
                Order Summary
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <div className="font-medium text-lg">{demoBookingDetails.title}</div>
                <div className="text-sm text-muted-foreground">{demoBookingDetails.subtitle}</div>
              </div>
              
              <Separator />
              
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span>${(amount * 0.85).toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Taxes</span>
                  <span>${(amount * 0.15).toFixed(2)}</span>
                </div>
                <Separator />
                <div className="flex justify-between font-semibold text-lg">
                  <span>Total</span>
                  <span>${amount.toFixed(2)}</span>
                </div>
              </div>
              
              <div className="bg-primary/5 p-4 rounded-lg mt-6">
                <div className="flex items-center gap-2 mb-2">
                  <Shield className="w-5 h-5 text-primary" />
                  <span className="font-medium">Secure Checkout</span>
                </div>
                <p className="text-sm text-muted-foreground">
                  Your payment information is encrypted and secure. We use industry-standard security measures to protect your data.
                </p>
              </div>
            </CardContent>
          </Card>
          
          <div className="mt-4 flex items-center justify-center gap-2 text-sm text-muted-foreground">
            <CreditCard className="w-4 h-4" />
            We accept all major credit cards
          </div>
        </div>
      </div>
    </div>
  );
}
