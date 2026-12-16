import React from 'react';
import { Link } from 'react-router-dom';
import { useCollegeData } from '../context/CollegeDataContext.tsx';
import { 
  Briefcase, 
  CheckCircle2, 
  Award, 
  Users, 
  Phone, 
  Mail, 
  HelpCircle, 
  FileText,
  AlertCircle 
} from 'lucide-react';

export const Placements: React.FC = () => {
  const { siteSettings } = useCollegeData();

  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4 sm:px-8">
      <div className="max-w-5xl mx-auto space-y-10">
        
        {/* Header */}
        <div className="border-b border-slate-200 pb-8">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-emerald-800 mb-1">
            <Briefcase className="w-4 h-4" />
            <span>Career Advancement</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-5xl font-bold text-slate-900 mt-1">
            Training & Placement Cell
          </h1>
          <p className="text-sm sm:text-base text-slate-600 mt-2 max-w-3xl leading-relaxed">
            The Training & Placement Cell at K.C.T. Engineering College facilitates corporate engagement, professional skill development, and career pathway guidance for graduating engineering batches.
          </p>
        </div>

        {/* Fact Transparency Notice */}
        <div className="p-5 rounded-xl bg-slate-100 border border-slate-300 text-xs text-slate-700 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-slate-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold text-slate-900">Institutional Transparency Policy:</p>
            <p className="leading-relaxed">
              In accordance with institutional guidelines, historical placement figures, recruiting company rosters, and compensation distributions are maintained in the official records of the Training & Placement Cell and are released via official brochures. Prospective employers and graduating students are invited to consult the T&P Cell for verified reports.
            </p>
          </div>
        </div>

        {/* Core Pillars */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-900">
              <Users className="w-5 h-5" />
            </div>
            <h3 className="font-serif text-lg font-bold text-slate-900">
              Employability Training
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Structured modules covering logical reasoning, quantitative aptitude, verbal communication, and group discussion etiquette.
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-800">
              <Award className="w-5 h-5" />
            </div>
            <h3 className="font-serif text-lg font-bold text-slate-900">
              Technical Readiness
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Hands-on coding challenges, mock technical interviews, resume building, and branch-specific core technical review sessions.
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-800">
              <Briefcase className="w-5 h-5" />
            </div>
            <h3 className="font-serif text-lg font-bold text-slate-900">
              Campus Drives & Pooling
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Coordination of on-campus placement drives and participation in university pooled recruitment events organized under VTU Central Placement Cell (CPC).
            </p>
          </div>
        </div>

        {/* T&P Mandate & Responsibilities */}
        <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-xs space-y-6">
          <h2 className="font-serif text-2xl font-bold text-slate-900">
            Mandate of the Placement Cell
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-slate-700">
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex items-start gap-3">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <strong>Industry Internships:</strong> Facilitating mandatory summer and final semester internships in core engineering sectors and software companies.
              </div>
            </div>

            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex items-start gap-3">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <strong>Expert Guest Lectures:</strong> Organizing interactive seminars with practicing engineers and alumni working across technical sectors.
              </div>
            </div>

            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex items-start gap-3">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <strong>Mock Assessments:</strong> Conducting simulation tests to acclimate students to industry standard online hiring assessment platforms.
              </div>
            </div>

            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex items-start gap-3">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <strong>Higher Education Advisory:</strong> Guidance for graduate entrance examinations including GATE, GRE, and postgraduate technical programs.
              </div>
            </div>
          </div>
        </div>

        {/* Contact for Corporate Recruiters */}
        <div className="bg-[#0B192C] text-white rounded-2xl p-8 sm:p-10 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2">
            <h3 className="font-serif text-xl sm:text-2xl font-bold">
              Invitation to Corporate Recruiters
            </h3>
            <p className="text-xs sm:text-sm text-slate-300 max-w-xl leading-relaxed">
              Organizations interested in conducting on-campus recruitment or offering student internship assignments are invited to contact the Training & Placement Officer.
            </p>
            <div className="flex flex-wrap items-center gap-4 text-xs pt-2 text-amber-300">
              <span className="flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5" />
                <span>{siteSettings.phone}</span>
              </span>
              <span>·</span>
              <span className="flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5" />
                <span>{siteSettings.email}</span>
              </span>
            </div>
          </div>

          <Link
            to="/contact"
            className="px-6 py-3 bg-amber-400 hover:bg-amber-300 text-[#0B192C] font-semibold text-xs rounded-lg shadow-sm transition-colors whitespace-nowrap shrink-0"
          >
            Connect with T&P Cell
          </Link>
        </div>

      </div>
    </div>
  );
};
