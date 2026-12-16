import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import type { DepartmentInfo, DepartmentPerson, DepartmentPersonCategory } from '../../types/index.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { 
  Users, 
  Sparkles, 
  GraduationCap, 
  ExternalLink, 
  X, 
  PlusCircle, 
  Award, 
  BookOpen, 
  Briefcase,
  ChevronRight,
  Maximize2
} from 'lucide-react';

interface DepartmentPeopleCollageProps {
  department: DepartmentInfo;
}

export const DepartmentPeopleCollage: React.FC<DepartmentPeopleCollageProps> = ({ department }) => {
  const { isAdmin } = useAuth();
  const people = department.peopleCollage || [];
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [activeModalPerson, setActiveModalPerson] = useState<DepartmentPerson | null>(null);

  // Category counts
  const facultyCount = people.filter((p) => p.category === 'Faculty').length;
  const studentCount = people.filter((p) => p.category === 'Student Team').length;
  const staffCount = people.filter((p) => p.category === 'Technical Staff').length;
  const researcherCount = people.filter((p) => p.category === 'Researcher').length;

  const filteredPeople = selectedCategory === 'all' 
    ? people 
    : people.filter((p) => p.category === selectedCategory);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-6">
      {/* Header with Title and Admin Manage Link */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-900 mb-1">
            <Users className="w-4 h-4 text-amber-600" />
            <span>Faculty & Student Community</span>
          </div>
          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-slate-900">
            People of {department.code}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-2xl">
            Meet the professors, research mentors, lab superintendents, and undergraduate innovation cohorts driving technical craftsmanship in {department.name}.
          </p>
        </div>

        {isAdmin && (
          <Link
            to={`/admin?tab=departments`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-200 rounded-lg text-xs font-semibold shrink-0 transition-colors"
          >
            <PlusCircle className="w-3.5 h-3.5 text-blue-700" />
            <span>Manage People Collage</span>
          </Link>
        )}
      </div>

      {/* Filter Tabs (Interactive Segmented Control compliant with design constitution) */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setSelectedCategory('all')}
          className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
            selectedCategory === 'all'
              ? 'bg-blue-900 text-white shadow-xs'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          All People ({people.length})
        </button>

        {facultyCount > 0 && (
          <button
            type="button"
            onClick={() => setSelectedCategory('Faculty')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
              selectedCategory === 'Faculty'
                ? 'bg-blue-900 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Faculty & Mentors ({facultyCount})
          </button>
        )}

        {studentCount > 0 && (
          <button
            type="button"
            onClick={() => setSelectedCategory('Student Team')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
              selectedCategory === 'Student Team'
                ? 'bg-blue-900 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Student Innovation Teams ({studentCount})
          </button>
        )}

        {staffCount > 0 && (
          <button
            type="button"
            onClick={() => setSelectedCategory('Technical Staff')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
              selectedCategory === 'Technical Staff'
                ? 'bg-blue-900 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Technical & Lab Staff ({staffCount})
          </button>
        )}

        {researcherCount > 0 && (
          <button
            type="button"
            onClick={() => setSelectedCategory('Researcher')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
              selectedCategory === 'Researcher'
                ? 'bg-blue-900 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Researchers ({researcherCount})
          </button>
        )}
      </div>

      {/* Collage Mosaic Grid */}
      {filteredPeople.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredPeople.map((person, index) => {
            const isFeatured = person.isLead || index === 0;

            return (
              <div
                key={person.id}
                onClick={() => setActiveModalPerson(person)}
                className={`group cursor-pointer rounded-xl border border-slate-200 overflow-hidden bg-white shadow-2xs hover:shadow-md hover:border-blue-300 transition-all flex flex-col justify-between ${
                  isFeatured ? 'sm:col-span-2 lg:col-span-2 bg-gradient-to-br from-slate-50 via-white to-blue-50/30' : ''
                }`}
              >
                <div>
                  {/* Photo Container */}
                  <div className={`relative overflow-hidden bg-slate-100 ${isFeatured ? 'aspect-16/9 sm:aspect-21/9' : 'aspect-4/3'}`}>
                    <img
                      src={person.imageUrl}
                      alt={person.name}
                      className="w-full h-full object-cover object-center group-hover:scale-103 transition-transform duration-300"
                      loading="lazy"
                    />

                    {/* Gradient Overlay for Text Readability */}
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent opacity-90 group-hover:opacity-100 transition-opacity" />

                    {/* Quick Category Indicator */}
                    <div className="absolute top-3 left-3 flex items-center gap-1.5">
                      <span className="text-[11px] font-semibold tracking-wide text-white bg-slate-900/80 backdrop-blur-xs px-2.5 py-1 rounded">
                        {person.category}
                      </span>
                      {person.badge && (
                        <span className="text-[10px] font-mono font-medium text-amber-300 bg-black/60 backdrop-blur-xs px-2 py-0.5 rounded">
                          {person.badge}
                        </span>
                      )}
                    </div>

                    {/* Expand icon on hover */}
                    <div className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity bg-black/60 text-white p-1.5 rounded-md backdrop-blur-xs">
                      <Maximize2 className="w-3.5 h-3.5" />
                    </div>

                    {/* Bottom overlay info */}
                    <div className="absolute bottom-3 left-3 right-3 text-white">
                      <h3 className="font-serif text-base sm:text-lg font-bold drop-shadow-xs line-clamp-1">
                        {person.name}
                      </h3>
                      <p className="text-xs text-slate-200 line-clamp-1">
                        {person.role}
                      </p>
                    </div>
                  </div>

                  {/* Body Content */}
                  <div className="p-4 space-y-2.5">
                    {person.specialization && (
                      <div className="text-xs text-blue-900 font-medium flex items-center gap-1.5">
                        <Briefcase className="w-3.5 h-3.5 shrink-0 text-amber-600" />
                        <span className="line-clamp-1">{person.specialization}</span>
                      </div>
                    )}

                    {person.bio && (
                      <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                        {person.bio}
                      </p>
                    )}
                  </div>
                </div>

                {/* Footer Link */}
                <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-[11px]">
                  <span className="text-slate-500 font-mono">
                    {department.code} Community
                  </span>
                  <span className="font-semibold text-blue-900 group-hover:text-blue-700 flex items-center gap-1">
                    <span>View Profile</span>
                    <ChevronRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="py-12 px-4 text-center rounded-xl bg-slate-50 border border-dashed border-slate-200">
          <Users className="w-8 h-8 text-slate-400 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-800">No people listed in this category</p>
          <p className="text-xs text-slate-500 mt-1">Select another filter or manage department community in the admin console.</p>
        </div>
      )}

      {/* Lightbox / Person Inspect Modal */}
      {activeModalPerson && (
        <div 
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setActiveModalPerson(null)}
        >
          <div 
            className="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-200 relative animate-in fade-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Close Button */}
            <button
              type="button"
              onClick={() => setActiveModalPerson(null)}
              className="absolute top-4 right-4 z-10 p-2 rounded-full bg-black/60 hover:bg-black/80 text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Modal Image */}
            <div className="relative aspect-16/10 bg-slate-900 overflow-hidden">
              <img
                src={activeModalPerson.imageUrl}
                alt={activeModalPerson.name}
                className="w-full h-full object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/20 to-transparent" />
              
              <div className="absolute bottom-4 left-5 right-5 text-white">
                <div className="flex items-center gap-2 mb-1 text-xs">
                  <span className="font-semibold px-2 py-0.5 bg-blue-900/90 rounded text-[11px]">
                    {activeModalPerson.category}
                  </span>
                  {activeModalPerson.badge && (
                    <span className="text-amber-300 font-mono text-[11px]">
                      {activeModalPerson.badge}
                    </span>
                  )}
                </div>
                <h3 className="font-serif text-2xl font-bold">
                  {activeModalPerson.name}
                </h3>
                <p className="text-xs text-slate-200 mt-0.5">
                  {activeModalPerson.role} · {department.name}
                </p>
              </div>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-4">
              {activeModalPerson.specialization && (
                <div className="p-3 bg-blue-50/70 border border-blue-100 rounded-lg">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-blue-900 block mb-0.5">
                    Field of Focus / Specialization
                  </span>
                  <p className="text-xs font-medium text-slate-800">
                    {activeModalPerson.specialization}
                  </p>
                </div>
              )}

              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                  Profile & Academic Contributions
                </span>
                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                  {activeModalPerson.bio || 'Active member of the departmental community engaged in curriculum delivery, student project supervision, and institutional development.'}
                </p>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span>Department: {department.code}</span>
                <button
                  type="button"
                  onClick={() => setActiveModalPerson(null)}
                  className="px-4 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
