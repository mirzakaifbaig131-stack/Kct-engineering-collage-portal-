import React from 'react';
import { useCollegeData } from '../context/CollegeDataContext.tsx';
import { 
  Building2, 
  Target, 
  Compass, 
  Award, 
  ShieldCheck, 
  MapPin, 
  Mail, 
  Phone, 
  FileCheck2,
  ExternalLink 
} from 'lucide-react';

export const About: React.FC = () => {
  const { siteSettings } = useCollegeData();

  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4 sm:px-8">
      <div className="max-w-5xl mx-auto space-y-12">
        
        {/* Breadcrumb & Header */}
        <div className="border-b border-slate-200 pb-8">
          <span className="text-xs font-bold uppercase tracking-widest text-blue-900">
            Institutional Profile
          </span>
          <h1 className="font-serif text-3xl sm:text-5xl font-bold text-slate-900 mt-2">
            About K.C.T. Engineering College
          </h1>
          <p className="text-sm sm:text-base text-slate-600 mt-2 max-w-3xl leading-relaxed">
            A center of technical learning located in Kalaburagi, Karnataka, committed to academic integrity, technological skills, and engineering excellence.
          </p>
        </div>

        {/* Institutional Background */}
        <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-xs space-y-6">
          <h2 className="font-serif text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Building2 className="w-5 h-5 text-blue-900" />
            <span>Genesis and Legacy</span>
          </h2>

          <div className="text-sm text-slate-700 leading-relaxed space-y-4">
            <p>
              K.C.T. Engineering College is established at Kalaburagi (formerly Gulbarga), Karnataka, situated at the K.C.T. Campus, Qamar-ul-Islam Colony, Roza B. The college was instituted to cater to the growing demand for quality engineering education in the Kalyana Karnataka region, offering undergraduate degree programs in key branches of engineering.
            </p>
            <p>
              The institution is affiliated to <strong>Visvesvaraya Technological University (VTU), Belagavi</strong>, one of India’s premier technological universities, and operates under the approval of the <strong>All India Council for Technical Education (AICTE), New Delhi</strong>.
            </p>
            <p className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600">
              <strong>Official Institutional Status:</strong> Recognized technical college under the Government of Karnataka and Visvesvaraya Technological University. Periodic accreditation, committee rosters, and governing board records are preserved in the college administrative archives (Specific dates and committee notifications to be confirmed by the college).
            </p>
          </div>
        </div>

        {/* Vision & Mission Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          
          <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-xs space-y-4">
            <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-900">
              <Compass className="w-5 h-5" />
            </div>
            <h3 className="font-serif text-xl font-bold text-slate-900">
              Our Vision
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              To emerge as a renowned institution of engineering and technical education, nurturing competent graduates imbued with scientific inquiry, ethical responsibility, and dedication toward regional and national technological progress.
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-xs space-y-4">
            <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-800">
              <Target className="w-5 h-5" />
            </div>
            <h3 className="font-serif text-xl font-bold text-slate-900">
              Our Mission
            </h3>
            <ul className="text-sm text-slate-600 space-y-2 list-disc pl-5 leading-relaxed">
              <li>To provide comprehensive academic instruction adhering strictly to VTU curriculum norms.</li>
              <li>To maintain equipped laboratory facilities enabling experiential learning and technical prototyping.</li>
              <li>To cultivate continuous professional ethics, teamwork, and environmental consciousness among students.</li>
              <li>To foster industry-academia collaboration, internships, and student skill enhancement.</li>
            </ul>
          </div>

        </div>

        {/* Principal's Official Statement */}
        <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-xs space-y-4">
          <h2 className="font-serif text-2xl font-bold text-slate-900">
            Principal’s Address
          </h2>
          <blockquote className="text-sm sm:text-base text-slate-700 italic border-l-4 border-amber-500 pl-4 py-2 leading-relaxed bg-slate-50 rounded-r-lg">
            "{siteSettings.principalMessage}"
          </blockquote>
          <div className="pt-2 text-xs text-slate-600">
            <p className="font-semibold text-slate-900">{siteSettings.principalName}</p>
            <p>Office of the Principal, K.C.T. Engineering College</p>
            <p className="text-slate-400 mt-0.5">Telephone: {siteSettings.phone} · Email: {siteSettings.email}</p>
          </div>
        </div>

        {/* Institutional Verification & University Affiliation */}
        <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-xs space-y-6">
          <h2 className="font-serif text-2xl font-bold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-600" />
            <span>Affiliation & Statutory Compliance</span>
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50">
              <span className="font-bold text-slate-900 block mb-1">Affiliating University</span>
              <p className="text-slate-600 leading-relaxed mb-2">
                Visvesvaraya Technological University (VTU), Belagavi, Karnataka. All examinations, syllabi, grading schemes, and degree awards are governed by VTU statutes.
              </p>
              <a 
                href="https://vtu.ac.in" 
                target="_blank" 
                rel="noopener noreferrer" 
                className="text-blue-900 font-semibold hover:underline inline-flex items-center gap-1"
              >
                <span>Visit VTU Belagavi</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50">
              <span className="font-bold text-slate-900 block mb-1">Apex Statutory Body</span>
              <p className="text-slate-600 leading-relaxed mb-2">
                All India Council for Technical Education (AICTE), New Delhi. Programs conform to AICTE norms for teacher-student ratios and lab equipment.
              </p>
              <a 
                href="https://www.aicte-india.org" 
                target="_blank" 
                rel="noopener noreferrer" 
                className="text-blue-900 font-semibold hover:underline inline-flex items-center gap-1"
              >
                <span>Visit AICTE Portal</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};
