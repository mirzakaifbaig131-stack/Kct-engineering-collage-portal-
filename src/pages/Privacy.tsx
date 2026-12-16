import React from 'react';
import { ShieldCheck, Lock, Eye, FileText } from 'lucide-react';

export const Privacy: React.FC = () => {
  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4 sm:px-8">
      <div className="max-w-4xl mx-auto space-y-8">
        
        {/* Header */}
        <div className="border-b border-slate-200 pb-8">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-blue-900 mb-1">
            <ShieldCheck className="w-4 h-4" />
            <span>Institutional Policies</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-slate-900 mt-1">
            Website Privacy Policy
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-2">
            Last Updated: March 2026 · K.C.T. Engineering College, Kalaburagi
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-xs space-y-6 text-xs sm:text-sm text-slate-700 leading-relaxed">
          <section className="space-y-2">
            <h2 className="font-serif text-lg font-bold text-slate-900">1. Overview</h2>
            <p>
              K.C.T. Engineering College, Kalaburagi ("the College", "we", "us") values the privacy of prospective candidates, enrolled students, guardians, alumni, and website visitors. This privacy statement explains how we collect, process, and safeguard information submitted through our official web portal.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-serif text-lg font-bold text-slate-900">2. Collection of Information</h2>
            <p>
              When visitors submit inquiry forms, we may collect personal details including full name, email address, telephone contact number, and the specific query. This information is utilized solely for academic correspondence and institutional admission guidance. We do not sell, rent, or trade visitor data to commercial advertising brokers.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-serif text-lg font-bold text-slate-900">3. Administrative Security</h2>
            <p>
              Access to administrative content management functions is strictly restricted to pre-authorized collegiate officers through secure multi-factor authentication protocols. Public documents, circulars, and notifications published on the website are reviewed prior to publication.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-serif text-lg font-bold text-slate-900">4. Third-Party Links & Statutory Portals</h2>
            <p>
              Our web pages contain links to government regulatory portals (e.g. Visvesvaraya Technological University - vtu.ac.in, All India Council for Technical Education - aicte-india.org, and Karnataka Examinations Authority - cetonline.karnataka.gov.in). We are not responsible for the privacy practices or data policies of external statutory domains.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-serif text-lg font-bold text-slate-900">5. Contact Information</h2>
            <p>
              For questions concerning this privacy policy or to update contact records, please write to:
            </p>
            <p className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 font-mono text-xs">
              Principal, K.C.T. Engineering College<br />
              K.C.T. Campus, Qamar-ul-Islam Colony, Roza B, Kalaburagi, Karnataka 585104<br />
              Email: principal@kctengineering.edu.in · Phone: 08472-258022
            </p>
          </section>
        </div>

      </div>
    </div>
  );
};
