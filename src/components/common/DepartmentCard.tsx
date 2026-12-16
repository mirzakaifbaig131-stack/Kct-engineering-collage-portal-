import React from 'react';
import { Link } from 'react-router-dom';
import type { DepartmentInfo } from '../../types/index.ts';
import { ArrowRight, BookOpen, Layers, CheckCircle, Users } from 'lucide-react';

interface DepartmentCardProps {
  department: DepartmentInfo;
}

export const DepartmentCard: React.FC<DepartmentCardProps> = ({ department }) => {
  return (
    <div className="flex flex-col justify-between bg-white rounded-xl border border-slate-200 p-6 shadow-xs hover:shadow-md transition-all group">
      <div>
        {/* Department Code & Header */}
        <div className="flex items-center justify-between mb-4">
          <span className="text-xs font-bold font-mono tracking-wider text-blue-900 bg-blue-50 border border-blue-200/80 px-2.5 py-1 rounded">
            Dept. Code: {department.code}
          </span>
          <span className="text-[11px] text-slate-500 font-medium">
            4-Year B.E. Program
          </span>
        </div>

        <h3 className="font-serif text-lg sm:text-xl font-bold text-slate-900 mb-2 group-hover:text-blue-900 transition-colors">
          {department.name}
        </h3>

        <p className="text-sm text-slate-600 mb-4 line-clamp-3 leading-relaxed">
          {department.shortDescription || department.overview}
        </p>

        {/* Key Department Specifications */}
        <div className="space-y-2 mb-4 text-xs text-slate-600 border-t border-slate-100 pt-3">
          <div className="flex items-start gap-2">
            <Layers className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
            <span>
              <strong>Intake:</strong> {department.intakeStatus}
            </span>
          </div>

          <div className="flex items-start gap-2">
            <BookOpen className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" />
            <span>
              <strong>Key Labs:</strong> {department.laboratories?.slice(0, 2).join(', ')}...
            </span>
          </div>
        </div>

        {/* Department People Collage Preview */}
        {department.peopleCollage && department.peopleCollage.length > 0 && (
          <div className="mb-4 pt-3 border-t border-slate-100">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                <Users className="w-3 h-3 text-amber-600" />
                <span>People Collage</span>
              </span>
              <span className="text-[11px] font-mono text-slate-400">
                {department.peopleCollage.length} Members
              </span>
            </div>

            <div className="flex items-center gap-2">
              {/* Avatar Stack */}
              <div className="flex -space-x-2 overflow-hidden py-1">
                {department.peopleCollage.slice(0, 4).map((person) => (
                  <img
                    key={person.id}
                    src={person.imageUrl}
                    alt={person.name}
                    title={`${person.name} (${person.role})`}
                    className="inline-block h-8 w-8 rounded-full ring-2 ring-white object-cover shadow-2xs hover:scale-110 hover:z-10 transition-transform"
                  />
                ))}
              </div>

              <div className="text-[11px] text-slate-600 leading-tight">
                <span className="font-semibold text-slate-900 block truncate max-w-[150px]">
                  {department.peopleCollage[0]?.name}
                </span>
                <span className="text-[10px] text-slate-500">
                  &amp; {department.peopleCollage.length - 1} faculty &amp; students
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
        <span className="text-xs text-slate-500">VTU Curriculum</span>
        <Link
          to={`/departments/${department.slug}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-900 group-hover:text-blue-700 group-hover:translate-x-0.5 transition-all"
        >
          <span>Explore Department</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </div>
  );
};
