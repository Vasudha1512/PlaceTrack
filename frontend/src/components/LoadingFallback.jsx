import React from 'react';
import { Loader2 } from 'lucide-react';

const LoadingFallback = ({ message = 'Loading portal...' }) => {
  return (
    <div 
      className="min-h-[60vh] flex flex-col items-center justify-center p-8" 
      role="status" 
      aria-live="polite"
    >
      <div className="w-12 h-12 rounded-full border-4 border-blue-100 border-t-blue-600 animate-spin mb-4 flex items-center justify-center">
        <Loader2 className="w-5 h-5 text-blue-600 animate-spin" />
      </div>
      <p className="text-sm font-medium text-slate-600 animate-pulse">{message}</p>
    </div>
  );
};

export default LoadingFallback;
