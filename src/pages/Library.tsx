import React, { useState, useMemo } from 'react';
import { useCollegeData } from '../context/CollegeDataContext.tsx';
import type { LibraryBook, LibraryBookCategory } from '../types/index.ts';
import { 
  BookOpen, 
  Search, 
  Download, 
  Eye, 
  Filter, 
  FileText, 
  BookMarked, 
  Sparkles, 
  ExternalLink, 
  CheckCircle2, 
  X, 
  Maximize2, 
  Minimize2, 
  Share2, 
  Copy,
  Layers,
  GraduationCap,
  Calendar,
  Building2,
  FolderOpen
} from 'lucide-react';

const CATEGORIES: { label: string; value: LibraryBookCategory | 'ALL' }[] = [
  { label: 'All Resources', value: 'ALL' },
  { label: 'Textbooks', value: 'Textbook' },
  { label: 'Reference Books', value: 'Reference Book' },
  { label: 'Lecture Notes', value: 'Lecture Notes' },
  { label: 'Lab Manuals', value: 'Lab Manual' },
  { label: 'Question Banks', value: 'Question Bank' },
  { label: 'Syllabus Copies', value: 'Syllabus Copy' }
];

const DEPARTMENTS = [
  { code: 'ALL', name: 'All Branches' },
  { code: 'CSE', name: 'Computer Science' },
  { code: 'ECE', name: 'Electronics & Comm.' },
  { code: 'ME', name: 'Mechanical Engg.' },
  { code: 'CE', name: 'Civil Engg.' },
  { code: 'ASH', name: 'Applied Sciences (Sem 1-2)' },
  { code: 'GEN', name: 'General Engineering' }
];

const SEMESTERS = [
  { val: 0, label: 'All Semesters' },
  { val: 1, label: 'Semester 1' },
  { val: 2, label: 'Semester 2' },
  { val: 3, label: 'Semester 3' },
  { val: 4, label: 'Semester 4' },
  { val: 5, label: 'Semester 5' },
  { val: 6, label: 'Semester 6' },
  { val: 7, label: 'Semester 7' },
  { val: 8, label: 'Semester 8' }
];

