import React from 'react';
import { Link } from 'react-router-dom';
import { Emblem } from '../common/Emblem.tsx';
import { useCollegeData } from '../../context/CollegeDataContext.tsx';
import { 
  MapPin, 
  Phone, 
  Mail, 
  Clock, 
  ExternalLink, 
  ShieldCheck, 
  Award,
  Globe
} from 'lucide-react';

export const Footer: React.FC = () => {
  const { siteSettings, importantLinks } = useCollegeData();

  return (
    <footer className="bg-[#0B192C] text-slate-300 border-t border-slate-800">
      {/* Upper Footer: Main Institutional Directory */}
      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          
          {/* Column 1: College Identity */}
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <Emblem size={42} className="shrink-0" />
              <div>
                <h3 className="font-serif text-lg font-bold text-white tracking-tight">
                  K.C.T. Engineering College
                </h3>
                <p className="text-xs text-amber-400 font-sans">
                  Kalaburagi, Karnataka
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed">
              Established to provide high standard technical education and engineering values in the Hyderabad Karnataka / Kalyana Karnataka region.
            </p>

            <div className="pt-2 text-xs text-slate-400 space-y-1">
              <div className="flex items-center gap-2 text-slate-300">
                <Award className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>Affiliated to VTU, Belagavi</span>
              </div>
              <div className="flex items-center gap-2 text-slate-300">
                <ShieldCheck className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>Approved by AICTE, New Delhi</span>
              </div>
              <div className="flex items-center gap-2 text-slate-300">
                <Globe className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <a 
                  href="https://kctengineering.edu.in/" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="hover:text-amber-300 underline"
                >
                  kctengineering.edu.in
                </a>
              </div>
            </div>
          </div>

          {/* Column 2: Quick Links */}
          <div>
            <h4 className="text-sm font-semibold uppercase tracking-wider text-white mb-4 border-b border-slate-800 pb-2">
              Academic Navigation
            </h4>
            <ul className="space-y-2 text-xs">
              <li>
                <Link to="/about" className="hover:text-amber-400 transition-colors">
                  About the Institution
                </Link>
              </li>
              <li>
                <Link to="/departments" className="hover:text-amber-400 transition-colors">
                  Academic Departments
                </Link>
              </li>
              <li>
                <Link to="/admissions" className="hover:text-amber-400 transition-colors">
                  Admissions & Eligibility
                </Link>
              </li>
              <li>
                <Link to="/notices" className="hover:text-amber-400 transition-colors">
                  Official Notices & Circulars
                </Link>
              </li>
              <li>
                <Link to="/academics" className="hover:text-amber-400 transition-colors">
                  Academics & VTU Syllabus
                </Link>
              </li>
              <li>
                <Link to="/student/login" className="text-amber-300 hover:text-white font-semibold transition-colors">
                  Student Portal (USN Login)
                </Link>
              </li>
              <li>
                <Link to="/attendance" className="text-amber-300 hover:text-white font-semibold transition-colors">
                  Student Attendance (VTU 75%)
                </Link>
              </li>
              <li>
                <Link to="/vtu" className="text-emerald-300 hover:text-white font-semibold transition-colors">
                  VTU Results & SGPA Portal
                </Link>
              </li>
              <li>
                <Link to="/library" className="text-blue-300 hover:text-white font-semibold transition-colors flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />
                  <span>Digital Library (E-Books & PDFs)</span>
                </Link>
              </li>
              <li>
                <Link to="/facilities" className="hover:text-amber-400 transition-colors">
                  Campus Facilities & Labs
                </Link>
              </li>
              <li>
                <Link to="/placements" className="hover:text-amber-400 transition-colors">
                  Training & Placement Cell
                </Link>
              </li>
              <li>
                <Link to="/disclosures" className="hover:text-amber-400 transition-colors">
                  Mandatory Disclosures (AICTE/VTU)
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Official Statutory & University Portals */}
          <div>
            <h4 className="text-sm font-semibold uppercase tracking-wider text-white mb-4 border-b border-slate-800 pb-2">
              Verified Official Links
            </h4>
            <ul className="space-y-2.5 text-xs">
              {importantLinks.slice(0, 5).map((link) => (
                <li key={link.id}>
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between text-slate-300 hover:text-amber-400 transition-colors group"
                  >
                    <span className="truncate pr-2">{link.title}</span>
                    <ExternalLink className="w-3 h-3 text-slate-500 group-hover:text-amber-400 shrink-0" />
                  </a>
                </li>
              ))}
              <li>
                <a
                  href="https://vtu.ac.in"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between text-slate-300 hover:text-amber-400 transition-colors group"
                >
                  <span>VTU Belagavi Official Portal</span>
                  <ExternalLink className="w-3 h-3 text-slate-500 group-hover:text-amber-400 shrink-0" />
                </a>
              </li>
              <li>
                <a
                  href="https://cetonline.karnataka.gov.in/kea/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between text-slate-300 hover:text-amber-400 transition-colors group"
                >
                  <span>KEA CET Karnataka Portal</span>
                  <ExternalLink className="w-3 h-3 text-slate-500 group-hover:text-amber-400 shrink-0" />
                </a>
              </li>
            </ul>
          </div>

          {/* Column 4: Contact Information */}
          <div>
            <h4 className="text-sm font-semibold uppercase tracking-wider text-white mb-4 border-b border-slate-800 pb-2">
              Campus Contact
            </h4>
            <div className="space-y-3 text-xs text-slate-300">
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>
                  {siteSettings.address}, {siteSettings.city}, {siteSettings.state} {siteSettings.pincode}, India.
                </span>
              </div>

              <div className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-amber-400 shrink-0" />
                <a href={`tel:${siteSettings.phone}`} className="hover:text-amber-300">
                  {siteSettings.phone}
                </a>
              </div>

              <div className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-amber-400 shrink-0" />
                <a href={`mailto:${siteSettings.email}`} className="hover:text-amber-300 break-all">
                  {siteSettings.email}
                </a>
              </div>

              <div className="flex items-start gap-2.5 pt-1 text-slate-400">
                <Clock className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>{siteSettings.officeHours}</span>
              </div>
            </div>
          </div>

        </div>
      </div>

      {/* Lower Footer: Disclaimers & Copyright */}
      <div className="bg-[#07101E] border-t border-slate-800/80 py-5 px-4 sm:px-8 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-center md:text-left text-[11px] leading-relaxed">
            © {new Date().getFullYear()} K.C.T. Engineering College, Kalaburagi. All rights reserved. 
            <span className="block text-slate-500 mt-0.5">
              Disclaimer: Institutional information, course intake, fees, and examination notifications are subject to confirmation by the college and affiliating university.
            </span>
          </p>

          <div className="flex items-center gap-4 text-xs shrink-0">
            <Link to="/privacy" className="hover:text-slate-300 transition-colors">
              Privacy Policy
            </Link>
            <span className="text-slate-700" aria-hidden="true">·</span>
            <Link to="/disclosures" className="hover:text-slate-300 transition-colors">
              Mandatory Disclosures
            </Link>
            <span className="text-slate-700" aria-hidden="true">·</span>
            <Link to="/student/login" className="hover:text-amber-400 transition-colors">
              Student Login
            </Link>
            <span className="text-slate-700" aria-hidden="true">·</span>
            <Link to="/admin/login" className="hover:text-amber-400 transition-colors">
              Admin Login
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
};
