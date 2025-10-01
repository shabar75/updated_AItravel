// import { useState, useEffect } from 'react';
// import { useLocation, useRoute } from 'wouter';
// import { useQuery } from '@tanstack/react-query';
// import axios from 'axios';
// import { format } from 'date-fns';
// import { Button } from "@/components/ui/button";
// import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
// import { Skeleton } from "@/components/ui/skeleton";
// import { AlertCircle, ArrowLeft } from 'lucide-react';
// import { useToast } from "@/hooks/use-toast";

// type Vendor = {
//   id: string;
//   name: string;
//   price: number;
//   bookingUrl: string;
//   rating: number;
// };

// type Flight = {
//   id: string;
//   airline: string;
//   from: string;
//   to: string;
//   departure: string;
//   arrival: string;
//   price: number;
//   class?: string;
//   stops?: number;
//   amenities?: string[];
//   duration?: string;
// };

// export default function FlightVendorsPage() {
//   const [location, setLocation] = useLocation();
//   const [match, params] = useRoute('/flights/vendors/:id');
//   const { toast } = useToast();
//   const flightId = params?.id; // Extract flightId from route params
//   const { state } = useLocation() as any;
//   const flight = state?.flight as Flight | undefined;

//   // Fetch vendors data
//   const { data: vendorsData, isLoading, isError, error } = useQuery({
//     queryKey: ['vendors', flightId],
//     queryFn: async () => {
//       console.log(`Fetching vendors for flightId: ${flightId}`); // Debug log
//       if (!flightId) throw new Error('No flight ID provided');
//       const response = await axios.get(`/api/vendors/${flightId}`); // Match your API endpoint
//       return response.data.flightVendors as Vendor[]; // Extract the flightVendors array
//     },
//     enabled: !!flightId, // Only run if flightId exists
//   });

//   const vendors = vendorsData || []; // Default to empty array if no data

//   // Handle back navigation
//   const handleBack = () => {
//     setLocation('/flights');
//   };

//   // Debug logs
//   useEffect(() => {
//     console.log('Flight ID:', flightId);
//     console.log('Location State:', state);
//     console.log('Vendors Data:', vendorsData); // Add this to verify the data structure
//   }, [flightId, state, vendorsData]);

//   if (!match) return <div>Invalid route</div>; // Handle invalid route

//   return (
//     <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-50">
//       <div className="container mx-auto py-8 px-4">
//         {/* Header */}
//         <div className="mb-6 flex items-center justify-between">
//           <Button variant="outline" onClick={handleBack}>
//             <ArrowLeft className="mr-2 h-4 w-4" /> Back to Flights
//           </Button>
//           {flight && (
//             <h1 className="text-2xl font-bold">
//               Vendors for {flight.airline} Flight #{flight.id}
//             </h1>
//           )}
//         </div>

//         {/* Loading State */}
//         {isLoading && (
//           <div className="space-y-4">
//             {[1, 2, 3].map((i) => (
//               <Card key={i} className="overflow-hidden">
//                 <CardContent className="p-6 space-y-4">
//                   <div className="flex items-center justify-between">
//                     <Skeleton className="h-6 w-32" />
//                     <Skeleton className="h-6 w-24" />
//                   </div>
//                 </CardContent>
//               </Card>
//             ))}
//           </div>
//         )}

//         {/* Error State */}
//         {isError && (
//           <Card className="bg-red-50 border-red-200">
//             <CardContent className="p-6">
//               <div className="flex items-center gap-3 text-red-600">
//                 <AlertCircle className="h-5 w-5" />
//                 <div>
//                   <h3 className="font-medium">Error loading vendors</h3>
//                   <p className="text-sm">There was a problem fetching vendor data. Please try again later.</p>
//                   {error && <p className="text-xs mt-2 text-red-500">Error details: {(error as any)?.message}</p>}
//                 </div>
//               </div>
//             </CardContent>
//           </Card>
//         )}

//         {/* Vendors List */}
//         {!isLoading && !isError && vendors.length > 0 && (
//           <div className="space-y-4">
//             {vendors.map((vendor: Vendor) => (
//               <Card key={vendor.id} className="overflow-hidden hover:shadow-md transition-shadow">
//                 <CardContent className="p-6">
//                   <div className="flex items-center justify-between">
//                     <div>
//                       <h3 className="font-medium">{vendor.name}</h3>
//                       <p className="text-sm text-gray-500">Rating: {vendor.rating}/5</p>
//                     </div>
//                     <div className="text-right">
//                       <p className="text-lg font-bold">{formatPrice(vendor.price)}</p>
//                       <a
//                         href={vendor.bookingUrl}
//                         target="_blank"
//                         rel="noopener noreferrer"
//                         className="text-sm text-blue-600 hover:underline"
//                       >
//                         Book Now
//                       </a>
//                     </div>
//                   </div>
//                 </CardContent>
//               </Card>
//             ))}
//           </div>
//         )}

