import React from 'react';

// Add wave animation styles
const waveStyles = `
  @keyframes wave-1 {
    0%, 100% { height: 0.5rem; }
    50% { height: 1rem; }
  }
  
  @keyframes wave-2 {
    0%, 100% { height: 0.75rem; }
    50% { height: 0.25rem; }
  }
  
  @keyframes wave-3 {
    0%, 100% { height: 1rem; }
    50% { height: 0.5rem; }
  }
  
  .animate-wave-1 {
    animation: wave-1 1.5s ease-in-out infinite;
  }
  
  .animate-wave-2 {
    animation: wave-2 1.5s ease-in-out infinite 0.2s;
  }
  
  .animate-wave-3 {
    animation: wave-3 1.5s ease-in-out infinite 0.4s;
  }
`;

interface SignalBarsProps {
  strength: 'good' | 'medium' | 'poor' | 'offline';
  className?: string;
  isLoading?: boolean; // Add loading state
}

const SignalBars: React.FC<SignalBarsProps> = ({ 
  strength, 
  className = '', 
  isLoading = false 
}) => {
  const getBarColor = (barLevel: 1 | 2 | 3) => {
    if (isLoading) {
      // Gray color for loading state
      return 'bg-gray-400';
    }
    
    switch (strength) {
      case 'good':
        return barLevel === 1 ? 'bg-green-500' : barLevel === 2 ? 'bg-green-500' : 'bg-green-500';
      case 'medium':
        return barLevel === 1 ? 'bg-yellow-500' : barLevel === 2 ? 'bg-yellow-500' : 'bg-gray-300';
      case 'poor':
        return barLevel === 1 ? 'bg-red-500' : 'bg-gray-300';
      case 'offline':
        return 'bg-gray-400';
      default:
        return 'bg-gray-400';
    }
  };

  const getBarHeight = (barLevel: 1 | 2 | 3) => {
    if (isLoading) {
      // Dynamic heights for wave animation
      return barLevel === 1 ? 'h-2' : barLevel === 2 ? 'h-3' : 'h-4';
    }
    
    switch (barLevel) {
      case 1: return 'h-2';
      case 2: return 'h-3';
      case 3: return 'h-4';
      default: return 'h-2';
    }
  };

  const getAnimationClass = (barLevel: 1 | 2 | 3) => {
    if (!isLoading) return '';
    
    // Staggered animation for wave effect
    switch (barLevel) {
      case 1: return 'animate-wave-1';
      case 2: return 'animate-wave-2';
      case 3: return 'animate-wave-3';
      default: return '';
    }
  };

  return (
    <>
      <style>{waveStyles}</style>
      <div className={`flex items-end gap-0.5 ${className}`}>
        {/* Bar 1 - Always visible */}
        <div className={`w-1 ${getBarHeight(1)} ${getBarColor(1)} ${getAnimationClass(1)} rounded-sm transition-all duration-300`} />
        
        {/* Bar 2 - Always visible */}
        <div className={`w-1 ${getBarHeight(2)} ${getBarColor(2)} ${getAnimationClass(2)} rounded-sm transition-all duration-300`} />
        
        {/* Bar 3 - Always visible */}
        <div className={`w-1 ${getBarHeight(3)} ${getBarColor(3)} ${getAnimationClass(3)} rounded-sm transition-all duration-300`} />
      </div>
    </>
  );
};

export default SignalBars;
