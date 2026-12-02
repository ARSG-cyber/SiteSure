import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidth?: string;
  children: React.ReactNode;
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  maxWidth = 'max-w-lg',
  children,
}) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      document.addEventListener('keydown', onKeyDown);
    }
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#252824]/40 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className={`w-full ${maxWidth} rounded-lg border border-[#E8E8E2] bg-white shadow-sm max-h-[90vh] flex flex-col`}>
        <div className="flex items-start justify-between border-b border-[#E8E8E2] px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-[#252824]">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-[#777B73]">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-md p-1 text-[#777B73] hover:bg-[#F0F0EA] hover:text-[#252824]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  );
};
