import React, { useState } from 'react';
import { useCollegeData } from '../context/CollegeDataContext.tsx';
import { formatIndianDate } from '../utils/formatters.ts';
import { 
  Newspaper, 
  Calendar, 
  MapPin, 
  Clock, 
  Tag, 
  ArrowRight 
} from 'lucide-react';

export const News: React.FC = () => {
  const { news, events } = useCollegeData();
  const [activeTab, setActiveTab] = useState<'news' | 'events'>('news');

  const publishedNews = news.filter((n) => n.status === 'published');
  const publishedEvents = events.filter((e) => e.status === 'published');

  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4 sm:px-8">
      <div className="max-w-5xl mx-auto space-y-10">
        
        {/* Header */}
        <div className="border-b border-slate-200 pb-8">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-blue-900 mb-1">
            <Newspaper className="w-4 h-4" />
            <span>Campus Happenings</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-5xl font-bold text-slate-900 mt-1">
            News and Events
          </h1>
          <p className="text-sm sm:text-base text-slate-600 mt-2 max-w-3xl leading-relaxed">
            Announcements, institutional achievements, departmental technical workshops, and scheduled collegiate events at K.C.T. Engineering College.
          </p>
        </div>

        {/* Tab Selector */}
        <div className="flex items-center gap-2 border-b border-slate-200">
          <button
            onClick={() => setActiveTab('news')}
            className={`pb-3 px-4 text-sm font-semibold transition-colors border-b-2 ${
              activeTab === 'news'
                ? 'border-blue-900 text-blue-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Campus News ({publishedNews.length})
          </button>
          <button
            onClick={() => setActiveTab('events')}
            className={`pb-3 px-4 text-sm font-semibold transition-colors border-b-2 ${
              activeTab === 'events'
                ? 'border-blue-900 text-blue-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Upcoming Events ({publishedEvents.length})
          </button>
        </div>

        {/* Tab 1: Campus News */}
        {activeTab === 'news' && (
          <div className="space-y-6">
            {publishedNews.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {publishedNews.map((item) => (
                  <article key={item.id} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between text-xs text-slate-500 mb-3">
                        <span className="font-semibold text-blue-900 bg-blue-50 px-2 py-0.5 rounded border border-blue-200 uppercase tracking-wider text-[10px]">
                          {item.category || 'General'}
                        </span>
                        <span>{formatIndianDate(item.publishDate)}</span>
                      </div>

                      <h3 className="font-serif text-lg font-bold text-slate-900 mb-2 leading-snug">
                        {item.title}
                      </h3>

                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                        {item.description}
                      </p>
                    </div>

                    <div className="pt-4 border-t border-slate-100 mt-4 text-[11px] text-slate-400">
                      Reported by: {item.createdBy || 'College News Desk'}
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500 py-8 text-center bg-white rounded-xl border border-slate-200">
                No published news articles available currently.
              </p>
            )}
          </div>
        )}

        {/* Tab 2: Upcoming Events */}
        {activeTab === 'events' && (
          <div className="space-y-4">
            {publishedEvents.length > 0 ? (
              publishedEvents.map((ev) => (
                <div key={ev.id} className="p-6 bg-white rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row gap-6 items-start">
                  <div className="shrink-0 text-center bg-blue-50 border border-blue-200 rounded-xl p-4 w-28">
                    <span className="block text-xs font-bold text-blue-900 uppercase">
                      {new Date(ev.eventDate).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}
                    </span>
                    <span className="block text-3xl font-bold font-mono text-[#0B192C] my-1">
                      {new Date(ev.eventDate).getDate() || '15'}
                    </span>
                    <span className="block text-[10px] text-slate-500 uppercase">
                      Scheduled
                    </span>
                  </div>

                  <div className="space-y-2 flex-1">
                    <h3 className="font-serif text-xl font-bold text-slate-900">
                      {ev.title}
                    </h3>

                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                      {ev.description}
                    </p>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 pt-2 border-t border-slate-100">
                      <span className="flex items-center gap-1.5 font-medium text-slate-700">
                        <MapPin className="w-3.5 h-3.5 text-amber-600" />
                        <span>Venue: {ev.venue}</span>
                      </span>
                      <span>·</span>
                      <span className="text-slate-400">
                        Organized by: {ev.createdBy || 'Campus Committee'}
                      </span>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-xs text-slate-500 py-8 text-center bg-white rounded-xl border border-slate-200">
                No upcoming campus events listed currently.
              </p>
            )}
          </div>
        )}

      </div>
    </div>
  );
};
