import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Emblem } from '../common/Emblem.tsx';
import { PWAInstallButton } from '../common/PWAInstallButton.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import { 
  Menu, 
  X, 
  ChevronDown, 
  Lock, 
  UserCheck, 
  Phone, 
  Mail,
  ExternalLink,
  GraduationCap
} from 'lucide-react';

export const Navbar: React.FC = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [moreDropdownOpen, setMoreDropdownOpen] = useState(false);
  const location = useLocation();
  const { isAdmin, isStudent, studentUser } = useAuth();

  const isActive = (path: string) => {
    if (path === '/' && location.pathname === '/') return true;
    if (path !== '/' && location.pathname.startsWith(path)) return true;
    return false;
  };

  const closeMenus = () => {
    setMobileMenuOpen(false);
    setMoreDropdownOpen(false);
  };

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-slate-200 transition-all">
      {/* Institutional Utility Sub-header */}
      <div className="bg-[#0B192C] text-slate-300 text-xs py-1.5 px-4 sm:px-8 border-b border-slate-800">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-4 text-[11px] sm:text-xs">
            <span className="text-amber-400 font-semibold">Affiliated to VTU, Belagavi</span>
            <span className="hidden md:inline text-slate-500" aria-hidden="true">·</span>
            <span className="hidden md:inline">Approved by AICTE, New Delhi</span>
            <span className="hidden lg:inline text-slate-500" aria-hidden="true">·</span>
            <span className="hidden lg:inline text-slate-400">Roza B, Kalaburagi 585104</span>
          </div>

          <div className="flex items-center gap-4 text-[11px] sm:text-xs">
            <a 
              href="tel:08472-258022" 
              className="flex items-center gap-1.5 hover:text-white transition-colors"
            >
              <Phone className="w-3 h-3 text-amber-400" />
              <span>08472-258022</span>
            </a>
            <span className="text-slate-600" aria-hidden="true">|</span>
            <a 
              href="mailto:principal@kctengineering.edu.in" 
              className="hidden sm:flex items-center gap-1.5 hover:text-white transition-colors"
            >
              <Mail className="w-3 h-3 text-amber-400" />
              <span>principal@kctengineering.edu.in</span>
            </a>
          </div>
        </div>
      </div>

      {/* Main Navbar: Strict 3-zone Top Bar Contract */}
      <div className="max-w-7xl mx-auto px-3 sm:px-8 h-16 sm:h-18 flex items-center justify-between gap-2 sm:gap-6 lg:gap-8">
        {/* Zone 1: Brand Wordmark */}
        <Link 
          to="/" 
          onClick={closeMenus}
          className="flex items-center gap-2 sm:gap-3 whitespace-nowrap shrink-0 group focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-lg p-1 min-w-0"
        >
          <Emblem size={36} className="shrink-0 group-hover:scale-105 transition-transform sm:w-11 sm:h-11" />
          <div className="flex flex-col min-w-0">
            <span className="text-sm sm:text-xl font-bold tracking-tight text-[#0B192C] font-serif truncate">
              K.C.T. Engineering College
            </span>
            <span className="text-[10px] sm:text-[11px] text-slate-500 font-sans tracking-wide">
              Kalaburagi, Karnataka
            </span>
          </div>
        </Link>

        {/* Zone 2: Navigation Links (single-line, clean text with hover underlines) */}
        <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-700">
          <Link 
            to="/departments" 
            className={`whitespace-nowrap shrink-0 py-1 transition-colors ${
              isActive('/departments') ? 'text-[#0B192C] font-semibold border-b-2 border-amber-600' : 'hover:text-[#0B192C]'
            }`}
          >
            Departments
          </Link>

          <Link 
            to="/admissions" 
            className={`whitespace-nowrap shrink-0 py-1 transition-colors ${
              isActive('/admissions') ? 'text-[#0B192C] font-semibold border-b-2 border-amber-600' : 'hover:text-[#0B192C]'
            }`}
          >
            Admissions
          </Link>

          <Link 
            to="/attendance" 
            className={`whitespace-nowrap shrink-0 py-1 transition-colors ${
              isActive('/attendance') ? 'text-[#0B192C] font-semibold border-b-2 border-amber-600' : 'hover:text-[#0B192C]'
            }`}
          >
            Attendance
          </Link>

          <Link 
            to="/vtu" 
            className={`whitespace-nowrap shrink-0 py-1 transition-colors ${
              isActive('/vtu') ? 'text-[#0B192C] font-semibold border-b-2 border-amber-600' : 'hover:text-[#0B192C]'
            }`}
          >
            VTU Results
          </Link>

          <Link 
            to="/library" 
            className={`whitespace-nowrap shrink-0 py-1 transition-colors ${
              isActive('/library') ? 'text-[#0B192C] font-semibold border-b-2 border-amber-600' : 'hover:text-[#0B192C]'
            }`}
          >
            E-Library
          </Link>

          {/* More Institutional Pages Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setMoreDropdownOpen(!moreDropdownOpen)}
              className="flex items-center gap-1 py-1 whitespace-nowrap shrink-0 hover:text-[#0B192C] focus:outline-none"
              aria-expanded={moreDropdownOpen}
              aria-haspopup="true"
            >
              <span>More</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </button>

            {moreDropdownOpen && (
              <div 
                className="absolute top-full right-0 mt-2 w-60 bg-white rounded-xl shadow-lg border border-slate-200 py-2 z-50 text-xs"
                onMouseLeave={() => setMoreDropdownOpen(false)}
              >
                <Link
                  to="/about"
                  onClick={closeMenus}
                  className="block px-4 py-2 hover:bg-slate-50 text-slate-700 hover:text-blue-900"
                >
                  About the College
                </Link>
                <Link
                  to="/academics"
                  onClick={closeMenus}
                  className="block px-4 py-2 hover:bg-slate-50 text-slate-700 hover:text-blue-900"
                >
                  Academics &amp; VTU Scheme
                </Link>
                <Link
                  to="/notices"
                  onClick={closeMenus}
                  className="block px-4 py-2 hover:bg-slate-50 text-slate-700 hover:text-blue-900"
                >
                  Notices &amp; Circulars
                </Link>
                <Link
                  to="/facilities"
                  onClick={closeMenus}
                  className="block px-4 py-2 hover:bg-slate-50 text-slate-700 hover:text-blue-900"
                >
                  Facilities &amp; Campus
                </Link>
                <Link
                  to="/placements"
                  onClick={closeMenus}
                  className="block px-4 py-2 hover:bg-slate-50 text-slate-700 hover:text-blue-900"
                >
                  Training &amp; Placement
                </Link>
                <Link
                  to="/news"
                  onClick={closeMenus}
                  className="block px-4 py-2 hover:bg-slate-50 text-slate-700 hover:text-blue-900"
                >
                  News &amp; Events
                </Link>
                <Link
                  to="/gallery"
                  onClick={closeMenus}
                  className="block px-4 py-2 hover:bg-slate-50 text-slate-700 hover:text-blue-900"
                >
                  Campus Gallery
                </Link>
                <Link
                  to="/disclosures"
                  onClick={closeMenus}
                  className="block px-4 py-2 hover:bg-slate-50 text-slate-700 hover:text-blue-900"
                >
                  Mandatory Disclosures
                </Link>
                <Link
                  to="/contact"
                  onClick={closeMenus}
                  className="block px-4 py-2 hover:bg-slate-50 text-slate-700 hover:text-blue-900"
                >
                  Contact &amp; Location
                </Link>
                <div className="border-t border-slate-100 my-1" />
                <Link
                  to={isAdmin ? '/admin' : '/admin/login'}
                  onClick={closeMenus}
                  className="flex items-center justify-between px-4 py-2 hover:bg-slate-50 text-slate-800 font-semibold"
                >
                  <span>{isAdmin ? 'Admin Portal' : 'Faculty / Admin Login'}</span>
                  <Lock className="w-3 h-3 text-slate-400" />
                </Link>
                <a
                  href="https://www.vtulife.in/vtu-results"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between px-4 py-2 hover:bg-slate-50 text-slate-600"
                >
                  <span>Check &amp; Compare VTU Results</span>
                  <ExternalLink className="w-3 h-3 text-slate-400" />
                </a>
                <a
                  href="https://vtugo.in/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between px-4 py-2 hover:bg-slate-50 text-slate-600"
                >
                  <span>Previous Year &amp; Model Papers</span>
                  <ExternalLink className="w-3 h-3 text-slate-400" />
                </a>
              </div>
            )}
          </div>
        </nav>

        {/* Zone 3: Install App (when available) + Primary Portal Action */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <div className="hidden sm:block">
            <PWAInstallButton compact />
          </div>
          {isAdmin ? (
            <Link
              to="/admin"
              onClick={closeMenus}
              className="flex items-center gap-1.5 px-2.5 py-1.5 sm:px-4 sm:py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-700 rounded-lg shadow-xs transition-colors whitespace-nowrap shrink-0"
            >
              <UserCheck className="w-3.5 h-3.5 text-emerald-300" />
              <span className="hidden sm:inline">Admin Portal</span>
              <span className="sm:hidden">Admin</span>
            </Link>
          ) : isStudent && studentUser ? (
            <Link
              to="/student/dashboard"
              onClick={closeMenus}
              className="flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3.5 sm:py-2 text-xs font-semibold text-[#0B192C] bg-amber-400 hover:bg-amber-300 rounded-lg shadow-xs transition-colors whitespace-nowrap shrink-0"
              title={`Signed in as ${studentUser.name} (${studentUser.usn})`}
            >
              <GraduationCap className="w-3.5 h-3.5" />
              <span className="font-mono font-bold">{studentUser.usn}</span>
            </Link>
          ) : (
            <Link
              to="/student/login"
              onClick={closeMenus}
              className="flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs font-semibold text-white bg-[#0B192C] hover:bg-slate-800 rounded-lg shadow-xs transition-colors whitespace-nowrap shrink-0"
              title="Student Login by University Seat Number (USN)"
            >
              <GraduationCap className="w-3.5 h-3.5 text-amber-400" />
              <span>Student Login</span>
            </Link>
          )}

          {/* Mobile menu hamburger toggle */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden p-1.5 text-slate-700 hover:text-slate-900 rounded-lg hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-5 h-5 sm:w-6 sm:h-6" /> : <Menu className="w-5 h-5 sm:w-6 sm:h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Overlay */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-5 shadow-lg max-h-[calc(100vh-5rem)] overflow-y-auto">
          <div className="flex flex-col space-y-3 text-sm font-medium text-slate-800">
            <Link to="/" onClick={closeMenus} className="px-3 py-2 rounded-md hover:bg-slate-100">
              Home
            </Link>
            <Link to="/about" onClick={closeMenus} className="px-3 py-2 rounded-md hover:bg-slate-100">
              About the College
            </Link>
            <Link to="/departments" onClick={closeMenus} className="px-3 py-2 rounded-md hover:bg-slate-100">
              Academic Departments
            </Link>
            <Link to="/admissions" onClick={closeMenus} className="px-3 py-2 rounded-md hover:bg-slate-100">
              Admissions 2025-26
            </Link>
            <Link to="/notices" onClick={closeMenus} className="px-3 py-2 rounded-md hover:bg-slate-100">
              Notices & Circulars
            </Link>
            <Link to="/academics" onClick={closeMenus} className="px-3 py-2 rounded-md hover:bg-slate-100">
              Academics & VTU Scheme
            </Link>
            <Link to="/attendance" onClick={closeMenus} className="px-3 py-2 rounded-md bg-amber-50 text-slate-900 font-bold flex items-center justify-between border border-amber-200">
              <span>Today&apos;s Class Attendance</span>
              <span className="text-[10px] bg-amber-400 text-slate-950 px-2 py-0.5 rounded font-mono font-bold">TODAY</span>
            </Link>
            <Link to="/library" onClick={closeMenus} className="px-3 py-2 rounded-md bg-blue-50/70 text-blue-950 font-bold flex items-center justify-between border border-blue-200">
              <span>Online Digital Library</span>
              <span className="text-[10px] bg-blue-700 text-white px-2 py-0.5 rounded font-mono font-bold">PDF Books</span>
            </Link>
            <Link to="/vtu" onClick={closeMenus} className="px-3 py-2 rounded-md bg-emerald-50/80 text-emerald-950 font-bold flex items-center justify-between border border-emerald-200">
              <span>VTU Results & SGPA Hub</span>
              <span className="text-[10px] bg-emerald-700 text-white px-2 py-0.5 rounded font-mono font-bold">VTU</span>
            </Link>
            <Link to="/facilities" onClick={closeMenus} className="px-3 py-2 rounded-md hover:bg-slate-100">
              Facilities & Campus
            </Link>
            <Link to="/placements" onClick={closeMenus} className="px-3 py-2 rounded-md hover:bg-slate-100">
              Training & Placements
            </Link>
            <Link to="/news" onClick={closeMenus} className="px-3 py-2 rounded-md hover:bg-slate-100">
              News & Events
            </Link>
            <Link to="/gallery" onClick={closeMenus} className="px-3 py-2 rounded-md hover:bg-slate-100">
              Campus Gallery
            </Link>
            <Link to="/disclosures" onClick={closeMenus} className="px-3 py-2 rounded-md hover:bg-slate-100">
              Mandatory Disclosures
            </Link>
            <Link to="/contact" onClick={closeMenus} className="px-3 py-2 rounded-md hover:bg-slate-100">
              Contact & Location
            </Link>

            <div className="pt-3 border-t border-slate-200 space-y-2">
              <PWAInstallButton fullWidth />
              {isStudent && studentUser ? (
                <Link
                  to="/student/dashboard"
                  onClick={closeMenus}
                  className="flex items-center justify-center gap-2 w-full py-2.5 text-center text-xs font-bold text-[#0B192C] bg-amber-400 rounded-lg"
                >
                  <GraduationCap className="w-4 h-4" />
                  <span>My Student Dashboard ({studentUser.usn})</span>
                </Link>
              ) : (
                <Link
                  to="/student/login"
                  onClick={closeMenus}
                  className="flex items-center justify-center gap-2 w-full py-2.5 text-center text-xs font-semibold text-white bg-[#0B192C] rounded-lg"
                >
                  <GraduationCap className="w-4 h-4 text-amber-400" />
                  <span>Student USN Login</span>
                </Link>
              )}

              {isAdmin ? (
                <Link
                  to="/admin"
                  onClick={closeMenus}
                  className="flex items-center justify-center gap-2 w-full py-2.5 text-center text-xs font-semibold text-white bg-emerald-800 rounded-lg"
                >
                  <UserCheck className="w-4 h-4" />
                  <span>Go to Admin Dashboard</span>
                </Link>
              ) : (
                <Link
                  to="/admin/login"
                  onClick={closeMenus}
                  className="flex items-center justify-center gap-2 w-full py-2.5 text-center text-xs font-medium text-slate-700 bg-slate-100 border border-slate-300 rounded-lg"
                >
                  <Lock className="w-4 h-4 text-slate-500" />
                  <span>Faculty / Admin Login</span>
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
