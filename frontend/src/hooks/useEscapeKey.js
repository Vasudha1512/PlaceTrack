import { useEffect } from 'react';

/**
 * Invokes `onClose` when the user presses the Escape key while `isActive` is true.
 */
export function useEscapeKey(isActive, onClose) {
  useEffect(() => {
    if (!isActive || typeof onClose !== 'function') return;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isActive, onClose]);
}

export default useEscapeKey;