//         {/* No Vendors Message */}
//         {!isLoading && !isError && vendors.length === 0 && (
//           <Card className="bg-yellow-50 border-yellow-200">
//             <CardContent className="p-6">
//               <p className="text-center text-gray-500">No vendors available for this flight.</p>
//             </CardContent>
//           </Card>
//         )}
//       </div>
//     </div>
//   );

//   // Helper function to format price
//   function formatPrice(price: number): string {
//     return new Intl.NumberFormat('en-US', {
//       style: 'currency',
//       currency: 'USD',
//       minimumFractionDigits: 0,
//       maximumFractionDigits: 0,
//     }).format(price);
//   }
// }

// above is older version withour medal and sorting

// import { useState, useEffect } from 'react';
// import { useLocation, useRoute } from 'wouter';
// import { useQuery } from '@tanstack/react-query';
// import axios from 'axios';
// import { format } from 'date-fns';
// import { Button } from "@/components/ui/button";
// import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
// import { Skeleton } from "@/components/ui/skeleton";
// import { AlertCircle, ArrowLeft } from 'lucide-react';
// import { useToast } from "@/hooks/use-toast";

// // Icon for the gold medal (using a simple SVG or Lucide icon)
// import { Award } from 'lucide-react';

// type Vendor = {
//   id: string;
//   name: string;
//   price: number;
//   bookingUrl: string;
//   rating: number;
// };

// type Flight = {
//   id: string;
//   airline: string;
//   from: string;
//   to: string;
//   departure: string;
//   arrival: string;
//   price: number;
//   class?: string;
//   stops?: number;
//   amenities?: string[];
//   duration?: string;
// };

// export default function FlightVendorsPage() {
//   const [location, setLocation] = useLocation();
//   const [match, params] = useRoute('/flights/vendors/:id');
//   const { toast } = useToast();
//   const flightId = params?.id;
//   const { state } = useLocation() as any;
//   const flight = state?.flight as Flight | undefined;

//   // Fetch vendors data
//   const { data: vendorsData, isLoading, isError, error } = useQuery({
//     queryKey: ['vendors', flightId],
//     queryFn: async () => {
//       console.log(`Fetching vendors for flightId: ${flightId}`);
//       if (!flightId) throw new Error('No flight ID provided');
//       const response = await axios.get(`/api/vendors/${flightId}`);
//       return response.data.flightVendors as Vendor[];
//     },
//     enabled: !!flightId,
//   });

//   const vendors = vendorsData || [];

//   // Handle back navigation
//   const handleBack = () => {
//     setLocation('/flights');
//   };

//   // Debug logs
//   useEffect(() => {
//     console.log('Flight ID:', flightId);
//     console.log('Location State:', state);
//     console.log('Vendors Data:', vendorsData);
//   }, [flightId, state, vendorsData]);

//   if (!match) return <div>Invalid route</div>;

//   // Sort vendors by price (lowest to highest)
//   const sortedVendors = [...vendors].sort((a, b) => a.price - b.price);
//   // Find the vendor with the lowest price
//   const lowestPriceVendor = sortedVendors[0];

//   return (
//     <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-50">
//       <div className="container mx-auto py-8 px-4">
//         {/* Header */}
//         <div className="mb-6 flex items-center justify-between">
//           <Button variant="outline" onClick={handleBack}>
//             <ArrowLeft className="mr-2 h-4 w-4" /> Back to Flights
//           </Button>
//           {flight && (
//             <h1 className="text-2xl font-bold">
//               Vendors for {flight.airline} Flight #{flight.id}
//             </h1>
//           )}
//         </div>

//         {/* Loading State */}
//         {isLoading && (
//           <div className="space-y-4">
//             {[1, 2, 3].map((i) => (
//               <Card key={i} className="overflow-hidden">
//                 <CardContent className="p-6 space-y-4">
//                   <div className="flex items-center justify-between">
//                     <Skeleton className="h-6 w-32" />
//                     <Skeleton className="h-6 w-24" />
//                   </div>
//                 </CardContent>
//               </Card>
//             ))}
//           </div>
//         )}

