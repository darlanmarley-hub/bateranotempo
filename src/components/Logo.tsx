import React from 'react';
import { Activity } from 'lucide-react';

export default function Logo({ className = '' }: { className?: string }) {
  return (
    <div className={`flex items-center space-x-3 ${className}`}>
      <Activity className="w-8 h-8 text-yellow-500" strokeWidth={2.5} />
      <span className="text-2xl font-extrabold tracking-tight text-white">
        Batera no Tempo
      </span>
    </div>
  );
}
