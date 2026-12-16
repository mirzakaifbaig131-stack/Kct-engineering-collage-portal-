import React from 'react';
import { 
  FileCheck2, 
  ShieldAlert, 
  Users2, 
  ExternalLink, 
  Phone, 
  Mail, 
  Building2,
  FileText 
} from 'lucide-react';

export const Disclosures: React.FC = () => {
  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4 sm:px-8">
      <div className="max-w-5xl mx-auto space-y-10">
        
        {/* Header */}
        <div className="border-b border-slate-200 pb-8">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-blue-900 mb-1">
            <FileCheck2 className="w-4 h-4" />
            <span>Statutory Compliance</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-5xl font-bold text-slate-900 mt-1">
            Mandatory Disclosures
          </h1>
          <p className="text-sm sm:text-base text-slate-600 mt-2 max-w-3xl leading-relaxed">
            Statutory records, anti-ragging measures, internal complaints committee details, and Right to Information (RTI) parameters published in accordance with AICTE and VTU regulatory guidelines.
          </p>
        </div>

        {/* Anti-Ragging Mandate */}
        <div className="bg-white rounded-2xl border border-red-200 p-8 shadow-xs space-y-4">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-red-700">
            <ShieldAlert className="w-4 h-4 text-red-600" />
            <span>Zero Tolerance Policy</span>
          </div>
          <h2 className="font-serif text-2xl font-bold text-slate-900">
            Anti-Ragging Committee and Squad
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            Ragging in any form is strictly prohibited within the campus premises and student hostels, pursuant to the directives of the Hon’ble Supreme Court of India and AICTE regulations. Severe disciplinary actions, including rustication and filing of First Information Reports (FIR) with law enforcement agencies, will be initiated against any student indulging in ragging.
          </p>
          <div className="p-4 bg-red-50/60 rounded-xl border border-red-200 text-xs text-red-950 space-y-1">
            <p className="font-semibold">National Anti-Ragging Helpline (Toll Free): 1800-180-5522</p>
            <p>Institutional Contact for Anti-Ragging Matters: Office of the Principal (08472-258022)</p>
          </div>
        </div>

        {/* Grievance Redressal & Internal Complaints */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-3">
            <h3 className="font-serif text-lg font-bold text-slate-900 flex items-center gap-2">
              <Users2 className="w-4 h-4 text-blue-900" />
              <span>Grievance Redressal Cell</span>
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Provides a confidential platform for students, parents, and staff members to register academic or administrative grievances. Submissions are reviewed by the appointed ombudsman committee.
            </p>
            <div className="pt-2 text-[11px] text-slate-500">
              Committee list & grievance portal link to be confirmed by the college.
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-3">
            <h3 className="font-serif text-lg font-bold text-slate-900 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-emerald-800" />
              <span>Internal Complaints Committee (ICC)</span>
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Formed under the Sexual Harassment of Women at Workplace (Prevention, Prohibition and Redressal) Act, 2013, ensuring a secure, supportive, and dignified environment for all female students and faculty.
            </p>
            <div className="pt-2 text-[11px] text-slate-500">
              Presiding officer contact details maintained at the administrative office.
            </div>
          </div>
        </div>

        {/* AICTE & VTU Approval Documents Note */}
        <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-xs space-y-4">
          <h2 className="font-serif text-2xl font-bold text-slate-900 flex items-center gap-2">
            <FileText className="w-5 h-5 text-blue-900" />
            <span>AICTE Extension of Approval (EoA) & VTU Affiliation</span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            Institutional approval letters issued by the All India Council for Technical Education and continuation of affiliation orders from Visvesvaraya Technological University (VTU) are maintained in the college records.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs pt-2">
            <a
              href="https://www.aicte-india.org"
              target="_blank"
              rel="noopener noreferrer"
              className="p-4 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 transition-colors flex items-center justify-between"
            >
              <span>AICTE Official Accreditation & Approvals Portal</span>
              <ExternalLink className="w-4 h-4 text-slate-500" />
            </a>

            <a
              href="https://vtu.ac.in"
              target="_blank"
              rel="noopener noreferrer"
              className="p-4 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 transition-colors flex items-center justify-between"
            >
              <span>VTU Belagavi Affiliated Institutes Registry</span>
              <ExternalLink className="w-4 h-4 text-slate-500" />
            </a>
          </div>
        </div>

      </div>
    </div>
  );
};
