import React from 'react';
import { 
  BookOpen, 
  GraduationCap, 
  Calendar, 
  Award, 
  ExternalLink, 
  FileText, 
  CheckCircle,
  HelpCircle 
} from 'lucide-react';

export const Academics: React.FC = () => {
  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4 sm:px-8">
      <div className="max-w-5xl mx-auto space-y-10">
        
        {/* Header */}
        <div className="border-b border-slate-200 pb-8">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-blue-900 mb-1">
            <BookOpen className="w-4 h-4" />
            <span>Academic Framework</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-5xl font-bold text-slate-900 mt-1">
            Academics & VTU Curriculum
          </h1>
          <p className="text-sm sm:text-base text-slate-600 mt-2 max-w-3xl leading-relaxed">
            All Bachelor of Engineering programs at K.C.T. Engineering College adhere strictly to the academic regulations, syllabus schemes, and examination evaluation protocols established by Visvesvaraya Technological University (VTU), Belagavi.
          </p>
        </div>

        {/* Academic Structure Pillars */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-3">
            <span className="text-xs font-mono font-bold text-blue-900 bg-blue-50 px-2 py-0.5 rounded border border-blue-200 inline-block">
              Curriculum Scheme
            </span>
            <h3 className="font-serif text-lg font-bold text-slate-900">
              VTU CBCS Framework
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Curricula are built around the Choice Based Credit System (CBCS), integrating professional core engineering courses, technical electives, and open electives.
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-3">
            <span className="text-xs font-mono font-bold text-emerald-900 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 inline-block">
              Evaluation
            </span>
            <h3 className="font-serif text-lg font-bold text-slate-900">
              CIE & SEE Grading
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Assessment comprises Continuous Internal Evaluation (CIE - tests, quizzes, lab journals) and the centralized Semester End Examination (SEE) conducted by VTU.
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-3">
            <span className="text-xs font-mono font-bold text-amber-900 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 inline-block">
              Capstone & Internships
            </span>
            <h3 className="font-serif text-lg font-bold text-slate-900">
              Project & Industry Training
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Mandatory industry internships, technical seminars, and a final year engineering capstone project addressing practical industrial or societal problems.
            </p>
          </div>
        </div>

        {/* Academic Regulations Details */}
        <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-xs space-y-6">
          <h2 className="font-serif text-2xl font-bold text-slate-900 flex items-center gap-2">
            <FileText className="w-5 h-5 text-blue-900" />
            <span>Academic Performance & Attendance Norms</span>
          </h2>

          <div className="space-y-4 text-xs sm:text-sm text-slate-700 leading-relaxed">
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
              <strong className="text-slate-900 block mb-1">Minimum Attendance Mandate:</strong>
              Students must maintain a minimum of 85% attendance in each registered theory course and practical laboratory session to be eligible for university semester-end examinations. Condonation up to 10% is permissible strictly on certified medical grounds as authorized by VTU rules.
            </div>

            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
              <strong className="text-slate-900 block mb-1">Continuous Internal Evaluation (CIE):</strong>
              Internal tests are administered periodically during the semester by individual academic departments. Laboratory evaluation includes regular record work, viva-voce, and model practical examinations.
            </div>

            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
              <strong className="text-slate-900 block mb-1">Degree Award & Grade Point System:</strong>
              Grade Point Averages (SGPA and CGPA) are computed per semester according to the standard 10-point scale adopted by VTU. Degree certificates are conferred directly during VTU annual convocations.
            </div>
          </div>
        </div>

        {/* Official Resources & University Links */}
        <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-xs space-y-6">
          <h2 className="font-serif text-2xl font-bold text-slate-900">
            Official University Resources
          </h2>

          <p className="text-xs sm:text-sm text-slate-600">
            For syllabus copies, official academic calendars, and university circulars, students and faculty are directed to official VTU web portals:
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <a
              href="https://vtu.ac.in"
              target="_blank"
              rel="noopener noreferrer"
              className="p-4 rounded-xl border border-slate-200 bg-slate-50 hover:bg-blue-50/40 transition-colors flex items-center justify-between group"
            >
              <div>
                <span className="font-bold text-slate-900 group-hover:text-blue-900 block">VTU Main Portal</span>
                <span className="text-slate-500">Official circulars, notifications, and announcements</span>
              </div>
              <ExternalLink className="w-4 h-4 text-slate-400 group-hover:text-blue-900 shrink-0 ml-2" />
            </a>

            <a
              href="https://results.vtu.ac.in"
              target="_blank"
              rel="noopener noreferrer"
              className="p-4 rounded-xl border border-slate-200 bg-slate-50 hover:bg-blue-50/40 transition-colors flex items-center justify-between group"
            >
              <div>
                <span className="font-bold text-slate-900 group-hover:text-blue-900 block">VTU Results Portal</span>
                <span className="text-slate-500">Semester end examination marks and revaluation portal</span>
              </div>
              <ExternalLink className="w-4 h-4 text-slate-400 group-hover:text-blue-900 shrink-0 ml-2" />
            </a>
          </div>
        </div>

      </div>
    </div>
  );
};
