import React from 'react';
import { getPaperTheme } from '../utils';

interface PaperSwatchProps {
  colour: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
  showLabel?: boolean;
}

export const PaperSwatch: React.FC<PaperSwatchProps> = ({
  colour,
  size = 'md',
  className = '',
  showLabel = false
}) => {
  const theme = getPaperTheme(colour);

  const sizeClasses = {
    xs: 'w-4 h-5 rounded-[2px]',
    sm: 'w-6 h-8 rounded-[3px]',
    md: 'w-10 h-12 rounded-[4px]',
    lg: 'w-14 h-18 rounded-md'
  }[size];

  const cornerFoldSize = {
    xs: 'border-t-[4px] border-r-[4px]',
    sm: 'border-t-[6px] border-r-[6px]',
    md: 'border-t-[10px] border-r-[10px]',
    lg: 'border-t-[14px] border-r-[14px]'
  }[size];

  return (
    <div className={`inline-flex items-center gap-2 ${className}`}>
      <div
        className={`relative shadow-sm border transition-transform ${sizeClasses}`}
        style={{
          backgroundColor: theme.swatchHex,
          borderColor: theme.swatchHex === '#FFFFFF' ? '#CBD5E1' : 'rgba(0,0,0,0.15)'
        }}
        title={`Paper Colour: ${colour}`}
      >
        {/* Realistic Folded Corner in top-right */}
        <div
          className={`absolute top-0 right-0 w-0 h-0 border-solid border-l-transparent border-b-transparent ${cornerFoldSize}`}
          style={{
            borderTopColor: 'rgba(255,255,255,0.75)',
            borderRightColor: 'rgba(0,0,0,0.18)'
          }}
        />
        {/* Paper texture line details for realism */}
        <div className="absolute inset-x-1 bottom-1.5 flex flex-col gap-0.5 opacity-25">
          <div className="h-[1px] bg-black/40 w-full" />
          <div className="h-[1px] bg-black/40 w-3/4" />
        </div>
      </div>
      {showLabel && (
        <span
          className="px-2 py-0.5 rounded text-xs font-black uppercase tracking-wider"
          style={{
            backgroundColor: theme.badgeBg.replace('bg-', ''),
            color: theme.badgeText.includes('white') ? '#FFFFFF' : '#000000'
          }}
        >
          {colour}
        </span>
      )}
    </div>
  );
};

export default PaperSwatch;
