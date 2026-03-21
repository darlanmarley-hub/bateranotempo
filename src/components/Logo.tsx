import React from 'react';

export default function Logo({ className = '' }: { className?: string }) {
  return (
    <div className={`flex items-center space-x-3 ${className}`}>
      <img src="/logo.jpg" alt="Batera no Tempo Logo" className="w-10 h-10 rounded-full object-cover shadow-lg" />
      <span className="text-2xl font-extrabold tracking-tight text-white">
        Batera no Tempo
      </span>
    </div>
  );
}
