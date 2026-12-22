import { useEffect, useState } from 'react';

/**
 * Debounce a rapidly changing value (such as a search input) to prevent
 * unnecessary API requests while keeping immediate local input responsiveness.
 */
export function useDebouncedValue(value, delayMs = 300) {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedValue(value);
    }, delayMs);

    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debouncedValue;
}

export default useDebouncedValue;
