import React from 'react';
import type { GestureType } from '../types/bread';

interface GestureIllustrationProps {
  gesture: GestureType;
  className?: string;
}

export const GestureIllustration: React.FC<GestureIllustrationProps> = ({ gesture, className = '' }) => {
  return (
    <div
      className={`relative flex items-center justify-center rounded-2xl bg-[#16151A] border border-[#FBBF24]/35 p-5 overflow-hidden ${className}`}
      aria-hidden="true"
    >
      {/* Fine inner tarot engraving frame */}
      <div className="pointer-events-none absolute inset-1.5 rounded-xl border border-[#FBBF24]/15" />
      <svg
        viewBox="0 0 240 150"
        className="w-full max-w-[260px] h-auto"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Subtle celestial star-chart grid & corner stars */}
        <path
          d="M20 130H220M120 14V136"
          stroke="#FBBF24"
          strokeOpacity="0.12"
          strokeWidth="0.75"
          strokeDasharray="2 4"
        />
        <circle cx="120" cy="76" r="56" stroke="#E0AAFF" strokeOpacity="0.1" strokeWidth="0.75" />
        <path d="M18 22l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#FBBF24" fillOpacity="0.55" />
        <path d="M222 22l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#FBBF24" fillOpacity="0.55" />

        {gesture === 'autolyse' && (
          <g>
            {/* Mixing bowl */}
            <path d="M56 70c0 34 26 56 64 56s64-22 64-56H56z" fill="#2A2735" stroke="#D8B4FE" strokeWidth="2" />
            {/* Flour mound */}
            <path d="M72 78c16-18 80-18 96 0" fill="#F8FAFC" fillOpacity="0.85" />
            {/* Animated water droplets */}
            <path d="M100 24c0 8-6 13-6 18a6 6 0 0 0 12 0c0-5-6-10-6-18z" fill="#38BDF8">
              <animateTransform attributeName="transform" type="translate" values="0 0; 0 22; 0 0" dur="2.2s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.2;1;0.2" dur="2.2s" repeatCount="indefinite" />
            </path>
            <path d="M138 30c0 7-5 11-5 15a5 5 0 0 0 10 0c0-4-5-8-5-15z" fill="#38BDF8" fillOpacity="0.75">
              <animateTransform attributeName="transform" type="translate" values="0 0; 0 20; 0 0" dur="2.6s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.3;1;0.3" dur="2.6s" repeatCount="indefinite" />
            </path>
          </g>
        )}

        {gesture === 'frasage' && (
          <g>
            <ellipse cx="120" cy="112" rx="78" ry="14" fill="#2A2735" />
            {/* Dough mass */}
            <path d="M68 106c0-26 22-42 52-42s52 16 52 42H68z" fill="#F8FAFC" fillOpacity="0.9">
              <animateTransform attributeName="transform" type="scale" additive="sum" values="1 1; 1.04 0.96; 1 1" dur="1.8s" repeatCount="indefinite" />
            </path>
            {/* Kneading hand motion arc */}
            <path d="M78 50c24-22 60-22 84 0" stroke="#9D4EDD" strokeWidth="3" strokeLinecap="round" strokeDasharray="6 6">
              <animate attributeName="stroke-dashoffset" values="24;0" dur="1.4s" repeatCount="indefinite" />
            </path>
            <circle cx="120" cy="40" r="8" fill="#9D4EDD">
              <animate attributeName="cx" values="84;156;84" dur="2.4s" repeatCount="indefinite" />
            </circle>
          </g>
        )}

        {gesture === 'rabats' && (
          <g>
            {/* Container */}
            <rect x="48" y="64" width="144" height="62" rx="12" fill="#2A2735" stroke="#FBBF24" strokeOpacity="0.45" strokeWidth="2" />
            {/* Dough sheet */}
            <path d="M66 108c18-24 90-24 108 0H66z" fill="#F8FAFC" fillOpacity="0.9" />
            {/* Stretch upward arrow */}
            <path d="M120 96V36" stroke="#FBBF24" strokeWidth="3" strokeLinecap="round" />
            <path d="M108 48l12-14 12 14" stroke="#FBBF24" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <animateTransform attributeName="transform" type="translate" values="0 8; 0 -6; 0 8" dur="1.8s" repeatCount="indefinite" />
            </path>
            {/* Fold arrows */}
            <path d="M76 58c18-16 32-10 38 6" stroke="#9D4EDD" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="4 4" />
            <path d="M164 58c-18-16-32-10-38 6" stroke="#9D4EDD" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="4 4" />
          </g>
        )}

        {gesture === 'boulage' && (
          <g>
            <ellipse cx="120" cy="116" rx="74" ry="12" fill="#2A2735" />
            <circle cx="120" cy="84" r="32" fill="#F8FAFC" fillOpacity="0.92" />
            {/* Circular tension arrows */}
            <path d="M68 84a52 34 0 0 1 104 0" stroke="#9D4EDD" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="8 6">
              <animate attributeName="stroke-dashoffset" values="28;0" dur="2s" repeatCount="indefinite" />
            </path>
            <path d="M164 80l8 8 8-8" stroke="#9D4EDD" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        )}

        {gesture === 'faconnage' && (
          <g>
            <rect x="44" y="108" width="152" height="14" rx="7" fill="#2A2735" />
            {/* Batard / Baguette shaping cylinder */}
            <rect x="64" y="68" width="112" height="36" rx="18" fill="#F8FAFC" fillOpacity="0.92" />
            {/* Rolling fold arrows */}
            <path d="M88 52c16-14 48-14 64 0" stroke="#9D4EDD" strokeWidth="2.5" strokeLinecap="round">
              <animateTransform attributeName="transform" type="translate" values="0 0; 0 8; 0 0" dur="1.8s" repeatCount="indefinite" />
            </path>
            <path d="M148 44l6 10-11 2" stroke="#9D4EDD" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            <line x1="76" y1="86" x2="164" y2="86" stroke="#211F29" strokeWidth="2" strokeDasharray="4 4" />
          </g>
        )}

        {gesture === 'grignage' && (
          <g>
            <path d="M54 108c0-32 30-54 66-54s66 22 66 54H54z" fill="#F8FAFC" fillOpacity="0.92" />
            {/* Blade slash at 45° */}
            <path d="M90 66l54 28" stroke="#16151A" strokeWidth="4" strokeLinecap="round" />
            <g>
              <animateTransform attributeName="transform" type="translate" values="-16 -8; 18 10; -16 -8" dur="2.2s" repeatCount="indefinite" />
              <line x1="104" y1="34" x2="132" y2="66" stroke="#9D4EDD" strokeWidth="4" strokeLinecap="round" />
              <rect x="122" y="54" width="18" height="10" rx="2" transform="rotate(42 122 54)" fill="#A855F7" />
            </g>
            <text x="158" y="46" fill="#9D4EDD" fontSize="12" fontFamily="monospace">45°</text>
          </g>
        )}

        {gesture === 'fermentation' && (
          <g>
            <rect x="58" y="52" width="124" height="74" rx="12" fill="#2A2735" stroke="#38BDF8" strokeOpacity="0.55" strokeWidth="2" />
            {/* Rising dough */}
            <path d="M70 116c4-34 26-44 50-44s46 10 50 44H70z" fill="#F8FAFC" fillOpacity="0.9">
              <animate attributeName="d" values="M70 116c4-20 26-28 50-28s46 8 50 28H70z;M70 116c4-42 26-54 50-54s46 12 50 54H70z;M70 116c4-20 26-28 50-28s46 8 50 28H70z" dur="3.4s" repeatCount="indefinite" />
            </path>
            {/* CO2 bubbles */}
            <circle cx="96" cy="96" r="4" fill="#38BDF8" fillOpacity="0.75">
              <animate attributeName="cy" values="108;86;108" dur="2.5s" repeatCount="indefinite" />
            </circle>
            <circle cx="136" cy="94" r="5" fill="#38BDF8" fillOpacity="0.65">
              <animate attributeName="cy" values="108;82;108" dur="3s" repeatCount="indefinite" />
            </circle>
          </g>
        )}

        {gesture === 'preferment' && (
          <g>
            <rect x="82" y="34" width="76" height="92" rx="10" fill="#2A2735" stroke="#38BDF8" strokeWidth="2" />
            <path d="M88 80h64v40H88z" fill="#F8FAFC" fillOpacity="0.88" />
            <path d="M88 80c16-14 48-14 64 0" fill="#F8FAFC" fillOpacity="0.95" />
            <line x1="74" y1="80" x2="82" y2="80" stroke="#38BDF8" strokeWidth="2" />
            <line x1="74" y1="54" x2="82" y2="54" stroke="#38BDF8" strokeWidth="2" strokeDasharray="2 2" />
            <circle cx="108" cy="95" r="3.5" fill="#211F29" fillOpacity="0.5">
              <animate attributeName="r" values="2;5;2" dur="2s" repeatCount="indefinite" />
            </circle>
            <circle cx="132" cy="104" r="4" fill="#211F29" fillOpacity="0.5">
              <animate attributeName="r" values="3;6;3" dur="2.4s" repeatCount="indefinite" />
            </circle>
          </g>
        )}

        {gesture === 'cuisson' && (
          <g>
            <rect x="44" y="34" width="152" height="92" rx="12" fill="#2A2735" stroke="#FBBF24" strokeOpacity="0.65" strokeWidth="1.5" />
            {/* Golden alchemical loaf */}
            <path d="M68 108c0-32 22-48 52-48s52 16 52 48H68z" fill="#FBBF24" fillOpacity="0.88" stroke="#F8FAFC" strokeOpacity="0.5" strokeWidth="1" />
            {/* Heat waves */}
            <path d="M82 48c4-6-4-10 0-16M120 46c4-6-4-10 0-16M158 48c4-6-4-10 0-16" stroke="#E0AAFF" strokeWidth="2" strokeLinecap="round">
              <animate attributeName="opacity" values="0.3;1;0.3" dur="1.8s" repeatCount="indefinite" />
            </path>
          </g>
        )}

        {gesture === 'ressuyage' && (
          <g>
            {/* Cooling rack */}
            <line x1="44" y1="112" x2="196" y2="112" stroke="#9D4EDD" strokeWidth="3" strokeLinecap="round" />
            <path d="M64 112v10M100 112v10M140 112v10M176 112v10" stroke="#9D4EDD" strokeWidth="2.5" strokeLinecap="round" />
            {/* Baked loaf */}
            <path d="M64 108c0-30 24-48 56-48s56 18 56 48H64z" fill="#F8FAFC" fillOpacity="0.92" />
            {/* Steam dissipating */}
            <path d="M96 48c-4-8 4-14 0-22M124 44c-4-8 4-14 0-22M148 48c-4-8 4-14 0-22" stroke="#38BDF8" strokeWidth="2" strokeLinecap="round" strokeOpacity="0.7">
              <animateTransform attributeName="transform" type="translate" values="0 4; 0 -8; 0 4" dur="2.6s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.7;0.1;0.7" dur="2.6s" repeatCount="indefinite" />
            </path>
          </g>
        )}
      </svg>
    </div>
  );
};
