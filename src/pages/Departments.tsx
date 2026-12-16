import React from 'react';
import { Link } from 'react-router-dom';
import { useCollegeData } from '../context/CollegeDataContext.tsx';
import { DepartmentCard } from '../components/common/DepartmentCard.tsx';
import { GraduationCap, BookOpen, Layers, Users } from 'lucide-react';

export const Departments: React.FC = () => {
  const { departments } = useCollegeData();

  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4 sm:px-8">
      <div className="max-w-7xl mx-auto space-y-10">
        
        {/* Header */}
        <div className="border-b border-slate-200 pb-8">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-blue-900 mb-1">
            <GraduationCap className="w-4 h-4" />
            <span>Academic Divisions</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-5xl font-bold text-slate-900 mt-1">
            Academic Departments
          </h1>
          <p className="text-sm sm:text-base text-slate-600 mt-2 max-w-3xl leading-relaxed">
            K.C.T. Engineering College comprises four core engineering degree branches and a foundational Allied Science & Humanities division, each structured under the Visvesvaraya Technological University (VTU) curriculum.
          </p>
        </div>

        {/* Note on Data Veracity */}
        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-300 text-xs text-amber-900 flex items-start gap-3">
          <Layers className="w-4 h-4 text-amber-800 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold">Official Note on Course Intake & Faculty Roster:</span> Specific annual sanctioned intake numbers, teacher designations, and semester laboratory timetables are approved periodically by AICTE and VTU. Items marked "To be confirmed by the college" reflect administrative updates currently in review.
          </div>
        </div>

        {/* Grid of Department Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {departments.map((dept) => (
            <DepartmentCard key={dept.id} department={dept} />
          ))}
        </div>

        {/* Cross-Department People Collage Showcase */}
        <div className="mt-12 bg-white rounded-2xl border border-slate-200 p-8 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-900 mb-1">
                <Users className="w-4 h-4 text-amber-600" />
                <span>Interdisciplinary Community</span>
              </div>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-slate-900">
                People Behind Every Department
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-2xl">
                Explore the professors, research scholars, lab instructors, and student innovation teams across our engineering divisions.
              </p>
            </div>
          </div>

          {/* Department Collages Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {departments.map((dept) => {
              const people = dept.peopleCollage || [];
              const leadPerson = people.find((p) => p.isLead) || people[0];

              return (
                <div 
                  key={dept.id} 
                  className="rounded-xl border border-slate-200 bg-slate-50/60 p-5 space-y-4 hover:shadow-md hover:border-blue-300 transition-all flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono font-bold text-blue-900 bg-blue-100/80 px-2 py-0.5 rounded">
                        {dept.code}
                      </span>
                      <span className="text-[11px] text-slate-500 font-medium">
                        {people.length} People in Collage
                      </span>
                    </div>

                    <h3 className="font-serif text-base font-bold text-slate-900 line-clamp-1">
                      {dept.name}
                    </h3>

                    {/* Featured Leader / Team in this department */}
                    {leadPerson && (
                      <div className="flex items-center gap-3 p-2.5 bg-white rounded-lg border border-slate-200/80">
                        <img
                          src={leadPerson.imageUrl}
                          alt={leadPerson.name}
                          className="w-12 h-12 rounded-full object-cover shrink-0 ring-2 ring-amber-400/40"
                        />
                        <div className="min-w-0 flex-1">
                          <span className="text-[10px] uppercase font-bold text-amber-700 block truncate">
                            {leadPerson.category}
                          </span>
                          <span className="text-xs font-bold text-slate-900 block truncate">
                            {leadPerson.name}
                          </span>
                          <span className="text-[11px] text-slate-500 block truncate">
                            {leadPerson.role}
                          </span>
                        </div>
                      </div>
                    )}

                    {/* People Avatars Preview Strip */}
                    <div className="pt-1">
                      <div className="flex -space-x-2 overflow-hidden py-1">
                        {people.slice(0, 5).map((p) => (
                          <img
                            key={p.id}
                            src={p.imageUrl}
                            alt={p.name}
                            title={`${p.name} (${p.role})`}
                            className="inline-block h-8 w-8 rounded-full ring-2 ring-white object-cover"
                          />
                        ))}
                      </div>
                    </div>
                  </div>

                  <Link
                    to={`/departments/${dept.slug}`}
                    className="inline-flex items-center justify-between text-xs font-semibold text-blue-900 hover:text-blue-700 pt-3 border-t border-slate-200"
                  >
                    <span>View {dept.code} People Collage</span>
                    <span className="text-slate-400">&rarr;</span>
                  </Link>
                </div>
              );
            })}
          </div>
        </div>

      </div>
    </div>
  );
};
