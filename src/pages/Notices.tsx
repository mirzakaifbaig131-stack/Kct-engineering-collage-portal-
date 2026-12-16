import React, { useState } from 'react';
import { useCollegeData } from '../context/CollegeDataContext.tsx';
import { NoticeCard } from '../components/common/NoticeCard.tsx';
import { filterNotices } from '../utils/formatters.ts';
import { 
  FileText, 
  Search, 
  X, 
  Filter, 
  Download, 
  ExternalLink,
  Layers 
} from 'lucide-react';

export const Notices: React.FC = () => {
  const { notices } = useCollegeData();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');

  const categories = [
    'All',
    'Examination',
    'Academic',
    'Administrative',
    'Tender',
    'Student Welfare',
    'General'
  ];

  // For public notices page, only show published notices
  const publishedNotices = notices.filter((n) => n.status === 'published');
  const filteredNotices = filterNotices(publishedNotices, searchQuery, selectedCategory);

  const clearFilters = () => {
    setSearchQuery('');
    setSelectedCategory('All');
  };

  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4 sm:px-8">
      <div className="max-w-6xl mx-auto space-y-8">
        
        {/* Header */}
        <div className="border-b border-slate-200 pb-8">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-blue-900 mb-1">
            <FileText className="w-4 h-4" />
            <span>Official Communications</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-5xl font-bold text-slate-900 mt-1">
            Notices & Circulars
          </h1>
          <p className="text-sm sm:text-base text-slate-600 mt-2 max-w-3xl leading-relaxed">
            Searchable repository of official circulars, examination timetables, tender notifications, academic orders, and university directives for K.C.T. Engineering College.
          </p>
        </div>

        {/* Filter & Search Bar */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex flex-col md:flex-row items-center gap-4 justify-between">
            
            {/* Search Input */}
            <div className="relative w-full md:w-96">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search circulars by title, description or keyword..."
                className="w-full pl-10 pr-9 py-2.5 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Quick status counter */}
            <div className="text-xs text-slate-500 flex items-center gap-2">
              <span>Showing <strong>{filteredNotices.length}</strong> of <strong>{publishedNotices.length}</strong> published notices</span>
              {(searchQuery || selectedCategory !== 'All') && (
                <button
                  onClick={clearFilters}
                  className="text-blue-900 hover:underline font-semibold ml-2"
                >
                  Reset filters
                </button>
              )}
            </div>
          </div>

          {/* Category Tabs */}
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
            <span className="text-xs font-semibold text-slate-500 mr-2 flex items-center gap-1">
              <Filter className="w-3.5 h-3.5" />
              <span>Category:</span>
            </span>
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                  selectedCategory === cat
                    ? 'bg-blue-900 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Notices Archive Grid */}
        {filteredNotices.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {filteredNotices.map((notice) => (
              <NoticeCard key={notice.id} notice={notice} />
            ))}
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
            <FileText className="w-10 h-10 text-slate-300 mx-auto" />
            <h3 className="text-base font-bold text-slate-800">
              No circulars match your search criteria
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
              We couldn't find any notices matching "{searchQuery}" under the category "{selectedCategory}". Please check your spelling or clear your filters.
            </p>
            <button
              onClick={clearFilters}
              className="px-4 py-2 text-xs font-semibold text-blue-900 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors mt-2"
            >
              Clear All Search Filters
            </button>
          </div>
        )}

      </div>
    </div>
  );
};
