import React from 'react';
import { Link } from 'react-router-dom';
import { useCollegeData } from '../context/CollegeDataContext.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { CampusIllustration } from '../components/common/CampusIllustrations.tsx';
import { 
  Building2, 
  BookOpen, 
  Laptop, 
  Cpu, 
  Wrench, 
  Compass, 
  Coffee, 
  ShieldCheck, 
  Zap,
  Activity,
  Camera,
  ExternalLink 
} from 'lucide-react';

export const Facilities: React.FC = () => {
  const { gallery } = useCollegeData();
  const { isAdmin } = useAuth();

  const publishedGallery = gallery.filter((g) => g.status === 'published' && g.imageUrl?.trim());

  const libraryPhoto =
    publishedGallery.find((g) => g.category === 'Library') ||
    publishedGallery.find((g) => g.id === 'gal-library');

  const labPhoto =
    publishedGallery.find((g) => g.category === 'Laboratories') ||
    publishedGallery.find((g) => g.id === 'gal-lab-cse');

  const mechPhoto = publishedGallery.find((g) => g.id === 'gal-lab-mech');

  const ecePhoto = publishedGallery.find((g) => g.id === 'gal-lab-ece');

  const seminarPhoto =
    publishedGallery.find((g) => g.id === 'gal-seminar-hall') ||
    publishedGallery.find((g) => g.category === 'Events');

  const sportsPhoto =
    publishedGallery.find((g) => g.id === 'gal-sports-ground') ||
    publishedGallery.find((g) => g.category === 'Sports');

  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4 sm:px-8">
      <div className="max-w-6xl mx-auto space-y-12">
        
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-6 border-b border-slate-200 pb-8">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-blue-900">
              Campus Infrastructure
            </span>
            <h1 className="font-serif text-3xl sm:text-5xl font-bold text-slate-900 mt-1">
              Facilities and Campus Environment
            </h1>
            <p className="text-sm sm:text-base text-slate-600 mt-2 max-w-3xl leading-relaxed">
              Situated at K.C.T. Campus, Qamar-ul-Islam Colony, Roza B, Kalaburagi, the institution offers academic classrooms, specialized engineering laboratories, and student support amenities.
            </p>
          </div>

          {isAdmin && (
            <Link
              to="/admin?tab=gallery&action=add-photo"
              className="px-4 py-2.5 bg-[#0B192C] text-white hover:bg-slate-800 rounded-xl text-xs font-semibold flex items-center gap-2 shrink-0 shadow-xs transition-colors"
            >
              <Camera className="w-3.5 h-3.5 text-amber-400" />
              <span>Admin: Add Facility Photos</span>
            </Link>
          )}
        </div>

        {/* Feature 1: Central Library */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs grid grid-cols-1 md:grid-cols-12 group">
          <div className="md:col-span-5 h-64 md:h-auto min-h-[240px] relative bg-slate-950 overflow-hidden">
            {libraryPhoto?.imageUrl ? (
              <img
                src={libraryPhoto.imageUrl}
                alt={libraryPhoto.altText || 'Central Academic Library'}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                onError={(e) => {
                  (e.target as HTMLElement).style.display = 'none';
                }}
              />
            ) : (
              <CampusIllustration variant="library" className="w-full h-full" />
            )}
            <span className="absolute top-3 left-3 px-2 py-0.5 rounded bg-black/75 text-amber-300 font-mono text-[10px] uppercase tracking-wider backdrop-blur-xs">
              Central Library
            </span>
            {isAdmin && (
              <Link
                to="/admin?tab=gallery&action=add-photo&category=Library"
                className="absolute top-3 right-3 px-2.5 py-1 rounded bg-black/80 hover:bg-amber-400 text-amber-300 hover:text-slate-950 text-xs font-semibold border border-amber-400/30 flex items-center gap-1.5 backdrop-blur-xs transition-colors shadow-xs"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Change Image</span>
              </Link>
            )}
          </div>
          <div className="md:col-span-7 p-8 flex flex-col justify-center space-y-4">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-700 bg-amber-50 px-2.5 py-1 rounded border border-amber-200 w-fit">
              Learning Resource Center
            </span>
            <h2 className="font-serif text-2xl font-bold text-slate-900">
              Central Academic Library & Reading Hall
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              The Central Library serves as the intellectual hub of the campus. It maintains an extensive collection of prescribed VTU engineering textbooks, reference manuals, standard codes, journals, and project archives. A quiet study reading hall facilitates concentration and independent research.
            </p>
            <div className="grid grid-cols-2 gap-2 pt-2 text-xs text-slate-700 font-medium">
              <div>· Text & Reference Section</div>
              <div>· Periodical & Journal Stacks</div>
              <div>· VTU Question Bank Archive</div>
              <div>· Digital Reading Stations</div>
            </div>
          </div>
        </div>

        {/* Feature 2: Computing Labs */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs grid grid-cols-1 md:grid-cols-12 group">
          <div className="md:col-span-7 p-8 flex flex-col justify-center space-y-4 order-2 md:order-1">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-900 bg-blue-50 px-2.5 py-1 rounded border border-blue-200 w-fit">
              Computational Infrastructure
            </span>
            <h2 className="font-serif text-2xl font-bold text-slate-900">
              Computing Laboratories & LAN Network
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Equipped with networked computer terminals connected to institutional local area networks with high-speed internet connectivity. Students across disciplines utilize these terminals for programming in C++, Java, Python, database design, and computer-aided drafting (CAD).
            </p>
            <div className="grid grid-cols-2 gap-2 pt-2 text-xs text-slate-700 font-medium">
              <div>· Programming Laboratories</div>
              <div>· Database Simulation Workstations</div>
              <div>· High Speed Campus Network</div>
              <div>· Software Tools for Engineering</div>
            </div>
          </div>
          <div className="md:col-span-5 h-64 md:h-auto min-h-[240px] relative bg-slate-950 overflow-hidden order-1 md:order-2">
            {labPhoto?.imageUrl ? (
              <img
                src={labPhoto.imageUrl}
                alt={labPhoto.altText || 'Computing Laboratories'}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                onError={(e) => {
                  (e.target as HTMLElement).style.display = 'none';
                }}
              />
            ) : (
              <CampusIllustration variant="lab" className="w-full h-full" />
            )}
            <span className="absolute top-3 left-3 px-2 py-0.5 rounded bg-black/75 text-sky-300 font-mono text-[10px] uppercase tracking-wider backdrop-blur-xs">
              Computing Center
            </span>
            {isAdmin && (
              <Link
                to="/admin?tab=gallery&action=add-photo&category=Laboratories"
                className="absolute top-3 right-3 px-2.5 py-1 rounded bg-black/80 hover:bg-amber-400 text-amber-300 hover:text-slate-950 text-xs font-semibold border border-amber-400/30 flex items-center gap-1.5 backdrop-blur-xs transition-colors shadow-xs"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Change Image</span>
              </Link>
            )}
          </div>
        </div>

        {/* Facilities Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          
          {/* Mechanical Workshop */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs flex flex-col justify-between group">
            {mechPhoto?.imageUrl && (
              <div className="h-44 w-full relative bg-slate-950 overflow-hidden">
                <img
                  src={mechPhoto.imageUrl}
                  alt={mechPhoto.altText || 'Mechanical Machine Workshops'}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-black/75 text-amber-300 text-[10px] font-mono uppercase">
                  Mechanical CAD/CAM
                </span>
              </div>
            )}
            <div className="p-6 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-orange-50 border border-orange-200 flex items-center justify-center text-orange-700">
                <Wrench className="w-5 h-5" />
              </div>
              <h3 className="font-serif text-lg font-bold text-slate-900">
                Mechanical Machine Workshops
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Equipped with lathes, shaping machines, fitting benches, and thermal engineering testing rigs to impart hands-on machine craftsmanship and metallurgy insights.
              </p>
            </div>
          </div>

          {/* Electronics & Circuits Labs */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs flex flex-col justify-between group">
            {ecePhoto?.imageUrl && (
              <div className="h-44 w-full relative bg-slate-950 overflow-hidden">
                <img
                  src={ecePhoto.imageUrl}
                  alt={ecePhoto.altText || 'Electronics & Circuits Labs'}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-black/75 text-sky-300 text-[10px] font-mono uppercase">
                  VLSI & Embedded
                </span>
              </div>
            )}
            <div className="p-6 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-700">
                <Cpu className="w-5 h-5" />
              </div>
              <h3 className="font-serif text-lg font-bold text-slate-900">
                Electronics & Circuits Labs
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Provides digital oscilloscopes, microcontrollers, communication experiment boards, and signal generators for embedded system experimentation.
              </p>
            </div>
          </div>

          {/* Civil Surveying */}
          <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-xs space-y-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
              <Compass className="w-5 h-5" />
            </div>
            <h3 className="font-serif text-lg font-bold text-slate-900">
              Civil Material Testing & Survey
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Houses compression testing machines, total stations, theodolites, and environmental water testing instruments for structural and soil analysis.
            </p>
          </div>

          {/* Auditorium & Seminar Hall */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs flex flex-col justify-between group">
            {seminarPhoto?.imageUrl && (
              <div className="h-44 w-full relative bg-slate-950 overflow-hidden">
                <img
                  src={seminarPhoto.imageUrl}
                  alt={seminarPhoto.altText || 'Auditorium & Seminar Hall'}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-black/75 text-purple-300 text-[10px] font-mono uppercase">
                  Auditorium
                </span>
              </div>
            )}
            <div className="p-6 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-purple-50 border border-purple-200 flex items-center justify-center text-purple-700">
                <Building2 className="w-5 h-5" />
              </div>
              <h3 className="font-serif text-lg font-bold text-slate-900">
                Auditorium & Seminar Hall
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                A tiered venue equipped with acoustic sound reinforcement and digital projection for conferences, technical symposia, and orientation assemblies.
              </p>
            </div>
          </div>

          {/* Sports Ground */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs flex flex-col justify-between group">
            {sportsPhoto?.imageUrl && (
              <div className="h-44 w-full relative bg-slate-950 overflow-hidden">
                <img
                  src={sportsPhoto.imageUrl}
                  alt={sportsPhoto.altText || 'Sports & Recreational Amenities'}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-black/75 text-rose-300 text-[10px] font-mono uppercase">
                  Sports Complex
                </span>
              </div>
            )}
            <div className="p-6 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-700">
                <Activity className="w-5 h-5" />
              </div>
              <h3 className="font-serif text-lg font-bold text-slate-900">
                Sports & Recreational Amenities
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Outdoor playing areas and indoor recreational facilities for badminton, table tennis, and chess, promoting physical health and team camaraderie.
              </p>
            </div>
          </div>

          {/* Campus Utilities */}
          <div className="p-6 bg-white rounded-2xl border border-slate-200 shadow-xs space-y-3">
            <div className="w-10 h-10 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-700">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h3 className="font-serif text-lg font-bold text-slate-900">
              Campus Security & Utilities
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Equipped with round-the-clock campus security, continuous backup power generators, clean RO drinking water points, and student dining spaces.
            </p>
          </div>

        </div>

      </div>
    </div>
  );
};
