import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface SessionQrCodeProps {
  value: string;
  size?: number;
  label?: string;
  className?: string;
}

export const SessionQrCode: React.FC<SessionQrCodeProps> = ({
  value,
  size = 164,
  label = 'Scan to join live GPS attendance',
  className = ''
}) => {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, {
      width: size * 2,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0B192C',
        light: '#FFFFFF'
      }
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl('');
      });

    return () => {
      active = false;
    };
  }, [value, size]);

  if (!dataUrl) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`rounded-xl bg-white/95 border border-slate-200 flex items-center justify-center text-[10px] text-slate-500 font-mono ${className}`}
      >
        Generating QR...
      </div>
    );
  }

  return (
    <img
      src={dataUrl}
      width={size}
      height={size}
      alt={label}
      className={`rounded-xl bg-white p-1.5 border border-slate-200 shadow-sm ${className}`}
    />
  );
};
