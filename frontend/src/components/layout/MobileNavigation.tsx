import React from 'react';
import { X } from 'lucide-react';
import { Sidebar } from './Sidebar';

interface MobileNavigationProps {
  isOpen: boolean;
  onClose: () => void;
}

export const MobileNavigation: React.FC<MobileNavigationProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex lg:hidden">
      <div className="fixed inset-0 bg-[#252824]/40" onClick={onClose} />
      <div className="relative z-10 flex h-full">
        <Sidebar onNavigate={onClose} />
        <button
          type="button"
          onClick={onClose}
          aria-label="Close menu"
          className="ml-2 mt-3 flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#252824] shadow-sm"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
