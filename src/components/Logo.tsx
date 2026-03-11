import React from 'react';

export default function Logo({ className = '' }: { className?: string }) {
  return (
    <div className={`flex items-center space-x-2 ${className}`}>
      <div className="relative flex items-center justify-center w-8 h-8 bg-yellow-500 rounded-lg shadow-lg shadow-yellow-500/20">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5 text-black">
          <path d="M2 9v6c0 1.66 4.48 3 10 3s10-1.34 10-3V9" />
          <path d="M12 12c5.52 0 10-1.34 10-3s-4.48-3-10-3-10 1.34-10 3 4.48 3 10 3z" />
          <path d="M7 10.5v4" />
          <path d="M12 11.5v4" />
          <path d="M17 10.5v4" />
        </svg>
      </div>
      <span className="text-xl font-black tracking-tight text-white">
        Batera<span className="text-yellow-500">NoTempo</span>
      </span>
    </div>
  );
}
