import React, { useMemo, useRef, useState } from 'react';
import type { Student } from '../../types/index.ts';
import { parseStudentRosterCsv } from '../../utils/teacherPreferences.ts';
import {
  Upload,
  Download,
  X,
  CheckCircle2,
  AlertTriangle,
  Users,
  FileSpreadsheet
} from 'lucide-react';

interface BulkStudentImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingStudents: Student[];
  defaultDepartmentCode?: string;
  defaultSemester?: number;
  defaultSection?: string;
  onImportStudents: (newStudents: Student[]) => void;
}

const SAMPLE_CSV = [
  'USN,Name,Department,Semester,Section,RollNumber,Email,Phone,PIN',
  '3KC23CS061,Amina Begum,CSE,5,A,61,amina@kct.edu.in,9845011223,1234',
  '3KC23CS062,Rohan Kulkarni,CSE,5,A,62,rohan@kct.edu.in,9845011224,2345',
  '3KC23CS063,Syed Ayaan,CSE,5,A,63,ayaan@kct.edu.in,9845011225,3456'
].join('\n');

export const BulkStudentImportModal: React.FC<BulkStudentImportModalProps> = ({
  isOpen,
  onClose,
  existingStudents,
  defaultDepartmentCode = 'CSE',
  defaultSemester = 5,
  defaultSection = 'A',
  onImportStudents
}) => {
  const [dept, setDept] = useState(defaultDepartmentCode === 'ALL' ? 'CSE' : defaultDepartmentCode);
  const [semester, setSemester] = useState(defaultSemester > 0 ? defaultSemester : 5);
  const [section, setSection] = useState(defaultSection || 'A');
  const [csvText, setCsvText] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const parsed = useMemo(() => {
    return parseStudentRosterCsv(csvText, existingStudents, {
      departmentCode: dept,
      semester,
      section
    });
  }, [csvText, existingStudents, dept, semester, section]);

  if (!isOpen) return null;

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCsvText(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleDownloadSample = () => {
    const blob = new Blob([SAMPLE_CSV], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `KCT_Students_Template_${dept}_Sem${semester}_Sec${section}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleConfirmImport = () => {
    if (parsed.validStudents.length === 0) return;
    onImportStudents(parsed.validStudents);
    setCsvText('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-[#0B192C] text-amber-400">
              <FileSpreadsheet className="w-5 h-5" />
            </span>
            <div>
              <h3 className="font-serif text-base font-bold text-slate-900">
                Bulk Import Students (CSV / Excel Paste)
              </h3>
              <p className="text-xs text-slate-500">
                Upload a `.csv` file or paste rows directly from Excel (`USN, Name` is enough).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded text-slate-400 hover:text-slate-600"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Default class for compact 2-column CSVs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Default Department</label>
            <select
              value={dept}
              onChange={(e) => setDept(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-medium"
            >
              <option value="CSE">CSE</option>
              <option value="ECE">ECE</option>
              <option value="ME">ME</option>
              <option value="CE">CE</option>
              <option value="ASH">ASH</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Default Semester</label>
            <select
              value={semester}
              onChange={(e) => setSemester(Number(e.target.value))}
              className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-medium"
            >
              {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                <option key={s} value={s}>Semester {s}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Default Section</label>
            <select
              value={section}
              onChange={(e) => setSection(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-medium"
            >
              <option value="A">Section A</option>
              <option value="B">Section B</option>
              <option value="C">Section C</option>
            </select>
          </div>
        </div>

        {/* Upload / Sample buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.txt"
              onChange={handleFileSelected}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-3.5 py-2 bg-[#0B192C] hover:bg-slate-800 text-white font-semibold rounded-lg inline-flex items-center gap-1.5"
            >
              <Upload className="w-3.5 h-3.5 text-amber-400" />
              <span>Choose CSV File</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadSample}
              className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-lg inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Template</span>
            </button>
          </div>
          {csvText && (
            <button
              type="button"
              onClick={() => setCsvText('')}
              className="text-xs text-slate-500 hover:text-slate-800 underline"
            >
              Clear Input
            </button>
          )}
        </div>

        {/* Paste area */}
        <div className="space-y-1.5 text-xs">
          <label className="block font-bold text-slate-700">
            Paste Student Rows (USN, Name[, Department, Semester, Section, Roll, Email, Phone, PIN])
          </label>
          <textarea
            rows={6}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder={'3KC23CS061, Amina Begum\n3KC23CS062, Rohan Kulkarni\n3KC23CS063, Syed Ayaan'}
            className="w-full p-3 bg-slate-50 border border-slate-300 rounded-xl font-mono text-xs focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-blue-900"
          />
        </div>

        {/* Live Validation Summary */}
        {csvText.trim().length > 0 && (
          <div className="space-y-2.5 text-xs">
            <div className="grid grid-cols-3 gap-2.5">
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900">
                <span className="text-[10px] font-semibold uppercase block">Ready to Import</span>
                <strong className="font-mono text-lg">{parsed.validStudents.length}</strong>
              </div>
              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900">
                <span className="text-[10px] font-semibold uppercase block">Duplicates Skipped</span>
                <strong className="font-mono text-lg">{parsed.duplicateUsns.length}</strong>
              </div>
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900">
                <span className="text-[10px] font-semibold uppercase block">Invalid Rows</span>
                <strong className="font-mono text-lg">{parsed.invalidRows.length}</strong>
              </div>
            </div>

            {parsed.invalidRows.length > 0 && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-[11px] space-y-1 max-h-28 overflow-y-auto">
                <div className="font-bold flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                  <span>Rows skipped due to errors:</span>
                </div>
                {parsed.invalidRows.slice(0, 6).map((err) => (
                  <p key={err.line} className="font-mono">
                    Line {err.line}: {err.reason}
                  </p>
                ))}
              </div>
            )}

            {parsed.validStudents.length > 0 && (
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] space-y-1 max-h-32 overflow-y-auto">
                <div className="font-bold text-slate-700 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Preview (first {Math.min(5, parsed.validStudents.length)} students):</span>
                </div>
                {parsed.validStudents.slice(0, 5).map((st) => (
                  <div key={st.usn} className="flex items-center justify-between font-mono text-slate-700">
                    <span>{st.usn} · {st.name}</span>
                    <span className="text-slate-500">{st.departmentCode} Sem {st.semester} Sec {st.section}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={parsed.validStudents.length === 0}
            onClick={handleConfirmImport}
            className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-300 text-white text-xs font-bold rounded-lg inline-flex items-center gap-1.5"
          >
            <Users className="w-3.5 h-3.5" />
            <span>Import {parsed.validStudents.length} Student{parsed.validStudents.length === 1 ? '' : 's'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
