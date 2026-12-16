import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useCollegeData } from '../context/CollegeDataContext.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { CampusIllustration } from '../components/common/CampusIllustrations.tsx';
import { Image as ImageIcon, Camera, X, Maximize2, Edit3, ArrowRight } from 'lucide-react';
import type { GalleryItem } from '../types/index.ts';

export const Gallery: React.FC = () => {
  const { gallery } = useCollegeData();
  const { isAdmin } = useAuth();
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [activePhoto, setActivePhoto] = useState<GalleryItem | null>(null);

  const categories = ['All', 'Campus', 'Laboratories', 'Library', 'Events', 'Sports'];

  // Published gallery items
  const publishedGallery = gallery.filter((g) => g.status === 'published');
  const filteredGallery =
    selectedCategory === 'All'
      ? publishedGallery
      : publishedGallery.filter(
          (g) => g.category.toLowerCase() === selectedCategory.toLowerCase()
        );

  useEffect(() => {
    if (activePhoto && !publishedGallery.some((g) => g.id === activePhoto.id)) {
      setActivePhoto(null);
    }
  }, [activePhoto, publishedGallery]);

  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4 sm:px-8">
      <div className="max-w-6xl mx-auto space-y-10">
        
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-6 border-b border-slate-200 pb-8">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-blue-900 mb-1">
              <Camera className="w-4 h-4 text-amber-500" />
              <span>Campus Visual Media</span>
            </div>
            <h1 className="font-serif text-3xl sm:text-5xl font-bold text-slate-900 mt-1">
              Campus Photo Gallery
            </h1>
            <p className="text-sm sm:text-base text-slate-600 mt-2 max-w-3xl leading-relaxed">
              Visual glimpses of K.C.T. Engineering College campus, specialized academic laboratories, central library, and student activities in Kalaburagi.
            </p>
          </div>

          {isAdmin && (
            <Link
              to="/admin?tab=gallery"
              className="px-4 py-2.5 bg-[#0B192C] text-white hover:bg-slate-800 rounded-xl text-xs font-semibold flex items-center gap-2 shrink-0 shadow-xs transition-colors"
            >
              <Camera className="w-3.5 h-3.5 text-amber-400" />
              <span>Admin: Manage & Upload Photos</span>
            </Link>
          )}
        </div>

        {/* Category Filter */}
        <div className="flex flex-wrap items-center gap-2">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors ${
                selectedCategory === cat
                  ? 'bg-blue-900 text-white shadow-xs'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Gallery Grid */}
        {filteredGallery.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
              <ImageIcon className="w-6 h-6" />
            </div>
            <h3 className="font-serif text-lg font-bold text-slate-900">
              No Photos Available
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              {selectedCategory === 'All'
                ? 'There are currently no published campus photographs in the gallery.'
                : `No published photographs found in the ${selectedCategory} category.`}
            </p>
          </div>
        ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredGallery.map((item) => {
            const hasRealImage = Boolean(item.imageUrl && item.imageUrl.trim() !== '');

            return (
              <div
                key={item.id}
                className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-md transition-shadow group flex flex-col justify-between"
              >
                <div
                  className="h-56 w-full relative overflow-hidden bg-slate-900 cursor-pointer"
                  onClick={() => setActivePhoto(item)}
                >
                  {hasRealImage ? (
                    <img
                      src={item.imageUrl}
                      alt={item.altText || item.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      onError={(e) => {
                        (e.target as HTMLElement).style.display = 'none';
                      }}
                    />
                  ) : (
                    <CampusIllustration
                      variant={
                        item.category.toLowerCase().includes('lab')
                          ? 'lab'
                          : item.category.toLowerCase().includes('lib')
                          ? 'library'
                          : item.category.toLowerCase().includes('event')
                          ? 'auditorium'
                          : 'campus'
                      }
                      className="w-full h-full"
                    />
                  )}

                  {/* Category Pill Tag */}
                  <span className="absolute top-3 left-3 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-black/70 text-white backdrop-blur-xs rounded font-mono">
                    {item.category}
                  </span>

                  {/* Real Photo indicator */}
                  {hasRealImage && (
                    <span className="absolute top-3 right-3 px-2 py-0.5 text-[10px] font-semibold bg-emerald-950/80 text-emerald-300 border border-emerald-400/30 backdrop-blur-xs rounded flex items-center gap-1">
                      <Camera className="w-3 h-3 text-emerald-400" />
                      <span>Real Photo</span>
                    </span>
                  )}

                  {/* Hover expand hint */}
                  <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
                    <span className="px-3 py-1.5 rounded-full bg-white/90 text-slate-900 text-xs font-semibold flex items-center gap-1.5 shadow-md">
                      <Maximize2 className="w-3.5 h-3.5" />
                      <span>View Full Photo</span>
                    </span>
                  </div>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="font-serif text-base font-bold text-slate-900 mb-1 leading-snug">
                      {item.title}
                    </h3>
                    <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                      {item.altText}
                    </p>
                  </div>

                  {isAdmin && (
                    <div className="pt-3 mt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                      <span className="text-[10px] text-slate-400 font-mono">ID: {item.id}</span>
                      <Link
                        to="/admin?tab=gallery"
                        className="text-blue-900 hover:text-blue-700 font-semibold text-xs flex items-center gap-1"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit in Admin</span>
                      </Link>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        )}

        {/* Lightbox Modal */}
        {activePhoto && (
          <div
            className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setActivePhoto(null)}
          >
            <div
              className="bg-slate-900 text-white rounded-2xl max-w-4xl w-full overflow-hidden shadow-2xl border border-slate-800"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-4 bg-slate-950 flex items-center justify-between border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-amber-400 text-slate-950 font-bold text-xs uppercase font-mono">
                    {activePhoto.category}
                  </span>
                  <h3 className="font-serif text-sm sm:text-base font-bold text-white line-clamp-1">
                    {activePhoto.title}
                  </h3>
                </div>

                <button
                  type="button"
                  onClick={() => setActivePhoto(null)}
                  className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="relative max-h-[70vh] bg-black flex items-center justify-center overflow-hidden">
                {activePhoto.imageUrl ? (
                  <img
                    src={activePhoto.imageUrl}
                    alt={activePhoto.altText || activePhoto.title}
                    referrerPolicy="no-referrer"
                    className="max-h-[70vh] w-auto max-w-full object-contain mx-auto"
                  />
                ) : (
                  <div className="h-80 w-full">
                    <CampusIllustration
                      variant={
                        activePhoto.category.toLowerCase().includes('lab')
                          ? 'lab'
                          : activePhoto.category.toLowerCase().includes('lib')
                          ? 'library'
                          : activePhoto.category.toLowerCase().includes('event')
                          ? 'auditorium'
                          : 'campus'
                      }
                      className="w-full h-full"
                    />
                  </div>
                )}
              </div>

              <div className="p-4 bg-slate-950/95 border-t border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
                <p className="text-slate-300 leading-relaxed max-w-2xl">
                  {activePhoto.altText}
                </p>
                {isAdmin && (
                  <Link
                    to="/admin?tab=gallery"
                    className="px-3 py-1.5 bg-amber-400 text-slate-950 font-bold rounded-lg hover:bg-amber-300 shrink-0 flex items-center gap-1"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit Photo in Admin</span>
                  </Link>
                )}
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
