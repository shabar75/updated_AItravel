// import { createContext, ReactNode, useContext } from "react";
// import {
//   useQuery,
//   useMutation,
//   UseMutationResult,
// } from "@tanstack/react-query";
// import { insertUserSchema, User as SelectUser, InsertUser } from "@shared/schema";
// import { getQueryFn, apiRequest, queryClient } from "../lib/queryClient";
// import { useToast } from "@/hooks/use-toast";

// type AuthContextType = {
//   user: SelectUser | null;
//   isLoading: boolean;
//   error: Error | null;
//   loginMutation: UseMutationResult<SelectUser, Error, LoginData>;
//   logoutMutation: UseMutationResult<void, Error, void>;
//   registerMutation: UseMutationResult<SelectUser, Error, InsertUser>;
// };

// type LoginData = Pick<InsertUser, "username" | "password">;

// export const AuthContext = createContext<AuthContextType | null>(null);

// export function AuthProvider({ children }: { children: ReactNode }) {
//   const { toast } = useToast();

//   // Query for current user
//   const {
//     data: user,
//     error,
//     isLoading,
//   } = useQuery<SelectUser | null>({
//     queryKey: ["/api/user"],
//     queryFn: async () => {
//       try {
//         const response = await fetch("/api/user", {
//           credentials: "include"
//         });
//         if (response.status === 401) {
//           return null;
//         }
//         if (!response.ok) {
//           throw new Error("Failed to fetch user");
//         }
//         return response.json();
//       } catch (error) {
//         console.error("Error fetching user:", error);
//         return null;
//       }
//     },
//     staleTime: 5 * 60 * 1000, // Consider data fresh for 5 minutes
//     retry: false
//   });

//   // Login mutation
//   const loginMutation = useMutation({
//     mutationFn: async (credentials: LoginData) => {
//       const response = await fetch("/api/login", {
//         method: "POST",
//         headers: {
//           "Content-Type": "application/json",
//         },
//         credentials: "include",
//         body: JSON.stringify(credentials),
//       });

//       if (!response.ok) {
//         const error = await response.json();
//         throw new Error(error.message || "Login failed");
//       }

//       return response.json();
//     },
//     onSuccess: (user: SelectUser) => {
//       queryClient.setQueryData(["/api/user"], user);
//       toast({
//         title: "Login successful",
//         description: "Welcome back!",
//       });
//     },
//     onError: (error: Error) => {
//       toast({
//         title: "Login failed",
//         description: error.message,
//         variant: "destructive",
//       });
//     },
//   });

//   // Register mutation
//   const registerMutation = useMutation({
//     mutationFn: async (credentials: InsertUser) => {
//       const response = await fetch("/api/register", {
//         method: "POST",
//         headers: {
//           "Content-Type": "application/json",
//         },
//         credentials: "include",
//         body: JSON.stringify(credentials),
//       });

//       if (!response.ok) {
//         const error = await response.json();
//         throw new Error(error.message || "Registration failed");
//       }

//       return response.json();
//     },
//     onSuccess: (user: SelectUser) => {
//       queryClient.setQueryData(["/api/user"], user);
//       toast({
//         title: "Registration successful",
//         description: "Welcome to our platform!",
//       });
//     },
//     onError: (error: Error) => {
//       toast({
//         title: "Registration failed",
//         description: error.message,
//         variant: "destructive",
//       });
//     },
//   });

//   // Logout mutation
//   const logoutMutation = useMutation({
//     mutationFn: async () => {
//       const response = await fetch("/api/logout", {
//         method: "POST",
//         credentials: "include",
//       });

//       if (!response.ok) {
//         throw new Error("Logout failed");
//       }
//     },
//     onSuccess: () => {
//       queryClient.setQueryData(["/api/user"], null);
//       queryClient.clear();
//       toast({
//         title: "Logged out",
//         description: "You have been successfully logged out",
//       });
//     },
//     onError: (error: Error) => {
//       toast({
//         title: "Logout failed",
//         description: error.message,
//         variant: "destructive",
//       });
//     },
//   });

