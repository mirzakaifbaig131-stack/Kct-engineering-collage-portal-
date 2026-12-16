import React from 'react';

interface EmblemProps {
  className?: string;
  size?: number;
}

export const Emblem: React.FC<EmblemProps> = ({ className = 'w-10 h-10', size = 40 }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="K.C.T. Engineering College Emblem"
      role="img"
    >
      {/* Outer rim */}
      <circle cx="50" cy="50" r="46" fill="#0B192C" stroke="#C5A059" strokeWidth="2.5" />
      <circle cx="50" cy="50" r="41" fill="#0F2440" stroke="#C5A059" strokeWidth="1" strokeDasharray="3 2" />

      {/* Engineering Gear motif */}
      <path
        d="M50 20 L53 25 L58 24 L59 30 L65 31 L64 36 L69 39 L66 44 L70 48 L66 52 L69 57 L64 60 L65 65 L59 66 L58 72 L53 71 L50 76 L47 71 L42 72 L41 66 L35 65 L36 60 L31 57 L34 52 L30 48 L34 44 L31 39 L36 36 L35 31 L41 30 L42 24 L47 25 Z"
        fill="#1E3E62"
        stroke="#D4AF37"
        strokeWidth="1.2"
      />

      {/* Inner Shield */}
      <path
        d="M50 28 C60 28 66 33 66 47 C66 61 50 70 50 70 C50 70 34 61 34 47 C34 33 40 28 50 28 Z"
        fill="#0B192C"
        stroke="#C5A059"
        strokeWidth="1.5"
      />

      {/* Book / Knowledge Icon */}
      <path
        d="M40 46 C45 44 49 45 50 48 C51 45 55 44 60 46 V57 C55 55 51 56 50 58 C49 56 45 55 40 57 Z"
        fill="#F8FAFC"
        stroke="#D4AF37"
        strokeWidth="1"
      />

      {/* Lamp / Flame of wisdom */}
      <path
        d="M50 35 C52 38 53 41 50 44 C47 41 48 38 50 35 Z"
        fill="#EAB308"
      />

      {/* Monogram KCT */}
      <text
        x="50"
        y="86"
        textAnchor="middle"
        fill="#E2E8F0"
        fontSize="8"
        fontWeight="700"
        fontFamily="sans-serif"
        letterSpacing="2"
      >
        K.C.T.
      </text>
    </svg>
  );
};
