// export interface Theme {
//   primaryColor: string;
//   secondaryColor: string;
//   background: string;
//   text: string;
//   accent: string;
//   font: string;
// }

// export const themes: Record<string, Theme> = {
//   adventure: {
//     primaryColor: "bg-green-700",
//     secondaryColor: "bg-yellow-600",
//     background: "bg-gray-800",
//     text: "text-white",
//     accent: "bg-orange-500",
//     font: "font-bold",
//   },
//   luxury: {
//     primaryColor: "bg-yellow-500",
//     secondaryColor: "bg-black",
//     background: "bg-gray-900",
//     text: "text-white",
//     accent: "bg-purple-500",
//     font: "font-serif",
//   },
//   cultural: {
//     primaryColor: "bg-red-600",
//     secondaryColor: "bg-orange-500",
//     background: "bg-warmGray-100",
//     text: "text-gray-900",
//     accent: "bg-yellow-500",
//     font: "font-semibold",
//   },
//   budget: {
//     primaryColor: "bg-blue-500",
//     secondaryColor: "bg-gray-400",
//     background: "bg-gray-100",
//     text: "text-gray-900",
//     accent: "bg-blue-300",
//     font: "font-normal",
//   },
//   family: {
//     primaryColor: "bg-blue-400",
//     secondaryColor: "bg-yellow-400",
//     background: "bg-white",
//     text: "text-gray-900",
//     accent: "bg-green-400",
//     font: "font-rounded",
//   },
//   default: {
//     primaryColor: "bg-blue-600",
//     secondaryColor: "bg-gray-500",
//     background: "bg-white",
//     text: "text-gray-900",
//     accent: "bg-blue-400",
//     font: "font-normal",
//   },
// };

// export const interestAccents: Record<string, string> = {
//   history: "bg-brown-500",
//   food: "bg-red-400",
//   nature: "bg-green-500",
//   shopping: "bg-pink-400",
//   relaxation: "bg-teal-400",
// };

// export const getTheme = (
//   travelStyle: string[] = [],
//   interests: string[] = []
// ): Theme => {
//   const primaryStyle = travelStyle[0] || "default";
//   const baseTheme = themes[primaryStyle] || themes.default;

//   const primaryInterest = interests[0];
//   if (primaryInterest && interestAccents[primaryInterest]) {
//     return {
//       ...baseTheme,
//       accent: interestAccents[primaryInterest],
//     };
//   }

//   return baseTheme;
// };


export interface Theme {
  primaryColor: string; // HSL: e.g., "120 60% 40%"
  primaryForegroundColor: string;
  secondaryColor: string;
  secondaryForegroundColor: string;
  backgroundColor: string;
  foregroundColor: string;
  accentColor: string;
  accentForegroundColor: string;
  font: string; // Tailwind class, e.g., "font-bold"
}

// Utility to convert Tailwind classes to HSL (approximate)
const tailwindToHSL: Record<string, string> = {
  "bg-green-700": "120 60% 40%",
  "bg-yellow-600": "30 60% 45%",
  "bg-gray-800": "210 20% 20%",
  "text-white": "0 0% 100%",
  "bg-orange-500": "25 80% 50%",
  "bg-yellow-500": "51 100% 50%",
  "bg-black": "0 0% 0%",
  "bg-gray-900": "210 20% 10%",
  "bg-purple-500": "270 60% 50%",
  "bg-red-600": "0 70% 50%",
  "bg-warmGray-100": "30 20% 95%",
  "text-gray-900": "210 20% 20%",
  "bg-blue-500": "220 60% 50%",
  "bg-gray-400": "210 20% 60%",
  "bg-gray-100": "210 20% 95%",
  "bg-blue-300": "220 60% 70%",
  "bg-blue-400": "220 60% 60%",
  "bg-yellow-400": "60 80% 60%",
  "bg-green-400": "120 60% 50%",
  "bg-blue-600": "221 83% 53%",
  "bg-brown-500": "30 60% 40%",
  "bg-red-400": "0 70% 60%",
  "bg-green-500": "120 60% 50%",
  "bg-pink-400": "330 60% 60%",
  "bg-teal-400": "180 60% 50%",
};

