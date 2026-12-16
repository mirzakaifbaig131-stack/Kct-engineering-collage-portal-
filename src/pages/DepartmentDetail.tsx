import React from 'react';
import { useParams, Link, Navigate } from 'react-router-dom';
import { useCollegeData } from '../context/CollegeDataContext.tsx';
import { 
  GraduationCap, 
  ArrowLeft, 
  CheckCircle2, 
  BookOpen, 
  Layers, 
  ExternalLink, 
  User, 
  ShieldAlert,
  Users
} from 'lucide-react';
import { DepartmentPeopleCollage } from '../components/common/DepartmentPeopleCollage.tsx';

export const DepartmentDetail: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { departments } = useCollegeData();

  // Find department matching slug
  const department = departments.find(
    (d) => d.slug.toLowerCase() === slug?.toLowerCase() || d.code.toLowerCase() === slug?.toLowerCase()
  );

  if (!department) {
    return (
      <div className="min-h-screen bg-slate-50 py-16 px-4 text-center">
        <div className="max-w-md mx-auto bg-white p-8 rounded-xl border border-slate-200">
          <ShieldAlert className="w-10 h-10 text-amber-600 mx-auto mb-3" />
          <h2 className="text-xl font-bold text-slate-900 mb-2">Department Not Found</h2>
          <p className="text-xs text-slate-600 mb-6">
            The requested engineering department slug "{slug}" does not match any current institutional division.
          </p>
          <Link
            to="/departments"
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-900 text-white rounded-lg text-xs font-semibold"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Return to Departments List</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4 sm:px-8">
      <div className="max-w-5xl mx-auto space-y-10">
        
        {/* Breadcrumb & Navigation */}
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <Link to="/" className="hover:text-blue-900">Home</Link>
          <span>/</span>
          <Link to="/departments" className="hover:text-blue-900">Departments</Link>
          <span>/</span>
          <span className="text-slate-900 font-medium">{department.code}</span>
        </div>

        {/* Header Block */}
        <div className="bg-[#0B192C] text-white rounded-2xl p-8 sm:p-10 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="px-3 py-1 bg-amber-400 text-[#0B192C] font-mono font-bold text-xs rounded">
              Dept. Code: {department.code}
            </span>
            <span className="text-xs text-slate-300">
              Affiliated to VTU Belagavi · Approved by AICTE
            </span>
          </div>

          <h1 className="font-serif text-3xl sm:text-5xl font-bold tracking-tight text-white">
            {department.name}
          </h1>

          <p className="text-slate-300 text-sm sm:text-base leading-relaxed max-w-3xl">
            {department.shortDescription}
          </p>
        </div>

        {/* Overview & Program Specifications */}
        <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-xs space-y-6">
          <h2 className="font-serif text-2xl font-bold text-slate-900 flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-blue-900" />
            <span>Departmental Overview</span>
          </h2>

          <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
            {department.overview}
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-slate-100">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-xs uppercase font-bold text-slate-500 block mb-1">
                Head of Department
              </span>
              <p className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <User className="w-4 h-4 text-blue-900" />
                <span>{department.headOfDepartment}</span>
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-xs uppercase font-bold text-slate-500 block mb-1">
                Sanctioned Intake Status
              </span>
              <p className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <Layers className="w-4 h-4 text-amber-700" />
                <span>{department.intakeStatus}</span>
              </p>
            </div>
          </div>
        </div>

        {/* Vision & Mission */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-xs space-y-3">
            <h3 className="font-serif text-xl font-bold text-slate-900 flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              <span>Department Vision</span>
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              {department.vision}
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-xs space-y-3">
            <h3 className="font-serif text-xl font-bold text-slate-900 flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-blue-600" />
              <span>Department Mission</span>
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              {department.mission}
            </p>
          </div>
        </div>

        {/* Department People & Community Collage */}
        <DepartmentPeopleCollage department={department} />

        {/* Laboratories & Infrastructure */}
        <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-xs space-y-6">
          <h2 className="font-serif text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Layers className="w-5 h-5 text-blue-900" />
            <span>Laboratories & Practical Training Facilities</span>
          </h2>

          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            The department maintains specialized laboratory setups equipped according to VTU regulations, enabling students to perform curriculum practicals, individual mini-projects, and final-year capstone developments.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            {department.laboratories && department.laboratories.length > 0 ? (
              department.laboratories.map((lab, index) => (
                <div key={index} className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/50 flex items-center gap-3">
                  <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-900 font-mono text-xs font-bold flex items-center justify-center shrink-0">
                    {index + 1}
                  </span>
                  <span className="text-xs font-medium text-slate-800">{lab}</span>
                </div>
              ))
            ) : (
              <p className="text-xs text-slate-500">Laboratories information to be confirmed by the college.</p>
            )}
          </div>
        </div>

        {/* Curriculum & University Links */}
        <div className="p-6 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h4 className="font-serif text-base font-bold text-amber-950">
              VTU Syllabus & Academic Regulations
            </h4>
            <p className="text-xs text-amber-800 mt-0.5">
              Access the official syllabus schemes and course outcomes directly on the Visvesvaraya Technological University portal.
            </p>
          </div>

          <a
            href={department.vtuSyllabusUrl || 'https://vtu.ac.in'}
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2.5 bg-amber-800 hover:bg-amber-900 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-2 shrink-0 transition-colors"
          >
            <span>View VTU Syllabus</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        {/* Back Link */}
        <div className="pt-4">
          <Link
            to="/departments"
            className="inline-flex items-center gap-2 text-xs font-semibold text-blue-900 hover:text-blue-700"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to All Academic Departments</span>
          </Link>
        </div>

      </div>
    </div>
  );
};