//         {/* Error State */}
//         {isError && (
//           <Card className="bg-red-50 border-red-200">
//             <CardContent className="p-6">
//               <div className="flex items-center gap-3 text-red-600">
//                 <AlertCircle className="h-5 w-5" />
//                 <div>
//                   <h3 className="font-medium">Error loading vendors</h3>
//                   <p className="text-sm">There was a problem fetching vendor data. Please try again later.</p>
//                   {error && <p className="text-xs mt-2 text-red-500">Error details: {(error as any)?.message}</p>}
//                 </div>
//               </div>
//             </CardContent>
//           </Card>
//         )}

//         {/* Vendors List */}
//         {!isLoading && !isError && vendors.length > 0 && (
//           <div className="space-y-4">
//             {sortedVendors.map((vendor: Vendor) => {
//               const isLowestPrice = vendor.id === lowestPriceVendor.id;
//               return (
//                 <Card key={vendor.id} className="overflow-hidden hover:shadow-md transition-shadow">
//                   <CardContent className="p-6">
//                     <div className="flex items-center justify-between">
//                       <div className="flex items-center gap-2">
//                         <h3 className="font-medium">{vendor.name}</h3>
//                         {isLowestPrice && (
//                           <div className="flex items-center">
//                             <Award className="h-8 w-8 text-yellow-500 animate-pulse" /> {/* Increased to h-8 w-8 */}
//                             <span className="ml-1 text-yellow-600 text-sm font-semibold">Best Deal</span>
//                           </div>
//                         )}
//                         <p className="text-sm text-gray-500">Rating: {vendor.rating}/5</p>
//                       </div>
//                       <div className="text-right">
//                         <p className="text-lg font-bold">{formatPrice(vendor.price)}</p>
//                         <a
//                           href={vendor.bookingUrl}
//                           target="_blank"
//                           rel="noopener noreferrer"
//                           className="inline-block mt-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
//                         >
//                           Book Now
//                         </a>
//                       </div>
//                     </div>
//                   </CardContent>
//                 </Card>
//               );
//             })}
//           </div>
//         )}

//         {/* No Vendors Message */}
//         {!isLoading && !isError && vendors.length === 0 && (
//           <Card className="bg-yellow-50 border-yellow-200">
//             <CardContent className="p-6">
//               <p className="text-center text-gray-500">No vendors available for this flight.</p>
//             </CardContent>
//           </Card>
//         )}
//       </div>
//     </div>
//   );

//   // Helper function to format price
//   function formatPrice(price: number): string {
//     return new Intl.NumberFormat('en-US', {
//       style: 'currency',
//       currency: 'USD',
//       minimumFractionDigits: 0,
//       maximumFractionDigits: 0,
//     }).format(price);
//   }
// }


import { useState, useEffect } from 'react';
import { useLocation, useRoute } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { format } from 'date-fns';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertCircle, ArrowLeft, Award, Plane, ArrowRight } from 'lucide-react';

// Define the types
type Vendor = {
  id: string;
  name: string;
  price: number;
  bookingUrl: string;
  rating: number;
};

type Flight = {
  id: string;
  airline: string;
  from: string;
  to: string;
  departure: string;
  arrival: string;
  price: number;
  class?: string;
  stops?: number;
  duration?: string;
  departureCity?: string;
  arrivalCity? : string;
};

