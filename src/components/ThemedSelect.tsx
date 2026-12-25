import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export interface ThemedSelectOption {
  value: string;
  label: string;
  checked?: boolean;
  dotColor?: string;
}

interface ThemedSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: ThemedSelectOption[];
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
  triggerClassName?: string;
  labelClassName?: string;
  chevronClassName?: string;
  menuAlign?: 'left' | 'right';
}

export const ThemedSelect: React.FC<ThemedSelectProps> = ({
  value,
  onChange,
  options,
  placeholder = 'Sélectionner…',
  ariaLabel,
  className = '',
  triggerClassName = 'bg-[#211F29] rounded-xl px-3 py-2 text-[13px] leading-[18px] min-h-[40px]',
  labelClassName = '',
  chevronClassName = 'text-[#a39bb5]',
  menuAlign = 'left',
}) => {
  const [open, setOpen] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value),
    [options, value]
  );

  useEffect(() => {
    if (!open) return;
    const selectedIdx = options.findIndex((opt) => opt.value === value);
    setActiveIndex(selectedIdx >= 0 ? selectedIdx : 0);

    const handleOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open, options, value]);

  const toggleOpen = () => {
    if (!open && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      setOpenUpward(spaceBelow < 280 && rect.top > 240);
    }
    setOpen((prev) => !prev);
  };

  const handleSelect = (optValue: string) => {
    onChange(optValue);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleTriggerKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) {
        toggleOpen();
        return;
      }
      setActiveIndex((prev) => {
        if (options.length === 0) return -1;
        if (e.key === 'ArrowDown') return (prev + 1) % options.length;
        return (prev - 1 + options.length) % options.length;
      });
    } else if (e.key === 'Enter' || e.key === ' ') {
      if (open && activeIndex >= 0 && options[activeIndex]) {
        e.preventDefault();
        handleSelect(options[activeIndex].value);
      }
    }
  };

  return (
    <div ref={rootRef} className={`relative ${className || 'w-full'}`}>
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={ariaLabel}
        onClick={toggleOpen}
        onKeyDown={handleTriggerKeyDown}
        className={`w-full border flex items-center justify-between gap-2 text-left transition-colors focus:outline-none ${triggerClassName} ${
          open
            ? 'border-[#FBBF24]/75 shadow-[0_0_16px_rgba(157,78,221,0.22)] text-[#fbbf23] font-bold'
            : 'border-[#343041] hover:border-[#FBBF24]/55 text-[#a39bb5]'
        }`}
      >
        <span className="inline-flex items-center gap-2 min-w-0 truncate">
          {selectedOption?.dotColor && (
            <span
              className="h-2.5 w-2.5 rounded-full shrink-0 border border-[#FBBF24]/35 ml-0"
              style={{ backgroundColor: selectedOption.dotColor }}
              aria-hidden="true"
            />
          )}
          <span className={`truncate ${labelClassName}`}>
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </span>
        <ChevronDown
          className={`w-4 h-4 ${chevronClassName} shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label={ariaLabel}
          className={`absolute ${
            menuAlign === 'right' ? 'right-0' : 'left-0'
          } z-50 min-w-full w-max max-w-[min(360px,calc(100vw-2rem))] rounded-2xl bg-[#211F29] border border-[#FBBF24]/35 p-1.5 shadow-[0_18px_48px_rgba(0,0,0,0.65)] max-h-64 overflow-y-auto space-y-0.5 ${
            openUpward ? 'bottom-full mb-2' : 'top-full mt-2'
          }`}
        >
          {options.map((opt, idx) => {
            const isSelected = opt.value === value;
            const isHighlighted = idx === activeIndex;
            const showCheck = isSelected || Boolean(opt.checked);

            return (
              <li key={opt.value} role="option" aria-selected={isSelected}>
                <button
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => handleSelect(opt.value)}
                  className={`w-full rounded-xl px-3 py-2 text-left text-[13px] leading-[18px] border flex items-center justify-between gap-2.5 transition-colors ${
                    isSelected
                      ? 'bg-[#9D4EDD] border-[#FBBF24]/75 text-[#fbbf23] font-bold shadow-[0_0_12px_rgba(157,78,221,0.35)]'
                      : isHighlighted
                      ? 'bg-[#9D4EDD]/25 border-[#FBBF24]/45 text-[#fbbf23] font-bold'
                      : 'bg-transparent border-transparent text-[#a39bb5] hover:bg-[#9D4EDD]/25 hover:border-[#FBBF24]/45 hover:text-[#fbbf23] hover:font-bold'
                  }`}
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    {opt.dotColor && (
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0 border border-[#FBBF24]/35"
                        style={{ backgroundColor: opt.dotColor }}
                        aria-hidden="true"
                      />
                    )}
                    <span className="truncate">{opt.label}</span>
                  </span>
                  {showCheck && (
                    <Check
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isSelected ? 'text-[#fbbf23]' : 'text-[#FBBF24]'
                      }`}
                    />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
