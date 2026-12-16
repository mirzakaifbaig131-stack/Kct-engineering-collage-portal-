import React from 'react';
import { Link } from 'react-router-dom';
import { useCollegeData } from '../context/CollegeDataContext.tsx';
import { 
  GraduationCap, 
  CheckCircle2, 
  FileCheck, 
  AlertCircle, 
  Phone, 
  Mail, 
  ExternalLink,
  HelpCircle 
} from 'lucide-react';

export const Admissions: React.FC = () => {
  const { siteSettings } = useCollegeData();

  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4 sm:px-8">
      <div className="max-w-5xl mx-auto space-y-10">
        
        {/* Header */}
        <div className="border-b border-slate-200 pb-8">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-blue-900 mb-1">
            <GraduationCap className="w-4 h-4" />
            <span>Admissions Guidance</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-5xl font-bold text-slate-900 mt-1">
            Admissions & Eligibility
          </h1>
          <p className="text-sm sm:text-base text-slate-600 mt-2 max-w-3xl leading-relaxed">
            Admission to the Bachelor of Engineering (B.E.) programs at K.C.T. Engineering College, Kalaburagi, is administered in compliance with Government of Karnataka norms, KEA CET counseling guidelines, and Visvesvaraya Technological University regulations.
          </p>
        </div>

        {/* Official Statutory Disclaimer Banner */}
        <div className="p-5 rounded-xl bg-amber-500/10 border border-amber-300 text-xs text-amber-950 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-amber-800 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold">Official Statutory Advisory:</p>
            <p className="leading-relaxed">
              Admission schedules, counseling rounds, and prescribed tuition fees are stipulated on an annual basis by the Karnataka Examinations Authority (KEA) and the Government of Karnataka. Prospective candidates and guardians are advised to verify cutoff ranks and official fee structures through official state counseling portals.
            </p>
          </div>
        </div>

        {/* Admission Streams */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-3">
            <span className="text-xs font-bold font-mono text-blue-900 bg-blue-50 px-2.5 py-1 rounded border border-blue-200 inline-block">
              Government Quota
            </span>
            <h3 className="font-serif text-lg font-bold text-slate-900">
              KEA CET Quota
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Candidates who qualify in the Karnataka Common Entrance Test (KCET) conducted by KEA and obtain seat allotment through centralized counseling.
            </p>
            <div className="pt-2 text-[11px]">
              <a
                href="https://cetonline.karnataka.gov.in/kea/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-900 font-semibold hover:underline inline-flex items-center gap-1"
              >
                <span>KEA Official Portal</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-3">
            <span className="text-xs font-bold font-mono text-purple-900 bg-purple-50 px-2.5 py-1 rounded border border-purple-200 inline-block">
              State / National
            </span>
            <h3 className="font-serif text-lg font-bold text-slate-900">
              COMEDK / Non-Karnataka
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Students appearing for COMEDK UGET or recognized national entrance credentials as authorized under state regulatory board notifications.
            </p>
            <div className="pt-2 text-[11px] text-slate-500">
              <span>Dates & rounds to be confirmed by the college.</span>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-3">
            <span className="text-xs font-bold font-mono text-amber-900 bg-amber-50 px-2.5 py-1 rounded border border-amber-200 inline-block">
              Institutional Quota
            </span>
            <h3 className="font-serif text-lg font-bold text-slate-900">
              Management & Lateral Entry
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Direct entry for qualifying candidates and Diploma holders applying for 2nd Year Lateral Entry (3rd semester) under VTU provisions.
            </p>
            <div className="pt-2 text-[11px] text-slate-500">
              <span>Contact Principal's office directly.</span>
            </div>
          </div>

        </div>

        {/* Academic Eligibility Criteria */}
        <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-xs space-y-6">
          <h2 className="font-serif text-2xl font-bold text-slate-900 flex items-center gap-2">
            <FileCheck className="w-5 h-5 text-blue-900" />
            <span>Eligibility Requirements for First Year B.E.</span>
          </h2>

          <div className="space-y-4 text-xs sm:text-sm text-slate-700 leading-relaxed">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <strong>Qualifying Examination:</strong> Passed 10+2 / 2nd Year Pre-University Course (PUC) or equivalent examination recognized by Visvesvaraya Technological University (VTU) / Government of Karnataka.
              </div>
            </div>

            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <strong>Subject Requirements:</strong> Physics and Mathematics as compulsory subjects, along with one of Chemistry / Biotechnology / Biology / Computer Science / Electronics.
              </div>
            </div>

            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <strong>Minimum Aggregate Percentage:</strong> Minimum percentage criteria as mandated by KEA / AICTE (typically 45% aggregate in qualifying optional subjects for General candidates, and 40% for SC/ST/OBC category candidates of Karnataka state — to be confirmed based on current year government notification).
              </div>
            </div>

            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <strong>Lateral Entry (Diploma Holders):</strong> Candidates who have passed a 3-year Diploma in Engineering with prescribed qualifying marks are eligible for lateral admission directly into the 3rd semester (2nd year) as per VTU rules.
              </div>
            </div>
          </div>
        </div>

        {/* Required Documents Checklist */}
        <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-xs space-y-6">
          <h2 className="font-serif text-2xl font-bold text-slate-900">
            Mandatory Documents Checklist for Verification
          </h2>

          <p className="text-xs sm:text-sm text-slate-600">
            Candidates reporting to the college for physical verification must submit the original documents along with three attested sets of photocopies:
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-700">
            {[
              'SSLC / 10th Standard Marks Card (Proof of Date of Birth)',
              '2nd PUC / 12th Standard Original Marks Card',
              'KEA CET / COMEDK Allotment Order and Rank Card',
              'Transfer Certificate (TC) from the previous institution',
              'Migration Certificate (for students from boards other than Karnataka PU Board)',
              'Study / Character Certificate (7 years study certificate in Karnataka for domicile reservation)',
              'Caste and Income Certificate (for SC/ST/Cat-1/OBC candidates issued by Karnataka Tahsildar)',
              'Recent passport size color photographs (6 copies)'
            ].map((docItem, idx) => (
              <div key={idx} className="p-3 rounded-lg border border-slate-200 bg-slate-50/60 flex items-start gap-2.5">
                <span className="font-mono font-bold text-blue-900 text-xs shrink-0">{idx + 1}.</span>
                <span>{docItem}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Admission Office Contact */}
        <div className="bg-[#0B192C] text-white rounded-2xl p-8 sm:p-10 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2">
            <h3 className="font-serif text-xl sm:text-2xl font-bold">
              Inquire with the Admission Cell
            </h3>
            <p className="text-xs sm:text-sm text-slate-300 max-w-xl leading-relaxed">
              For assistance with course availability, lateral entry seats, fee structures, and campus visits, connect with our administrative officers.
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
            Submit Admission Inquiry
          </Link>
        </div>

      </div>
    </div>
  );
};