//   return (
//     <AuthContext.Provider
//       value={{
//         user: user ?? null,
//         isLoading,
//         error,
//         loginMutation,
//         logoutMutation,
//         registerMutation,
//       }}
//     >
//       {children}
//     </AuthContext.Provider>
//   );
// }

// export function useAuth() {
//   const context = useContext(AuthContext);
//   if (!context) {
//     throw new Error("useAuth must be used within an AuthProvider");
//   }
  
//   // Add helper function to check if user logged in via Google
//   const isGoogleUser = () => {
//     return context.user?.google_id ? true : false;
//   };

//   return {
//     ...context,
//     isGoogleUser
//   };
// }



import { createContext, ReactNode, useContext } from "react";
import {
  useQuery,
  useMutation,
  UseMutationResult,
} from "@tanstack/react-query";
import { insertUserSchema, User as SelectUser, InsertUser } from "@shared/schema";
import { queryClient } from "../lib/queryClient";
import { useToast } from "@/hooks/use-toast";

type AuthContextType = {
  user: SelectUser | null;
  isLoading: boolean;
  error: Error | null;
  loginMutation: UseMutationResult<SelectUser, Error, LoginData>;
  logoutMutation: UseMutationResult<void, Error, void>;
  registerMutation: UseMutationResult<SelectUser, Error, InsertUser>;
  googleLoginMutation: UseMutationResult<SelectUser | null, Error, void>;
};

type LoginData = Pick<InsertUser, "username" | "password">;

export const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { toast } = useToast();

  // Query for current user
  const {
    data: user,
    error,
    isLoading,
  } = useQuery<SelectUser | null>({
    queryKey: ["/api/user"],
    queryFn: async () => {
      try {
        const response = await fetch("/api/user", {
          credentials: "include",
        });
        if (response.status === 401) {
          return null;
        }
        if (!response.ok) {
          throw new Error("Failed to fetch user");
        }
        return response.json();
      } catch (error) {
        console.error("Error fetching user:", error);
        return null;
      }
    },
    staleTime: 5 * 60 * 1000, // Consider data fresh for 5 minutes
    retry: false,
  });

  // Login mutation
  const loginMutation = useMutation({
    mutationFn: async (credentials: LoginData) => {
      const response = await fetch("/api/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify(credentials),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Login failed");
      }

      return response.json();
    },
    onSuccess: (user: SelectUser) => {
      queryClient.setQueryData(["/api/user"], user);
      toast({
        title: "Login successful",
        description: "Welcome back!",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Login failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Register mutation
  const registerMutation = useMutation({
    mutationFn: async (credentials: InsertUser) => {
      const response = await fetch("/api/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify(credentials),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Registration failed");
      }

      return response.json();
    },
    onSuccess: (user: SelectUser) => {
      queryClient.setQueryData(["/api/user"], user);
      toast({
        title: "User registered"
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Registration failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Google login mutation
  const googleLoginMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch("/api/user", {
        credentials: "include",
      });
      if (response.status === 401) {
        return null;
      }
      if (!response.ok) {
        throw new Error("Failed to fetch user after Google login");
      }
      return response.json();
    },
    onSuccess: (user: SelectUser | null) => {
      if (user) {
        queryClient.setQueryData(["/api/user"], user);
        toast({
          title: "Google Login Successful",
          description: `Welcome, ${user.display_name || user.username}!`,
        });
      }
    },
    onError: (error: Error) => {
      toast({
        title: "Google Login Failed",
        description: error.message || "An error occurred during Google login",
        variant: "destructive",
      });
    },
  });

  // Logout mutation
  const logoutMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch("/api/logout", {
        method: "POST",
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error("Logout failed");
      }
    },
    onSuccess: () => {
      queryClient.setQueryData(["/api/user"], null);
      queryClient.clear();
      toast({
        title: "Logged out",
        description: "You have been successfully logged out",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Logout failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  return (
    <AuthContext.Provider
      value={{
        user: user ?? null,
        isLoading,
        error,
        loginMutation,
        logoutMutation,
        registerMutation,
        googleLoginMutation,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }

  // Add helper function to check if user logged in via Google
  const isGoogleUser = () => {
    return context.user?.google_id ? true : false;
  };

  return {
    ...context,
    isGoogleUser,
  };
}