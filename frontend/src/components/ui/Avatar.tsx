import React from 'react';

interface AvatarProps {
  name: string;
  src?: string | null;
  size?: 'sm' | 'md' | 'lg';
}

const SIZES = {
  sm: 'h-7 w-7 text-[11px]',
  md: 'h-8 w-8 text-xs',
  lg: 'h-11 w-11 text-sm',
};

export const Avatar: React.FC<AvatarProps> = ({ name, src, size = 'md' }) => {
  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

  if (src) {
    return (
      <img
        src={src}
        alt={name}
        className={`${SIZES[size]} rounded-full border border-[#E8E8E2] object-cover`}
      />
    );
  }

  return (
    <span
      className={`inline-flex items-center justify-center rounded-full border border-[#E8E8E2] bg-[#F0F0EA] font-bold text-[#252824] ${SIZES[size]}`}
      title={name}
    >
      {initials || 'U'}
    </span>
  );
};