function formatBytes(bytes?: number): string {
  if (!bytes || bytes === 0) return 'PDF Document';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

export const Library: React.FC = () => {
  const { libraryBooks, incrementBookDownloadCount } = useCollegeData();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDept, setSelectedDept] = useState('ALL');
  const [selectedCategory, setSelectedCategory] = useState<LibraryBookCategory | 'ALL'>('ALL');
  const [selectedSemester, setSelectedSemester] = useState<number>(0);
  const [activeViewerBook, setActiveViewerBook] = useState<LibraryBook | null>(null);
  const [copiedBookId, setCopiedBookId] = useState<string | null>(null);
  const [isViewerFullscreen, setIsViewerFullscreen] = useState(false);

  // Filtered books
  const filteredBooks = useMemo(() => {
    return libraryBooks.filter((book) => {
      // Search query filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesTitle = book.title.toLowerCase().includes(q);
        const matchesAuthor = book.author.toLowerCase().includes(q);
        const matchesCode = book.subjectCode?.toLowerCase().includes(q) || false;
        const matchesSubject = book.subjectName?.toLowerCase().includes(q) || false;
        const matchesDesc = book.description?.toLowerCase().includes(q) || false;
        if (!matchesTitle && !matchesAuthor && !matchesCode && !matchesSubject && !matchesDesc) {
          return false;
        }
      }

      // Department filter
      if (selectedDept !== 'ALL' && book.departmentCode !== selectedDept) {
        return false;
      }

      // Category filter
      if (selectedCategory !== 'ALL' && book.category !== selectedCategory) {
        return false;
      }

      // Semester filter (0 = all)
      if (selectedSemester !== 0 && book.semester !== selectedSemester && book.semester !== 0) {
        return false;
      }

      return true;
    });
  }, [libraryBooks, searchQuery, selectedDept, selectedCategory, selectedSemester]);

  // Handle direct download
  const handleDownload = (book: LibraryBook) => {
    incrementBookDownloadCount(book.id);

    // If data URL or external URL, trigger native download
    const link = document.createElement('a');
    link.href = book.pdfUrl;
    link.download = book.pdfFileName || `${book.title.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Copy citation details
  const handleCopyCitation = (book: LibraryBook) => {
    const citation = `${book.author}. "${book.title}". ${book.edition ? book.edition + ', ' : ''}${book.publisher ? book.publisher + ', ' : ''}${book.publicationYear || ''}. [K.C.T. Engineering College Digital Repository, Subject Code: ${book.subjectCode || 'N/A'}]`;
    navigator.clipboard.writeText(citation).then(() => {
      setCopiedBookId(book.id);
      setTimeout(() => setCopiedBookId(null), 2500);
    });
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 pb-16">
      
      {/* Hero Header */}
      <section className="bg-gradient-to-b from-[#0B192C] via-[#0E223D] to-[#122A4A] text-white pt-12 pb-14 px-4 sm:px-6 lg:px-8 border-b border-slate-800">
        <div className="max-w-7xl mx-auto space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="space-y-3 max-w-3xl">
              <div className="flex items-center gap-2 text-amber-400 text-xs font-semibold tracking-wider uppercase font-sans">
                <BookMarked className="w-4 h-4 text-amber-400" />
                <span>Central Digital Library & E-Resource Repository</span>
              </div>
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-serif font-bold text-white tracking-tight leading-tight">
                Online Engineering Library
              </h1>
              <p className="text-sm sm:text-base text-slate-300 font-sans leading-relaxed max-w-2xl">
                Access official VTU-curated engineering textbooks, reference treatises, department lab manuals, lecture notes, and question banks in high-resolution PDF format.
              </p>
            </div>

            {/* Quick Stats Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-white/5 backdrop-blur-md p-4 rounded-2xl border border-white/10 shrink-0">
              <div className="text-left">
                <div className="text-xl sm:text-2xl font-serif font-bold text-amber-400">{libraryBooks.length}</div>
                <div className="text-[11px] text-slate-300">Cataloged Books</div>
              </div>
              <div className="text-left border-l border-white/10 pl-3">
                <div className="text-xl sm:text-2xl font-serif font-bold text-white">5+</div>
                <div className="text-[11px] text-slate-300">Departments</div>
              </div>
              <div className="text-left border-l border-white/10 pl-3">
                <div className="text-xl sm:text-2xl font-serif font-bold text-amber-400">100%</div>
                <div className="text-[11px] text-slate-300">VTU Scheme</div>
              </div>
              <div className="text-left border-l border-white/10 pl-3">
                <div className="text-xl sm:text-2xl font-serif font-bold text-emerald-400">Free</div>
                <div className="text-[11px] text-slate-300">Student Access</div>
              </div>
            </div>
          </div>

          {/* Search Box */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              document.getElementById('library-catalog')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
            className="bg-white p-2 rounded-2xl shadow-xl flex items-center gap-3 border border-slate-200"
          >
            <div className="p-2.5 text-blue-900 shrink-0">
              <Search className="w-5 h-5 text-slate-400" />
            </div>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by book title, author, subject code (e.g. 21CS51), or keyword..."
              className="flex-1 bg-transparent text-slate-900 placeholder-slate-400 text-sm sm:text-base focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg text-xs"
                aria-label="Clear search query"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <button
              type="submit"
              className="hidden sm:inline-flex px-5 py-2.5 bg-[#0B192C] text-white text-xs font-bold rounded-xl hover:bg-slate-800 transition-colors shrink-0"
            >
              Search Repository
            </button>
          </form>
        </div>
      </section>

      {/* Main Content Area */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        
        {/* VTU Previous Year & Model Question Papers (VTUGo) Quick Resource */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-emerald-700">
              VTU Exam Preparation · vtugo.in
            </p>
            <h2 className="font-serif text-base sm:text-lg font-bold text-slate-900">
              Previous Year Question Papers &amp; Model Question Papers
            </h2>
            <p className="text-xs text-slate-600 max-w-2xl leading-relaxed">
              Access semester-wise VTU previous year examination papers and model question papers across all engineering branches directly on VTUGo.
            </p>
          </div>
          <a
            href="https://vtugo.in/"
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2.5 bg-[#0B192C] hover:bg-slate-800 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
          >
            <FileText className="w-4 h-4 text-amber-400" />
            <span>Previous Year &amp; Model Papers</span>
            <ExternalLink className="w-3.5 h-3.5 text-amber-400" />
          </a>
        </div>

        {/* Interactive Filter Controls */}
        <div id="library-catalog" className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-4 mb-8 scroll-mt-24">
          
          {/* Category Tabs (Segmented Buttons) */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-thin">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider shrink-0 flex items-center gap-1.5 mr-1">
              <Filter className="w-3.5 h-3.5" />
              <span>Category:</span>
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.value}
                  type="button"
                  onClick={() => setSelectedCategory(cat.value)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-xl transition-all whitespace-nowrap ${
                    selectedCategory === cat.value
                      ? 'bg-[#0B192C] text-white shadow-xs font-semibold'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          {/* Department & Semester Dropdowns */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-slate-100">
            
            {/* Department */}
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1 flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5 text-slate-400" />
                <span>Department / Branch</span>
              </label>
              <select
                value={selectedDept}
                onChange={(e) => setSelectedDept(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-900"
              >
                {DEPARTMENTS.map((d) => (
                  <option key={d.code} value={d.code}>
                    {d.name} {d.code !== 'ALL' ? `(${d.code})` : ''}
                  </option>
                ))}
              </select>
            </div>

            {/* Semester */}
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1 flex items-center gap-1">
                <GraduationCap className="w-3.5 h-3.5 text-slate-400" />
                <span>Semester / Level</span>
              </label>
              <select
                value={selectedSemester}
                onChange={(e) => setSelectedSemester(Number(e.target.value))}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-900"
              >
                {SEMESTERS.map((s) => (
                  <option key={s.val} value={s.val}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Clear Filters / Results counter */}
            <div className="flex items-end justify-between sm:justify-end gap-3">
              <div className="text-xs text-slate-500 font-sans pb-2">
                Showing <strong className="text-slate-900">{filteredBooks.length}</strong> of {libraryBooks.length} items
              </div>
              {(selectedDept !== 'ALL' || selectedCategory !== 'ALL' || selectedSemester !== 0 || searchQuery) && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDept('ALL');
                    setSelectedCategory('ALL');
                    setSelectedSemester(0);
                    setSearchQuery('');
                  }}
                  className="px-3 py-2 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-xl transition-colors shrink-0"
                >
                  Reset Filters
                </button>
              )}
            </div>

          </div>

        </div>

        {/* Books Grid */}
        {filteredBooks.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
              <FolderOpen className="w-6 h-6" />
            </div>
            <h3 className="font-serif text-lg font-bold text-slate-900">
              No Learning Resources Found
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              No engineering books or PDF documents match your search criteria. Try adjusting your branch or semester filters.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedDept('ALL');
                setSelectedCategory('ALL');
                setSelectedSemester(0);
                setSearchQuery('');
              }}
              className="mt-2 px-4 py-2 bg-[#0B192C] text-white text-xs font-bold rounded-xl"
            >
              Clear All Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredBooks.map((book) => {
              const isCopied = copiedBookId === book.id;

              return (
                <div
                  key={book.id}
                  className="bg-white rounded-2xl border border-slate-200 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between overflow-hidden group"
                >
                  {/* Card Header & Content */}
                  <div>
                    {/* Top Spine / Visual Banner */}
                    <div className="h-32 bg-gradient-to-r from-slate-900 via-[#0B192C] to-blue-950 p-4 relative flex flex-col justify-between text-white overflow-hidden">
                      {book.coverImageUrl && (
                        <img
                          src={book.coverImageUrl}
                          alt={book.title}
                          className="absolute inset-0 w-full h-full object-cover opacity-20 group-hover:scale-105 transition-transform duration-500"
                        />
                      )}
                      
                      {/* Quiet unboxed metadata */}
                      <div className="relative z-10 flex items-center justify-between text-xs text-slate-300">
                        <div className="flex items-center gap-1.5 font-mono text-[11px]">
                          <span className="font-bold text-amber-400">{book.departmentCode}</span>
                          <span aria-hidden="true">·</span>
                          <span>{book.semester ? `Sem ${book.semester}` : 'All Sem'}</span>
                          {book.subjectCode && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-slate-300">{book.subjectCode}</span>
                            </>
                          )}
                        </div>

                        <span className="text-[11px] font-medium text-slate-300 bg-white/10 px-2 py-0.5 rounded-md backdrop-blur-xs">
                          {book.category}
                        </span>
                      </div>

                      {/* Title on Spine */}
                      <div className="relative z-10">
                        <h3 className="font-serif text-base sm:text-lg font-bold text-white line-clamp-2 leading-snug">
                          {book.title}
                        </h3>
                      </div>
                    </div>

                    {/* Book Details Body */}
                    <div className="p-5 space-y-3">
                      
                      {/* Author & Publisher */}
                      <div className="space-y-0.5">
                        <div className="text-xs font-semibold text-slate-900 line-clamp-1">
                          By {book.author}
                        </div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-1.5 flex-wrap">
                          {book.publisher && <span>{book.publisher}</span>}
                          {book.edition && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{book.edition}</span>
                            </>
                          )}
                          {book.publicationYear && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{book.publicationYear}</span>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Subject Name if different */}
                      {book.subjectName && (
                        <div className="text-[11px] text-blue-900 font-medium bg-blue-50/70 p-2 rounded-xl border border-blue-100 flex items-center gap-1.5">
                          <Layers className="w-3.5 h-3.5 text-blue-800 shrink-0" />
                          <span className="line-clamp-1">Subject: {book.subjectName}</span>
                        </div>
                      )}

                      {/* Description / Summary */}
                      <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed font-sans">
                        {book.description || 'Official educational engineering textbook approved for Visvesvaraya Technological University curriculum.'}
                      </p>

                      {/* File Specs & Stats (Unboxed per anti-slop) */}
                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500 font-mono">
                        <div className="flex items-center gap-1.5">
                          <FileText className="w-3.5 h-3.5 text-slate-400" />
                          <span>{formatBytes(book.fileSizeBytes)}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <Download className="w-3.5 h-3.5 text-slate-400" />
                          <span>{book.downloadCount} reads</span>
                        </div>
                      </div>

                    </div>
                  </div>

                  {/* Card Actions Bottom Bar */}
                  <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveViewerBook(book)}
                      className="flex-1 py-2 px-3 bg-[#0B192C] hover:bg-slate-800 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors shadow-2xs"
                    >
                      <Eye className="w-3.5 h-3.5 text-amber-400" />
                      <span>Read Online</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDownload(book)}
                      className="py-2 px-3 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-xl text-xs font-semibold flex items-center justify-center gap-1 transition-colors"
                      title="Download PDF directly"
                    >
                      <Download className="w-3.5 h-3.5 text-blue-900" />
                      <span className="hidden sm:inline">PDF</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopyCitation(book)}
                      className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-200 rounded-xl transition-colors"
                      title="Copy academic citation"
                    >
                      {isCopied ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </button>
                  </div>

                </div>
              );
            })}
          </div>
        )}

        {/* Institutional Digital Libraries Section */}
        <div className="mt-16 bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-2xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h2 className="font-serif text-lg sm:text-xl font-bold text-slate-900">
                National & University Digital Consortium Partners
              </h2>
              <p className="text-xs text-slate-500">
                Additional official access gateways for students and research faculty
              </p>
            </div>
            <span className="text-[11px] font-mono font-bold text-blue-900 bg-blue-50 px-2.5 py-1 rounded-lg border border-blue-200">
              VTU Member Institution
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                title: 'VTU E-Shikshana Portal',
                desc: 'Recorded video lectures, animated demonstrations, and VTU curriculum notes.',
                url: 'https://vtu.ac.in',
                badge: 'VTU Belagavi'
              },
              {
                title: 'National Digital Library (NDLI)',
                desc: 'Ministry of Education digital repository with millions of textbooks and articles.',
                url: 'https://ndl.iitkgp.ac.in',
                badge: 'Govt. of India'
              },
              {
                title: 'NPTEL & SWAYAM Courses',
                desc: 'IIT and IISc curriculum video courses with free downloadable notes and assignments.',
                url: 'https://nptel.ac.in',
                badge: 'IIT / MHRD'
              },
              {
                title: 'DELNET E-Resources',
                desc: 'Inter-library loan network providing access to international technical journals.',
                url: 'https://delnet.in',
                badge: 'Research Consortium'
              }
            ].map((partner) => (
              <a
                key={partner.title}
                href={partner.url}
                target="_blank"
                rel="noopener noreferrer"
                className="p-4 rounded-xl border border-slate-200 hover:border-blue-900 bg-slate-50/50 hover:bg-blue-50/20 transition-all flex flex-col justify-between group"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono text-slate-500 font-bold uppercase">{partner.badge}</span>
                    <ExternalLink className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-900 transition-colors" />
                  </div>
                  <h4 className="font-serif text-sm font-bold text-slate-900 group-hover:text-blue-950">
                    {partner.title}
                  </h4>
                  <p className="text-[11px] text-slate-600 leading-relaxed font-sans">
                    {partner.desc}
                  </p>
                </div>
                <div className="mt-3 text-[11px] font-semibold text-blue-900 flex items-center gap-1">
                  <span>Visit Consortium</span>
                  <span>→</span>
                </div>
              </a>
            ))}
          </div>
        </div>

      </div>

      {/* ========================================================= */}
      {/* PROFESSIONAL IN-APP PDF READER MODAL */}
      {/* ========================================================= */}
      {activeViewerBook && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 animate-in fade-in">
          <div className={`bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-slate-300 transition-all ${
            isViewerFullscreen ? 'w-full h-full rounded-none' : 'max-w-5xl w-full h-[90vh]'
          }`}>
            
            {/* Modal Header Bar */}
            <div className="bg-[#0B192C] text-white p-3.5 sm:px-6 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <span className="p-1.5 rounded-lg bg-white/10 text-amber-400 shrink-0">
                  <BookOpen className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <h3 className="font-serif text-sm sm:text-base font-bold text-white truncate">
                    {activeViewerBook.title}
                  </h3>
                  <div className="text-[11px] text-slate-300 flex items-center gap-1.5 font-mono truncate">
                    <span>{activeViewerBook.author}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-amber-400">{activeViewerBook.departmentCode}</span>
                    {activeViewerBook.subjectCode && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{activeViewerBook.subjectCode}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Viewer Control Actions */}
              <div className="flex items-center gap-1 sm:gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleDownload(activeViewerBook)}
                  className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-lg text-xs flex items-center gap-1.5 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Download PDF</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsViewerFullscreen(!isViewerFullscreen)}
                  className="p-1.5 text-slate-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors hidden sm:block"
                  title={isViewerFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                >
                  {isViewerFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveViewerBook(null);
                    setIsViewerFullscreen(false);
                  }}
                  className="p-1.5 text-slate-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
                  title="Close Reader"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Document Viewer Frame */}
            <div className="flex-1 bg-slate-900 relative flex flex-col items-center justify-center overflow-hidden">
              {activeViewerBook.pdfUrl ? (
                <iframe
                  src={activeViewerBook.pdfUrl}
                  title={activeViewerBook.title}
                  className="w-full h-full border-0 bg-slate-900"
                />
              ) : (
                <div className="p-8 text-center text-slate-400 space-y-3">
                  <FileText className="w-12 h-12 text-slate-600 mx-auto" />
                  <p className="text-sm">Unable to preview document directly.</p>
                  <button
                    type="button"
                    onClick={() => handleDownload(activeViewerBook)}
                    className="px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-bold"
                  >
                    Download PDF File
                  </button>
                </div>
              )}
            </div>

            {/* Viewer Bottom Bar */}
            <div className="bg-slate-100 border-t border-slate-200 px-4 py-2.5 flex items-center justify-between text-xs text-slate-600 shrink-0">
              <div className="flex items-center gap-3">
                <span className="font-mono text-[11px]">
                  File: {activeViewerBook.pdfFileName || 'document.pdf'}
                </span>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span className="font-mono text-[11px]">
                  Size: {formatBytes(activeViewerBook.fileSizeBytes)}
                </span>
              </div>
              <div className="text-[11px] text-slate-500">
                Official institutional copy · K.C.T. Engineering College
              </div>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};
