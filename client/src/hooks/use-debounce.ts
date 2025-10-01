// import { useState, useEffect } from 'react';

// /**
//  * A hook to debounce a value
//  * Useful for delaying API calls when a user is typing in a search field
//  * @param value The value to debounce
//  * @param delay Delay in milliseconds
//  * @returns The debounced value
//  */
// export function useDebounce<T>(value: T, delay: number): T {
//   const [debouncedValue, setDebouncedValue] = useState<T>(value);

//   useEffect(() => {
//     // Set a timeout to update the debounced value after the specified delay
//     const timer = setTimeout(() => {
//       setDebouncedValue(value);
//     }, delay);

//     // Clean up the timeout if the value changes before the delay expires
//     return () => {
//       clearTimeout(timer);
//     };
//   }, [value, delay]);

//   return debouncedValue;
// }


import { useEffect, useRef } from 'react';

/**
 * A hook to debounce a function
 * Useful for delaying API calls triggered by user actions (e.g., button clicks)
 * @param callback The function to debounce
 * @param delay Delay in milliseconds
 * @returns A debounced version of the callback function
 */
function useDebounce<T extends (...args: any[]) => void>(callback: T, delay: number): T {
  const callbackRef = useRef(callback);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Update callbackRef when callback changes
  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);

  // Create the debounced function
  const debouncedCallback = (...args: Parameters<T>) => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    timeoutRef.current = setTimeout(() => {
      callbackRef.current(...args);
    }, delay);
  };

  // Clean up timeout on unmount
  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  return debouncedCallback as T;
}

export { useDebounce };