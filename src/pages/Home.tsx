import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useCollegeData } from '../context/CollegeDataContext.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { CampusIllustration } from '../components/common/CampusIllustrations.tsx';
import { NoticeCard } from '../components/common/NoticeCard.tsx';
import { DepartmentCard } from '../components/common/DepartmentCard.tsx';
import { 
  Building2, 
  GraduationCap, 
  BookOpen, 
  Users, 
  MapPin, 
  Calendar, 
  ExternalLink, 
  ArrowRight, 
  ShieldCheck, 
  Award, 
  CheckCircle2, 
  FileText,
  Search,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Camera,
  ClipboardCheck
} from 'lucide-react';
import { filterNotices, formatIndianDate } from '../utils/formatters.ts';

export const Home: React.FC = () => {
  const { siteSettings, departments, notices, news, events, importantLinks, gallery } = useCollegeData();
  const { isAdmin, isStudent, studentUser } = useAuth();
  const [noticeSearch, setNoticeSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  // Filter published gallery photos for the poster banner (never resurrect deleted photos via hardcoded fallbacks)
  const publishedGallery = (gallery || []).filter((g) => g.status === 'published');
  const bannerPhotos = publishedGallery;
  const safeSlide = bannerPhotos.length > 0 ? currentSlide % bannerPhotos.length : 0;
  const activeSlide = bannerPhotos[safeSlide];

  // Reset slide index if photos were removed
  useEffect(() => {
    if (bannerPhotos.length === 0) {
      setCurrentSlide(0);
    } else if (currentSlide >= bannerPhotos.length) {
      setCurrentSlide(0);
    }
  }, [bannerPhotos.length, currentSlide]);

  // Auto skip photos one by one
  useEffect(() => {
    if (bannerPhotos.length <= 1 || isPaused) return;
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % bannerPhotos.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [bannerPhotos.length, isPaused]);

  const handleNextPhoto = () => {
    if (bannerPhotos.length === 0) return;
    setCurrentSlide((prev) => (prev + 1) % bannerPhotos.length);
  };

  const handlePrevPhoto = () => {
    if (bannerPhotos.length === 0) return;
    setCurrentSlide((prev) => (prev - 1 + bannerPhotos.length) % bannerPhotos.length);
  };

  // Filter only published notices for public display
  const publishedNotices = notices.filter((n) => n.status === 'published');
  const filteredNotices = filterNotices(publishedNotices, noticeSearch, selectedCategory);
  const displayNotices = filteredNotices.slice(0, 4);

  // Filter upcoming published events
  const publishedEvents = events.filter((e) => e.status === 'published').slice(0, 3);

  // Real photos for campus facilities strictly from live published gallery (falls back to CampusIllustration if deleted)
  const libraryFacilityPhoto =
    publishedGallery.find((g) => g.category === 'Library' && g.imageUrl?.trim()) ||
    publishedGallery.find((g) => g.id === 'gal-library' && g.imageUrl?.trim());

  const labFacilityPhoto =
    publishedGallery.find((g) => g.category === 'Laboratories' && g.imageUrl?.trim()) ||
    publishedGallery.find((g) => g.id === 'gal-lab-cse' && g.imageUrl?.trim());

  const seminarFacilityPhoto =
    publishedGallery.find((g) => (g.category === 'Events' || g.category === 'Sports') && g.imageUrl?.trim()) ||
    publishedGallery.find((g) => g.id === 'gal-seminar-hall' && g.imageUrl?.trim());

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      
      {/* 1. Hero Section: Architectural Campus Dignity */}
      <section className="relative bg-[#0B192C] text-white overflow-hidden border-b border-slate-800">
        <div className="absolute inset-0 z-0">
          <CampusIllustration variant="campus" className="w-full h-full opacity-60" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0B192C] via-[#0B192C]/90 to-transparent" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 lg:py-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            
            {/* Left Column: Streamlined Institutional Briefing & Actions */}
            <div className="lg:col-span-6 xl:col-span-7 space-y-4">
              
              {/* Accreditation & Institutional Identity Kicker */}
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-amber-300">
                <span>Affiliated to VTU, Belagavi</span>
                <span className="text-slate-500" aria-hidden="true">·</span>
                <span className="text-slate-300">Approved by AICTE, New Delhi</span>
                <span className="text-slate-500" aria-hidden="true">·</span>
                <span className="text-slate-300">Kalaburagi, Karnataka</span>
              </div>

              <h1 className="font-serif text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-white leading-tight [text-wrap:balance]">
                Shaping Future Technocrats &amp; Ethical Engineers
              </h1>

              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed font-light max-w-xl">
                K.C.T. Engineering College, Kalaburagi, delivers accredited technical curricula under Visvesvaraya Technological University, cultivating technological mastery and industrial competence.
              </p>

              {/* Hero CTAs: Role-Aware 1-Click Entry for Students & Faculty */}
              <div className="pt-2 flex flex-wrap items-center gap-3 text-xs">
                {isAdmin ? (
                  <>
                    <Link
                      to="/attendance/auto"
                      className="px-5 py-2.5 font-bold text-[#0B192C] bg-amber-400 hover:bg-amber-300 rounded-lg shadow-xs transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
                    >
                      <span>Take Attendance (GPS / Offline)</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                    <Link
                      to="/admin"
                      className="px-4 py-2.5 font-semibold text-white bg-emerald-800 hover:bg-emerald-700 border border-emerald-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
                    >
                      Admin Portal
                    </Link>
                  </>
                ) : isStudent && studentUser ? (
                  <>
                    <Link
                      to="/student/dashboard"
                      className="px-5 py-2.5 font-bold text-[#0B192C] bg-amber-400 hover:bg-amber-300 rounded-lg shadow-xs transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
                    >
                      <GraduationCap className="w-4 h-4" />
                      <span>Open Dashboard ({studentUser.usn})</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                    <Link
                      to="/attendance/join"
                      className="px-4 py-2.5 font-semibold text-white bg-emerald-800 hover:bg-emerald-700 border border-emerald-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
                    >
                      Mark Live Attendance
                    </Link>
                  </>
                ) : (
                  <>
                    <Link
                      to="/student/login"
                      className="px-5 py-2.5 font-bold text-[#0B192C] bg-amber-400 hover:bg-amber-300 rounded-lg shadow-xs transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
                    >
                      <GraduationCap className="w-4 h-4" />
                      <span>Student USN Login</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                    <Link
                      to="/admin/login?redirect=/attendance/auto"
                      className="px-4 py-2.5 font-semibold text-white bg-slate-800/90 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
                    >
                      Faculty Attendance Login
                    </Link>
                  </>
                )}

                <Link
                  to="/admissions"
                  className="px-2 py-2.5 font-medium text-slate-300 hover:text-white underline decoration-slate-600 hover:decoration-white transition-colors whitespace-nowrap shrink-0"
                >
                  Admissions 2025-26
                </Link>
              </div>

              {/* Quick Fact Strip - Compact */}
              <div className="pt-4 border-t border-slate-800/80 grid grid-cols-4 gap-2 sm:gap-4 text-[11px] text-slate-400">
                <div>
                  <span className="block font-mono text-base font-bold text-white">5</span>
                  <span className="truncate block">Streams</span>
                </div>
                <div>
                  <span className="block font-mono text-base font-bold text-white">VTU</span>
                  <span className="truncate block">Affiliated</span>
                </div>
                <div>
                  <span className="block font-mono text-base font-bold text-white">AICTE</span>
                  <span className="truncate block">Approved</span>
                </div>
                <div>
                  <span className="block font-mono text-base font-bold text-white">585104</span>
                  <span className="truncate block">Kalaburagi</span>
                </div>
              </div>

            </div>

            {/* Right Column: Poster Banner Showcase with Uploaded Photos & Skip Controls */}
            <div className="lg:col-span-6 xl:col-span-5">
              <div 
                className="relative rounded-2xl overflow-hidden border border-amber-400/30 bg-slate-900/90 shadow-2xl backdrop-blur-xs group"
                onMouseEnter={() => setIsPaused(true)}
                onMouseLeave={() => setIsPaused(false)}
              >
                {/* Poster Top Bar */}
                <div className="px-4 py-2.5 bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 border-b border-slate-800 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-white tracking-wide text-[11px] uppercase">
                      Campus Poster Showcase
                    </span>
                  </div>

                  {bannerPhotos.length > 1 && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setIsPaused(!isPaused)}
                        title={isPaused ? 'Resume auto-skip' : 'Pause auto-skip'}
                        className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                      >
                        {isPaused ? <Play className="w-3.5 h-3.5 text-amber-400" /> : <Pause className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={handleNextPhoto}
                        className="px-2 py-0.5 text-[10px] font-semibold rounded bg-amber-400/20 hover:bg-amber-400 text-amber-300 hover:text-[#0B192C] border border-amber-400/40 transition-colors flex items-center gap-1"
                      >
                        <span>Skip Photo</span>
                        <ChevronRight className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Photo Display Frame */}
                <div className="relative h-60 sm:h-64 w-full bg-slate-950 overflow-hidden flex items-center justify-center">
                  {activeSlide?.imageUrl ? (
                    <img
                      src={activeSlide.imageUrl}
                      alt={activeSlide.altText || activeSlide.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover transition-all duration-500"
                      onError={(e) => {
                        (e.target as HTMLElement).style.display = 'none';
                      }}
                    />
                  ) : (
                    <div className="w-full h-full relative">
                      <CampusIllustration
                        variant={
                          activeSlide?.category?.toLowerCase().includes('lab') ? 'lab' :
                          activeSlide?.category?.toLowerCase().includes('lib') ? 'library' :
                          activeSlide?.category?.toLowerCase().includes('event') ? 'auditorium' : 'campus'
                        }
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-transparent" />
                    </div>
                  )}

                  {/* Left & Right Skip Controls */}
                  {bannerPhotos.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={handlePrevPhoto}
                        aria-label="Previous photo"
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/60 hover:bg-amber-500 hover:text-slate-950 text-white backdrop-blur-xs transition-colors shadow-lg border border-white/10"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={handleNextPhoto}
                        aria-label="Next photo"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/60 hover:bg-amber-500 hover:text-slate-950 text-white backdrop-blur-xs transition-colors shadow-lg border border-white/10"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </>
                  )}

                  {/* Category Pill Tag */}
                  <div className="absolute top-3 left-3 flex items-center gap-1.5">
                    <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded bg-amber-400 text-slate-950 shadow-xs font-mono">
                      {activeSlide?.category || 'Campus'}
                    </span>
                  </div>
                </div>

                {/* Poster Caption & Description Footer */}
                <div className="p-4 bg-slate-950/95 border-t border-slate-800 space-y-2.5">
                  <div>
                    <h3 className="font-serif text-sm sm:text-base font-bold text-white line-clamp-1">
                      {activeSlide?.title || 'K.C.T. Engineering College Campus'}
                    </h3>
                    <p className="text-[11px] text-slate-300 line-clamp-2 leading-relaxed mt-0.5">
                      {activeSlide?.altText || 'Official institutional campus portal, Kalaburagi.'}
                    </p>
                  </div>

                  {/* Indicators */}
                  {bannerPhotos.length > 0 && (
                    <div className="flex items-center justify-between pt-1 border-t border-slate-800/80">
                      <div className="flex items-center gap-1.5">
                        {bannerPhotos.map((photo, idx) => (
                          <button
                            key={photo.id}
                            type="button"
                            onClick={() => setCurrentSlide(idx)}
                            aria-label={`Skip to photo ${idx + 1}`}
                            className={`h-1.5 rounded-full transition-all ${
                              safeSlide === idx ? 'w-6 bg-amber-400' : 'w-2 bg-slate-700 hover:bg-slate-500'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>

              </div>
            </div>

          </div>
        </div>
      </section>

      {/* 1B. Unified Digital Campus Services Strip (1-Click Flow to Every Core Portal) */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Link
              to={isStudent && studentUser ? '/student/dashboard' : '/student/login'}
              className="group p-4 rounded-xl border border-slate-200 hover:border-amber-500 bg-slate-50/70 hover:bg-white transition-all flex flex-col justify-between gap-2"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono text-[11px] font-semibold text-amber-700">01 · Student Hub</span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#0B192C] group-hover:translate-x-0.5 transition-all" />
              </div>
              <div>
                <h2 className="font-serif text-sm font-bold text-slate-900">
                  {isStudent && studentUser ? `My Dashboard (${studentUser.usn})` : 'Student USN Portal'}
                </h2>
                <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                  Personal attendance metrics, live sessions, and published semester results.
                </p>
              </div>
            </Link>

            <Link
              to={isAdmin ? '/attendance/auto' : isStudent ? '/attendance/join' : '/attendance'}
              className="group p-4 rounded-xl border border-slate-200 hover:border-amber-500 bg-slate-50/70 hover:bg-white transition-all flex flex-col justify-between gap-2"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono text-[11px] font-semibold text-amber-700">
                  {isAdmin || isStudent ? '02 · Own-ID GPS' : '02 · Today’s Attendance'}
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#0B192C] group-hover:translate-x-0.5 transition-all" />
              </div>
              <div>
                <h2 className="font-serif text-sm font-bold text-slate-900">
                  {isAdmin
                    ? 'Conduct Live Attendance'
                    : isStudent
                    ? 'Live Classroom Attendance'
                    : "Today's Present Students"}
                </h2>
                <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                  {isAdmin
                    ? 'Start GPS lecture sessions, manual roll call, and semester registers.'
                    : isStudent
                    ? 'Mark present strictly under your own USN with GPS & anti-proxy check.'
                    : 'Read-only live view of students marked present in today’s classes.'}
                </p>
              </div>
            </Link>

            <Link
              to="/vtu"
              className="group p-4 rounded-xl border border-slate-200 hover:border-amber-500 bg-slate-50/70 hover:bg-white transition-all flex flex-col justify-between gap-2"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono text-[11px] font-semibold text-emerald-700">03 · Results &amp; GPA</span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#0B192C] group-hover:translate-x-0.5 transition-all" />
              </div>
              <div>
                <h2 className="font-serif text-sm font-bold text-slate-900">
                  VTU Results &amp; SGPA Hub
                </h2>
                <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                  Check results &amp; compare with friends, view marks cards, and compute SGPA/CGPA.
                </p>
              </div>
            </Link>

            <Link
              to="/library"
              className="group p-4 rounded-xl border border-slate-200 hover:border-amber-500 bg-slate-50/70 hover:bg-white transition-all flex flex-col justify-between gap-2"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono text-[11px] font-semibold text-blue-900">04 · Study Archive</span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#0B192C] group-hover:translate-x-0.5 transition-all" />
              </div>
              <div>
                <h2 className="font-serif text-sm font-bold text-slate-900">
                  Digital E-Library
                </h2>
                <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                  Browse VTU textbooks, syllabus PDFs, lecture notes, and question banks.
                </p>
              </div>
            </Link>
          </div>
        </div>
      </section>

      {/* 2. Institutional Overview & Principal's Welcome */}
      <section className="py-16 px-4 sm:px-8 max-w-7xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          
          <div className="lg:col-span-7 space-y-5">
            <div className="flex items-center gap-2 text-xs font-bold text-blue-900 uppercase tracking-widest">
              <Building2 className="w-4 h-4" />
              <span>About the Institution</span>
            </div>

            <h2 className="font-serif text-2xl sm:text-4xl font-bold text-slate-900 tracking-tight leading-snug">
              Committed to Academic Rigor and Regional Development
            </h2>

            <p className="text-slate-600 leading-relaxed text-sm sm:text-base">
              K.C.T. Engineering College is located in Kalaburagi (formerly Gulbarga), Karnataka, in the historic Kalyana Karnataka region. The institution was founded with a dedicated mission to empower aspiring young minds through sound fundamentals of engineering and technology.
            </p>

            <p className="text-slate-600 leading-relaxed text-sm sm:text-base">
              Affiliated to Visvesvaraya Technological University (VTU), Belagavi, the college follows prescribed academic schemes integrating modern laboratory practice, project work, industrial visits, and continuous evaluation.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="p-4 rounded-lg bg-white border border-slate-200">
                <h4 className="font-semibold text-slate-900 text-sm mb-1 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Our Vision</span>
                </h4>
                <p className="text-xs text-slate-600 leading-relaxed">
                  To be recognized as a center of technical education that nurtures intellectually competent, ethically sound, and socially responsive engineering graduates.
                </p>
              </div>

              <div className="p-4 rounded-lg bg-white border border-slate-200">
                <h4 className="font-semibold text-slate-900 text-sm mb-1 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>Our Mission</span>
                </h4>
                <p className="text-xs text-slate-600 leading-relaxed">
                  To impart quality education through disciplined teaching-learning, hands-on laboratory experiences, and mentorship that prepares students for engineering careers.
                </p>
              </div>
            </div>

            <div className="pt-2">
              <Link
                to="/about"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-900 hover:text-blue-700"
              >
                <span>Read Full Institutional Profile</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          {/* Principal's Desk Card */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-8 shadow-xs relative">
            <div className="w-12 h-1 bg-amber-500 mb-6" />
            
            <h3 className="font-serif text-xl font-bold text-slate-900 mb-2">
              From the Principal’s Desk
            </h3>

            <p className="text-xs text-slate-500 uppercase tracking-wider mb-4">
              K.C.T. Engineering College, Kalaburagi
            </p>

            <blockquote className="text-sm text-slate-700 italic border-l-2 border-slate-300 pl-4 py-1 mb-6 leading-relaxed">
              "{siteSettings.principalMessage}"
            </blockquote>

            <div className="border-t border-slate-100 pt-4 flex items-center justify-between text-xs text-slate-500">
              <div>
                <p className="font-semibold text-slate-900">{siteSettings.principalName}</p>
                <p>Principal</p>
              </div>
              <Link 
                to="/contact" 
                className="text-blue-900 font-medium hover:underline"
              >
                Contact Office
              </Link>
            </div>
          </div>

        </div>
      </section>

      {/* 3. Official Notices & Circulars (Live from Firestore) */}
      <section className="bg-slate-100/70 py-16 px-4 sm:px-8 border-y border-slate-200">
        <div className="max-w-7xl mx-auto">
          
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-blue-900 uppercase tracking-widest mb-1">
                <FileText className="w-4 h-4" />
                <span>Institutional Notice Board</span>
              </div>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-slate-900">
                Latest Notices, Circulars & Notifications
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-1">
                Official circulars issued by Visvesvaraya Technological University (VTU) and the college administration.
              </p>
            </div>

            <Link
              to="/notices"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-900 hover:text-blue-700 bg-white px-4 py-2 rounded-lg border border-slate-200 shadow-2xs hover:bg-slate-50 shrink-0"
            >
              <span>View All Circulars Archive</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* Interactive filter tabs (clean segmented controls per frontend constitution) */}
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div className="flex flex-wrap items-center gap-1.5 p-1 bg-white border border-slate-200 rounded-lg">
              {['All', 'Examination', 'Academic', 'Tender', 'Student Welfare'].map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                    selectedCategory === cat
                      ? 'bg-blue-900 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Quick search input */}
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search circulars..."
                value={noticeSearch}
                onChange={(e) => setNoticeSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-600"
              />
            </div>
          </div>

          {/* Notices Grid */}
          {displayNotices.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {displayNotices.map((notice) => (
                <NoticeCard key={notice.id} notice={notice} />
              ))}
            </div>
          ) : (
            <div className="text-center py-12 bg-white rounded-xl border border-slate-200 p-8">
              <FileText className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-700">No published notices found</p>
              <p className="text-xs text-slate-500 mt-1">
                {noticeSearch || selectedCategory !== 'All' 
                  ? 'Try clearing your search query or category filter.' 
                  : 'Check back soon for new institutional notifications.'}
              </p>
            </div>
          )}

        </div>
      </section>

      {/* 4. Academic Departments */}
      <section className="py-16 px-4 sm:px-8 max-w-7xl mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <div className="flex items-center justify-center gap-2 text-xs font-bold text-blue-900 uppercase tracking-widest mb-1">
            <GraduationCap className="w-4 h-4" />
            <span>Academic Programs</span>
          </div>
          <h2 className="font-serif text-2xl sm:text-4xl font-bold text-slate-900">
            Engineering Disciplines & Departments
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-2">
            Offering 4-Year Bachelor of Engineering (B.E.) programs under VTU curriculum, combining conceptual theory with extensive laboratory experiments.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {departments.map((dept) => (
            <DepartmentCard key={dept.id} department={dept} />
          ))}
        </div>

        <div className="mt-8 text-center">
          <Link
            to="/departments"
            className="inline-flex items-center gap-2 text-xs font-semibold text-blue-900 hover:text-blue-700 underline"
          >
            <span>View detailed department syllabi, laboratory infrastructure & faculty overview</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </section>

      {/* 5. Campus Facilities Highlights */}
      <section className="bg-slate-900 text-white py-16 px-4 sm:px-8">
        <div className="max-w-7xl mx-auto">
          
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-amber-400">
                Infrastructure & Environment
              </span>
              <h2 className="font-serif text-2xl sm:text-4xl font-bold text-white mt-1">
                Campus Facilities & Learning Resources
              </h2>
            </div>

            <Link
              to="/facilities"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300 hover:text-amber-200 underline shrink-0"
            >
              <span>Explore All Campus Facilities</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            
            {/* Facility 1: Central Library */}
            <div className="bg-slate-800/80 border border-slate-700 rounded-xl overflow-hidden flex flex-col justify-between group">
              <div className="h-48 w-full relative bg-slate-950 overflow-hidden">
                {libraryFacilityPhoto?.imageUrl ? (
                  <img
                    src={libraryFacilityPhoto.imageUrl}
                    alt={libraryFacilityPhoto.altText || 'Central Academic Library'}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    onError={(e) => {
                      (e.target as HTMLElement).style.display = 'none';
                    }}
                  />
                ) : (
                  <CampusIllustration variant="library" className="w-full h-full" />
                )}
                <div className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-black/75 text-amber-300 font-mono text-[9px] uppercase tracking-wider backdrop-blur-xs">
                  Library
                </div>
                {isAdmin && (
                  <Link
                    to="/admin?tab=gallery&action=add-photo&category=Library"
                    className="absolute top-2.5 right-2.5 px-2 py-1 rounded bg-black/80 hover:bg-amber-400 text-amber-300 hover:text-slate-950 text-[10px] font-semibold border border-amber-400/30 flex items-center gap-1 backdrop-blur-xs transition-colors shadow-xs"
                    title="Upload or change real photo for Central Library in Admin"
                  >
                    <Camera className="w-3 h-3" />
                    <span>Change Image</span>
                  </Link>
                )}
              </div>
              <div className="p-6">
                <h3 className="font-serif text-lg font-bold text-white mb-2">
                  Central Academic Library
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed mb-4">
                  Houses core engineering textbooks, reference volumes, VTU question paper archives, and quiet reading halls for scholarly study.
                </p>
                <div className="text-[11px] text-amber-300 font-medium">
                  Reference Section · Digital Reading Room · Periodicals
                </div>
              </div>
            </div>

            {/* Facility 2: Computing & Department Labs */}
            <div className="bg-slate-800/80 border border-slate-700 rounded-xl overflow-hidden flex flex-col justify-between group">
              <div className="h-48 w-full relative bg-slate-950 overflow-hidden">
                {labFacilityPhoto?.imageUrl ? (
                  <img
                    src={labFacilityPhoto.imageUrl}
                    alt={labFacilityPhoto.altText || 'High-Speed Computing & Labs'}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    onError={(e) => {
                      (e.target as HTMLElement).style.display = 'none';
                    }}
                  />
                ) : (
                  <CampusIllustration variant="lab" className="w-full h-full" />
                )}
                <div className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-black/75 text-sky-300 font-mono text-[9px] uppercase tracking-wider backdrop-blur-xs">
                  Laboratories
                </div>
                {isAdmin && (
                  <Link
                    to="/admin?tab=gallery&action=add-photo&category=Laboratories"
                    className="absolute top-2.5 right-2.5 px-2 py-1 rounded bg-black/80 hover:bg-amber-400 text-amber-300 hover:text-slate-950 text-[10px] font-semibold border border-amber-400/30 flex items-center gap-1 backdrop-blur-xs transition-colors shadow-xs"
                    title="Upload or change real photo for Engineering Labs in Admin"
                  >
                    <Camera className="w-3 h-3" />
                    <span>Change Image</span>
                  </Link>
                )}
              </div>
              <div className="p-6">
                <h3 className="font-serif text-lg font-bold text-white mb-2">
                  High-Speed Computing & Labs
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed mb-4">
                  Dedicated computer laboratories connected to institutional local area networks, equipped with programming environments and simulation tools.
                </p>
                <div className="text-[11px] text-sky-300 font-medium">
                  CAD / CAM Workstations · Microcontroller Lab · Network Sim
                </div>
              </div>
            </div>

            {/* Facility 3: Seminar Hall & Campus Life */}
            <div className="bg-slate-800/80 border border-slate-700 rounded-xl overflow-hidden flex flex-col justify-between group">
              <div className="h-48 w-full relative bg-slate-950 overflow-hidden">
                {seminarFacilityPhoto?.imageUrl ? (
                  <img
                    src={seminarFacilityPhoto.imageUrl}
                    alt={seminarFacilityPhoto.altText || 'Seminar Hall & Sports Ground'}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    onError={(e) => {
                      (e.target as HTMLElement).style.display = 'none';
                    }}
                  />
                ) : (
                  <CampusIllustration variant="auditorium" className="w-full h-full" />
                )}
                <div className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-black/75 text-emerald-300 font-mono text-[9px] uppercase tracking-wider backdrop-blur-xs">
                  Events & Sports
                </div>
                {isAdmin && (
                  <Link
                    to="/admin?tab=gallery&action=add-photo&category=Events"
                    className="absolute top-2.5 right-2.5 px-2 py-1 rounded bg-black/80 hover:bg-amber-400 text-amber-300 hover:text-slate-950 text-[10px] font-semibold border border-amber-400/30 flex items-center gap-1 backdrop-blur-xs transition-colors shadow-xs"
                    title="Upload or change real photo for Seminar Hall & Sports in Admin"
                  >
                    <Camera className="w-3 h-3" />
                    <span>Change Image</span>
                  </Link>
                )}
              </div>
              <div className="p-6">
                <h3 className="font-serif text-lg font-bold text-white mb-2">
                  Seminar Hall & Sports Ground
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed mb-4">
                  Multi-purpose seminar venue for technical symposiums, guest lectures, student forums, and campus sports amenities.
                </p>
                <div className="text-[11px] text-emerald-300 font-medium">
                  Tiered Auditorium · Playground · Student Common Rooms
                </div>
              </div>
            </div>

          </div>

        </div>
      </section>

      {/* 6. Upcoming Events & Campus News */}
      <section className="py-16 px-4 sm:px-8 max-w-7xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          
          {/* Events Column */}
          <div className="lg:col-span-7 space-y-6">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2 text-xs font-bold text-blue-900 uppercase tracking-widest">
                <Calendar className="w-4 h-4" />
                <span>Upcoming Campus Events</span>
              </div>
              <Link to="/news" className="text-xs font-semibold text-blue-900 hover:underline">
                View All
              </Link>
            </div>

            {publishedEvents.length > 0 ? (
              <div className="space-y-4">
                {publishedEvents.map((ev) => (
                  <div key={ev.id} className="p-5 rounded-xl border border-slate-200 bg-white hover:border-slate-300 transition-all flex flex-col sm:flex-row gap-4 items-start">
                    <div className="shrink-0 text-center bg-blue-50 border border-blue-200 rounded-lg p-2.5 w-20">
                      <span className="block text-xs font-semibold text-blue-800 uppercase">
                        {new Date(ev.eventDate).toLocaleDateString('en-IN', { month: 'short' })}
                      </span>
                      <span className="block text-2xl font-bold font-mono text-[#0B192C]">
                        {new Date(ev.eventDate).getDate() || '15'}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <h4 className="font-serif text-base font-bold text-slate-900">
                        {ev.title}
                      </h4>
                      <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                        {ev.description}
                      </p>
                      <div className="flex items-center gap-2 text-[11px] text-slate-500 pt-1">
                        <MapPin className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        <span>Venue: {ev.venue}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500 py-6">No upcoming events scheduled currently.</p>
            )}
          </div>

          {/* Training & Placement Fact Box */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-4 shadow-xs">
            <span className="text-xs font-bold uppercase tracking-widest text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded border border-emerald-200 inline-block">
              Career Development
            </span>

            <h3 className="font-serif text-xl font-bold text-slate-900">
              Training & Placement Cell
            </h3>

            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              The Training and Placement (T&P) Cell at K.C.T. Engineering College assists students with career counseling, interview preparation, communication skill workshops, and campus recruitment drives.
            </p>

            <div className="p-3.5 bg-slate-50 rounded-lg border border-slate-200 text-xs text-slate-600 space-y-2">
              <div className="font-medium text-slate-800 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Placement Policy & Verified Records</span>
              </div>
              <p className="text-[11px] text-slate-500 leading-normal">
                Official placement statistics, recruiter records, and salary distributions are verified and maintained directly by the college T&P cell. Inquiries may be addressed to the training office.
              </p>
            </div>

            <div className="pt-2">
              <Link
                to="/placements"
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold text-white bg-[#0B192C] hover:bg-slate-800 rounded-lg transition-colors"
              >
                <span>Read Placement Information</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

        </div>
      </section>

      {/* 7. Quick Official Portals Strip */}
      <section className="bg-white border-t border-slate-200 py-12 px-4 sm:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mb-6">
            <div>
              <h3 className="font-serif text-lg font-bold text-slate-900">
                Official University & Statutory Portals
              </h3>
              <p className="text-xs text-slate-500">
                Direct access to university results, circulars, and government scholarship portals.
              </p>
            </div>
            <Link to="/disclosures" className="text-xs font-semibold text-blue-900 hover:underline">
              Mandatory Disclosures
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {importantLinks.slice(0, 4).map((link) => (
              <a
                key={link.id}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="p-4 rounded-xl border border-slate-200 hover:border-blue-300 hover:bg-blue-50/20 transition-all flex items-start justify-between group"
              >
                <div>
                  <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
                    {link.category}
                  </span>
                  <h4 className="text-xs font-semibold text-slate-900 group-hover:text-blue-900 mt-1 line-clamp-1">
                    {link.title}
                  </h4>
                  <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">
                    {link.description || 'Official Resource'}
                  </p>
                </div>
                <ExternalLink className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-900 shrink-0 mt-0.5 ml-2" />
              </a>
            ))}
          </div>
        </div>
      </section>

    </div>
  );
};
