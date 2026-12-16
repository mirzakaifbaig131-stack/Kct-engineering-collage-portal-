import React, { useState, useEffect, useCallback } from 'react';
import { CampusIllustration } from './CampusIllustrations.tsx';
import { ChevronLeft, ChevronRight, Pause, Play, Camera, Image as ImageIcon } from 'lucide-react';

export interface CampusSlide {
  id: string;
  title: string;
  location: string;
  imageUrl: string;
  illustrationVariant: 'campus' | 'library' | 'lab' | 'auditorium' | 'banner';
}

const DEFAULT_SLIDES: CampusSlide[] = [
  {
    id: 'kct-main-campus',
    title: 'Main Academic Building & Administrative Wing',
    location: 'K.C.T. Campus, Roza B, Kalaburagi',
    imageUrl: 'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=1920&q=80',
    illustrationVariant: 'campus'
  },
  {
    id: 'kct-library',
    title: 'Central Reference Library & Digital Study Center',
    location: 'Central Academic Block, Level 2',
    imageUrl: 'https://images.unsplash.com/photo-1521587760476-6c12a4b040da?auto=format&fit=crop&w=1920&q=80',
    illustrationVariant: 'library'
  },
  {
    id: 'kct-computing-lab',
    title: 'Computer Science & Software Development Laboratory',
    location: 'Department of Computer Science & Engineering',
    imageUrl: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=1920&q=80',
    illustrationVariant: 'lab'
  },
  {
    id: 'kct-electronics-lab',
    title: 'Precision Electronics & VLSI Systems Testbench',
    location: 'Electronics & Communication Engineering Wing',
    imageUrl: 'https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?auto=format&fit=crop&w=1920&q=80',
    illustrationVariant: 'lab'
  },
  {
    id: 'kct-seminar-hall',
    title: 'Institutional Seminar Hall & Conference Auditorium',
    location: 'K.C.T. Main Campus Auditorium',
    imageUrl: 'https://images.unsplash.com/photo-1544531585-9847b68c8c86?auto=format&fit=crop&w=1920&q=80',
    illustrationVariant: 'auditorium'
  }
];

interface HeroBackgroundSliderProps {
  customSlides?: Array<{ id: string; title: string; imageUrl?: string; category?: string }>;
  intervalMs?: number;
}

export const HeroBackgroundSlider: React.FC<HeroBackgroundSliderProps> = ({
  customSlides = [],
  intervalMs = 5500
}) => {
  // Merge any admin-uploaded gallery images if available
  const slides: CampusSlide[] = React.useMemo(() => {
    const validCustom = customSlides
      .filter((s) => s.imageUrl && s.imageUrl.trim().length > 0)
      .map((s, idx) => ({
        id: s.id || `custom-${idx}`,
        title: s.title || 'Campus Facility',
        location: s.category ? `K.C.T. ${s.category} Section` : 'K.C.T. Engineering College',
        imageUrl: s.imageUrl!,
        illustrationVariant: 'campus' as const
      }));

    return validCustom.length > 0 ? [...validCustom, ...DEFAULT_SLIDES] : DEFAULT_SLIDES;
  }, [customSlides]);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const nextSlide = useCallback(() => {
    setCurrentIndex((prev) => (prev + 1) % slides.length);
  }, [slides.length]);

  const prevSlide = useCallback(() => {
    setCurrentIndex((prev) => (prev - 1 + slides.length) % slides.length);
  }, [slides.length]);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = setInterval(() => {
      nextSlide();
    }, intervalMs);
    return () => clearInterval(timer);
  }, [isPlaying, intervalMs, nextSlide]);

  const handleImageError = (id: string) => {
    setFailedImages((prev) => ({ ...prev, [id]: true }));
  };

  const currentSlide = slides[currentIndex] || slides[0];

  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden select-none">
      {/* Background Images with smooth crossfade */}
      {slides.map((slide, index) => {
        const isActive = index === currentIndex;
        const isFailed = failedImages[slide.id];

        return (
          <div
            key={slide.id}
            aria-hidden={!isActive}
            className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${
              isActive ? 'opacity-100 z-1' : 'opacity-0 z-0 pointer-events-none'
            }`}
          >
            {!isFailed ? (
              <img
                src={slide.imageUrl}
                alt={slide.title}
                referrerPolicy="no-referrer"
                onError={() => handleImageError(slide.id)}
                className={`w-full h-full object-cover object-center transform transition-transform duration-7000 ease-out ${
                  isActive ? 'scale-105' : 'scale-100'
                }`}
              />
            ) : (
              <CampusIllustration
                variant={slide.illustrationVariant}
                className="w-full h-full opacity-70"
              />
            )}
          </div>
        );
      })}

      {/* Layered Gradient Overlays for High-Contrast Text Legibility */}
      <div className="absolute inset-0 z-2 bg-gradient-to-r from-[#0B192C] via-[#0B192C]/92 sm:via-[#0B192C]/85 to-[#0B192C]/50 pointer-events-none" />
      <div className="absolute inset-0 z-2 bg-gradient-to-t from-[#0B192C] via-transparent to-[#0B192C]/70 pointer-events-none" />

      {/* Subtle Grid Pattern Overlay */}
      <div 
        className="absolute inset-0 z-2 opacity-15 pointer-events-none"
        style={{
          backgroundImage: 'radial-gradient(rgba(212, 175, 55, 0.4) 1px, transparent 1px)',
          backgroundSize: '28px 28px'
        }}
      />

      {/* Interactive Controls & Current Campus Location Badge (Pointer Events Allowed) */}
      <div className="pointer-events-auto absolute bottom-6 right-4 sm:right-8 z-20 flex flex-col items-end gap-2.5">
        
        {/* Active Campus Scene Pill */}
        <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#0B192C]/85 border border-white/15 backdrop-blur-md shadow-lg text-[11px] text-slate-200">
          <Camera className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span className="font-semibold text-white truncate max-w-xs">{currentSlide.title}</span>
          <span className="text-slate-400">·</span>
          <span className="font-mono text-[10px] text-amber-300">
            {currentIndex + 1}/{slides.length}
          </span>
        </div>

        {/* Carousel Navigation Toolbar */}
        <div className="flex items-center gap-2 bg-[#0B192C]/80 border border-white/15 backdrop-blur-md p-1.5 rounded-full shadow-lg">
          <button
            type="button"
            onClick={prevSlide}
            aria-label="Previous campus photo"
            className="p-1.5 rounded-full text-slate-300 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          {/* Slide Dots Indicator */}
          <div className="flex items-center gap-1.5 px-1">
            {slides.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setCurrentIndex(idx)}
                aria-label={`Go to slide ${idx + 1}: ${s.title}`}
                className={`transition-all duration-300 rounded-full cursor-pointer ${
                  idx === currentIndex
                    ? 'w-6 h-2 bg-amber-400'
                    : 'w-2 h-2 bg-white/40 hover:bg-white/70'
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={nextSlide}
            aria-label="Next campus photo"
            className="p-1.5 rounded-full text-slate-300 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          {/* Pause / Play Toggle */}
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            aria-label={isPlaying ? 'Pause background image swapping' : 'Play background image swapping'}
            className="p-1.5 rounded-full text-amber-400 hover:text-amber-300 hover:bg-white/15 transition-colors ml-0.5 cursor-pointer"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          </button>
        </div>

      </div>
    </div>
  );
};