export const themes: Record<string, Theme> = {
  adventure: {
    primaryColor: tailwindToHSL["bg-green-700"],
    primaryForegroundColor: tailwindToHSL["text-white"],
    secondaryColor: tailwindToHSL["bg-yellow-600"],
    secondaryForegroundColor: tailwindToHSL["text-white"],
    backgroundColor: tailwindToHSL["bg-gray-800"],
    foregroundColor: tailwindToHSL["text-white"],
    accentColor: tailwindToHSL["bg-orange-500"],
    accentForegroundColor: tailwindToHSL["text-white"],
    font: "font-bold",
  },
  luxury: {
    primaryColor: tailwindToHSL["bg-yellow-500"],
    primaryForegroundColor: tailwindToHSL["text-white"],
    secondaryColor: tailwindToHSL["bg-black"],
    secondaryForegroundColor: tailwindToHSL["text-white"],
    backgroundColor: tailwindToHSL["bg-gray-900"],
    foregroundColor: tailwindToHSL["text-white"],
    accentColor: tailwindToHSL["bg-purple-500"],
    accentForegroundColor: tailwindToHSL["text-white"],
    font: "font-serif",
  },
  cultural: {
    primaryColor: tailwindToHSL["bg-red-600"],
    primaryForegroundColor: tailwindToHSL["text-white"],
    secondaryColor: tailwindToHSL["bg-orange-500"],
    secondaryForegroundColor: tailwindToHSL["text-white"],
    backgroundColor: tailwindToHSL["bg-warmGray-100"],
    foregroundColor: tailwindToHSL["text-gray-900"],
    accentColor: tailwindToHSL["bg-yellow-500"],
    accentForegroundColor: tailwindToHSL["text-white"],
    font: "font-semibold",
  },
  budget: {
    primaryColor: tailwindToHSL["bg-blue-500"],
    primaryForegroundColor: tailwindToHSL["text-white"],
    secondaryColor: tailwindToHSL["bg-gray-400"],
    secondaryForegroundColor: tailwindToHSL["text-white"],
    backgroundColor: tailwindToHSL["bg-gray-100"],
    foregroundColor: tailwindToHSL["text-gray-900"],
    accentColor: tailwindToHSL["bg-blue-300"],
    accentForegroundColor: tailwindToHSL["text-white"],
    font: "font-normal",
  },
  family: {
    primaryColor: tailwindToHSL["bg-blue-400"],
    primaryForegroundColor: tailwindToHSL["text-white"],
    secondaryColor: tailwindToHSL["bg-yellow-400"],
    secondaryForegroundColor: tailwindToHSL["text-white"],
    backgroundColor: "210 40% 98%", // Fixed to match global.css
    foregroundColor: tailwindToHSL["text-gray-900"],
    accentColor: tailwindToHSL["bg-green-400"],
    accentForegroundColor: tailwindToHSL["text-white"],
    font: "font-rounded",
  },
  default: {
    primaryColor: tailwindToHSL["bg-blue-600"],
    primaryForegroundColor: tailwindToHSL["text-white"],
    secondaryColor: tailwindToHSL["bg-gray-400"],
    secondaryForegroundColor: tailwindToHSL["text-white"],
    backgroundColor: "210 40% 98%", // Fixed to match global.css
    foregroundColor: tailwindToHSL["text-gray-900"],
    accentColor: tailwindToHSL["bg-blue-300"],
    accentForegroundColor: tailwindToHSL["text-white"],
    font: "font-normal",
  },
};

export const interestAccents: Record<string, string> = {
  history: tailwindToHSL["bg-brown-500"],
  food: tailwindToHSL["bg-red-400"],
  nature: tailwindToHSL["bg-green-500"],
  shopping: tailwindToHSL["bg-pink-400"],
  relaxation: tailwindToHSL["bg-teal-400"],
};

export const getTheme = (
  travelStyle: string[] = [],
  interests: string[] = []
): Theme => {
  const primaryStyle = travelStyle[0] || "default";
  const baseTheme = themes[primaryStyle] || themes.default;

  const primaryInterest = interests[0];
  if (primaryInterest && interestAccents[primaryInterest]) {
    return {
      ...baseTheme,
      accentColor: interestAccents[primaryInterest],
    };
  }

  return baseTheme;
};