export default function FlightVendorsPage() {
  const [, setLocation] = useLocation();
  const [match, params] = useRoute('/flights/vendors/:id');
  const flightId = params?.id;

  // 1. Get flight from location state first (passed from previous page)
  const { state } = useLocation() as { state: { flight: Flight } | null };
  
  // 2. Use a local state to hold the flight data, initialized from the location state.
  const [flight, setFlight] = useState<Flight | null>(state?.flight || null);

  // 3. This effect runs on page load to get data from sessionStorage if state is lost
  useEffect(() => {
    if (!flight && flightId) {
      const storedFlightData = sessionStorage.getItem('selectedFlight');
      if (storedFlightData) {
        const storedFlight = JSON.parse(storedFlightData);
        // Ensure the stored flight matches the ID in the URL to prevent mismatches
        if (storedFlight.id === flightId) {
          setFlight(storedFlight);
        }
      }
    }
  }, [flight, flightId]); // Reruns if these dependencies change

  // Fetch vendors (this part remains the same)
  const { data: vendorsData, isLoading: isLoadingVendors, isError, error } = useQuery({
    queryKey: ['vendors', flightId],
    queryFn: async () => {
      if (!flightId) throw new Error('No flight ID provided');
      const response = await axios.get(`/api/vendors/${flightId}`);
      return response.data.flightVendors as Vendor[];
    },
    enabled: !!flightId,
  });

  const vendors = vendorsData || [];
  const sortedVendors = [...vendors].sort((a, b) => a.price - b.price);
  const lowestPriceVendor = sortedVendors[0];

  console.log("flights =========", flight);

  const handleBack = () => setLocation('/flights');
  
  const formatPrice = (price: number): string => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(price);

  if (!match) return <div>Invalid route</div>;

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container mx-auto py-8 px-4">
        {/* Header */}
        <header className="mb-8 flex items-center justify-between">
          <Button variant="outline" onClick={handleBack}>
            <ArrowLeft className="mr-2 h-4 w-4" /> Back to Flights
          </Button>
          <div className="text-center">
            <h1 className="text-3xl font-bold text-gray-800">
              {/* This will now show details correctly, even on refresh */}
              {flight ? `Your Trip to ${flight.arrivalCity}` : 'Loading Trip Details...'}
            </h1>
            <p className="text-lg text-gray-500 mt-1">Select a vendor to complete your booking</p>
          </div>
          <div style={{ width: '158px' }} aria-hidden="true" />
        </header>

        {/* Main Content Grid */}
        <main className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Side: Journey Details */}
          <aside className="lg:col-span-1">
            {!flight && <Skeleton className="sticky top-8 h-96 w-full rounded-lg" />}
            {flight && (
              <Card className="sticky top-8 shadow-md">
                <CardHeader><CardTitle className="flex items-center gap-3 text-xl"><Plane className="h-6 w-6 text-blue-600" /><span>Journey Details</span></CardTitle></CardHeader>
                <CardContent className="space-y-4 text-sm">
                  <div className="flex justify-between items-center text-base font-semibold text-gray-800">
                    <span>{flight.from}</span>
                    <ArrowRight className="h-5 w-5 text-gray-400" />
                    <span>{flight.to}</span>
                  </div>
                  <div className="border-t pt-4 space-y-2">
                    <p><span className="font-semibold text-gray-600">Airline:</span> {flight.airline}</p>
                    <p><span className="font-semibold text-gray-600">Departure:</span> {format(new Date(flight.departure), 'MMM dd, yyyy, h:mm a')}</p>
                    <p><span className="font-semibold text-gray-600">Arrival:</span> {format(new Date(flight.arrival), 'MMM dd, yyyy, h:mm a')}</p>
                    <p><span className="font-semibold text-gray-600">Duration:</span> {flight.duration}</p>
                    <p><span className="font-semibold text-gray-600">Stops:</span> {flight.stops === 0 ? 'Direct' : `${flight.stops} Stop${flight.stops && flight.stops > 1 ? 's' : ''}`}</p>
                    {flight.class && <p><span className="font-semibold text-gray-600">Class:</span> {flight.class}</p>}
                  </div>
                </CardContent>
              </Card>
            )}
          </aside>

          {/* Right Side: Vendors List */}
          <section className="lg:col-span-2">
            {isLoadingVendors && <div className="space-y-4">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-28 w-full rounded-lg" />)}</div>}
            {isError && <Card className="bg-red-50 border-red-200"><CardContent className="p-6 text-red-700 flex items-center gap-3"><AlertCircle /> Error loading vendors.</CardContent></Card>}
            {!isLoadingVendors && !isError && vendors.length > 0 && (
              <div className="space-y-4">
                <h2 className="text-2xl font-bold text-gray-700">Available Vendors</h2>
                {sortedVendors.map((vendor) => (
                  <Card key={vendor.id} className={`overflow-hidden hover:shadow-xl transition-shadow border-2 ${vendor.id === lowestPriceVendor?.id ? 'border-yellow-400 bg-yellow-50' : 'border-transparent'}`}>
                    <CardContent className="p-6 flex items-center justify-between gap-4">
                      <div className="flex-grow">
                        <h3 className="font-bold text-lg">{vendor.name}</h3>
                        <p className="text-sm text-gray-500">Rating: {vendor.rating}/5</p>
                        {vendor.id === lowestPriceVendor?.id && <div className="flex items-center mt-2 text-yellow-600"><Award className="h-5 w-5 mr-1" /><span className="text-sm font-semibold">Best Deal</span></div>}
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className="text-xl font-bold text-gray-800">{formatPrice(vendor.price)}</p>
                        <Button asChild className="mt-2 bg-blue-600 hover:bg-blue-700"><a href={vendor.bookingUrl} target="_blank" rel="noopener noreferrer">Book Now</a></Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
            {!isLoadingVendors && !isError && vendors.length === 0 && <Card><CardContent className="p-10 text-center text-gray-500">No vendors found for this flight.</CardContent></Card>}
          </section>
        </main>
      </div>
    </div>
  );
}