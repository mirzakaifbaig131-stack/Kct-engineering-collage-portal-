import React, { useState, useEffect, useMemo } from 'react';
import { VtuResultsService } from '../../services/vtuResultsService.ts';
import {
  SAMPLE_VTU_IMPORT_CSV,
  calculateVtuSgpa,
  evaluateVtuSubject,
  parseVtuResultsCsv
} from '../../utils/vtu.ts';
import { formatUsn, validateUsn } from '../../utils/attendance.ts';
import type { VtuResultRecord, VtuScheme } from '../../types/index.ts';
import {
  Award,
  Upload,
  Plus,
  Trash2,
  Search,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  Save,
  ExternalLink
} from 'lucide-react';

interface VtuResultsManagementProps {
  currentUserEmail?: string | null;
  triggerSuccess: (msg: string) => void;
  triggerError: (msg: string) => void;
}

export const VtuResultsManagement: React.FC<VtuResultsManagementProps> = ({
  currentUserEmail,
  triggerSuccess,
  triggerError
}) => {
  const [records, setRecords] = useState<VtuResultRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [activePanel, setActivePanel] = useState<'list' | 'csv' | 'single'>('list');

  // Bulk CSV import state
  const [csvText, setCsvText] = useState('');
  const [csvSession, setCsvSession] = useState('Dec 2024 / Jan 2025');
  const [csvScheme, setCsvScheme] = useState<VtuScheme>('2022');
  const [csvErrors, setCsvErrors] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  // Single student form state
  const [singleForm, setSingleForm] = useState({
    usn: '',
    studentName: '',
    departmentCode: 'CSE',
    semester: 5,
    examSession: 'Dec 2024 / Jan 2025',
    scheme: '2022' as VtuScheme,
    subjects: [
      { subjectCode: 'BCS501', subjectName: 'Software Engineering', internalMarks: 44, externalMarks: 39, credits: 3 },
      { subjectCode: 'BCS502', subjectName: 'Computer Networks', internalMarks: 42, externalMarks: 37, credits: 4 }
    ]
  });

  const loadRecords = async () => {
    setLoading(true);
    const list = await VtuResultsService.fetchAllResults();
    setRecords(list);
    setLoading(false);
  };

  useEffect(() => {
    void loadRecords();
  }, []);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return records;
    return records.filter(
      (r) =>
        r.usn.toLowerCase().includes(q) ||
        r.studentName.toLowerCase().includes(q) ||
        r.departmentCode.toLowerCase().includes(q) ||
        r.examSession.toLowerCase().includes(q)
    );
  }, [records, searchQuery]);

  const handleCsvFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setCsvText(String(reader.result || ''));
      setCsvErrors([]);
    };
    reader.readAsText(file);
  };

  const handleImportCsv = async () => {
    setCsvErrors([]);
    const { records: parsed, errors } = parseVtuResultsCsv(csvText, {
      examSession: csvSession.trim() || 'VTU Semester Exam',
      scheme: csvScheme,
      publishedBy: currentUserEmail || 'K.C.T. Examination Cell',
      sourceNote: 'Published by K.C.T. Examination Cell via Official VTU CSV Sheet'
    });

    if (errors.length > 0) {
      setCsvErrors(errors);
      if (parsed.length === 0) {
        triggerError('CSV validation failed. Please review the row errors below.');
        return;
      }
    }

    if (parsed.length === 0) {
      triggerError('No valid student rows found in CSV.');
      return;
    }

    setIsSaving(true);
    try {
      const count = await VtuResultsService.saveBulkResults(parsed);
      await loadRecords();
      triggerSuccess(`Published ${count} student semester result record${count === 1 ? '' : 's'} to Firestore.`);
      setActivePanel('list');
    } catch (err: any) {
      triggerError(err?.message || 'Failed to save imported VTU results.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveSingle = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUsn = formatUsn(singleForm.usn);
    if (!validateUsn(cleanUsn)) {
      triggerError('Enter a valid University Seat Number (e.g. 3KC22CS001).');
      return;
    }
    if (!singleForm.studentName.trim()) {
      triggerError('Student name is required.');
      return;
    }

    const evaluatedSubjects = singleForm.subjects
      .filter((s) => s.subjectCode.trim() && s.subjectName.trim())
      .map((s) => evaluateVtuSubject(s));

    if (evaluatedSubjects.length === 0) {
      triggerError('Add at least one subject with code and title.');
      return;
    }

    const metrics = calculateVtuSgpa(evaluatedSubjects, singleForm.scheme);
    const now = new Date().toISOString();
    const slugSession = singleForm.examSession.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const record: VtuResultRecord = {
      id: `vtu-${cleanUsn.toLowerCase()}-sem${singleForm.semester}-${slugSession || 'exam'}`,
      usn: cleanUsn,
      studentName: singleForm.studentName.trim(),
      departmentCode: singleForm.departmentCode.toUpperCase(),
      semester: Number(singleForm.semester),
      examSession: singleForm.examSession.trim() || 'VTU Exam',
      scheme: singleForm.scheme,
      subjects: evaluatedSubjects,
      totalCredits: metrics.totalCredits,
      earnedCredits: metrics.earnedCredits,
      sgpa: metrics.sgpa,
      percentage: metrics.percentage,
      resultClass: metrics.resultClass,
      status: 'published',
      sourceNote: 'Published by K.C.T. Examination Cell',
      publishedBy: currentUserEmail || 'K.C.T. Examination Cell',
      publishedAt: now,
      updatedAt: now
    };

    setIsSaving(true);
    try {
      await VtuResultsService.saveResult(record);
      await loadRecords();
      triggerSuccess(`Published Semester ${record.semester} result for ${record.usn} (SGPA ${record.sgpa}).`);
      setActivePanel('list');
    } catch (err: any) {
      triggerError(err?.message || 'Unable to save result record.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (rec: VtuResultRecord) => {
    try {
      await VtuResultsService.deleteResult(rec.id);
      await loadRecords();
      triggerSuccess(`Removed Semester ${rec.semester} record for ${rec.usn}.`);
    } catch (err: any) {
      triggerError(err?.message || 'Failed to delete record.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 className="font-serif text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Award className="w-6 h-6 text-amber-600" />
            <span>VTU Results &amp; Examination Cell Publisher</span>
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Upload official VTU result sheets (CSV) or publish semester marks cards directly to Firebase Firestore so students can inspect them via USN login.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => setActivePanel('list')}
            className={`px-3.5 py-2 rounded-lg font-semibold ${
              activePanel === 'list' ? 'bg-[#0B192C] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Published ({records.length})
          </button>
          <button
            type="button"
            onClick={() => setActivePanel('csv')}
            className={`px-3.5 py-2 rounded-lg font-semibold inline-flex items-center gap-1.5 ${
              activePanel === 'csv' ? 'bg-[#0B192C] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Bulk CSV Upload</span>
          </button>
          <button
            type="button"
            onClick={() => setActivePanel('single')}
            className={`px-3.5 py-2 rounded-lg font-semibold inline-flex items-center gap-1.5 ${
              activePanel === 'single' ? 'bg-[#0B192C] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Single Result</span>
          </button>
        </div>
      </div>

      {/* PANEL 1: PUBLISHED RESULTS LIST */}
      {activePanel === 'list' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by USN, student name, department..."
                className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-xl text-xs focus:outline-none focus:ring-1 focus:ring-blue-900"
              />
            </div>

            <a
              href="https://results.vtu.ac.in/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-semibold text-blue-950 hover:text-amber-700 inline-flex items-center gap-1.5"
            >
              <span>Open Official VTU Results Portal</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          {loading ? (
            <div className="p-8 bg-white rounded-xl border border-slate-200 text-center text-xs text-slate-500">
              Loading result records...
            </div>
          ) : filteredRecords.length > 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                  <tr>
                    <th className="py-3 px-4 font-mono">USN</th>
                    <th className="py-3 px-4">Student</th>
                    <th className="py-3 px-4">Class / Session</th>
                    <th className="py-3 px-4 text-center">Subjects</th>
                    <th className="py-3 px-4 text-center">SGPA</th>
                    <th className="py-3 px-4">Class Awarded</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRecords.map((rec) => (
                    <tr key={rec.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono font-bold text-blue-950">{rec.usn}</td>
                      <td className="py-3 px-4 font-semibold text-slate-900">{rec.studentName}</td>
                      <td className="py-3 px-4 text-slate-600">
                        {rec.departmentCode} Sem {rec.semester} · {rec.examSession}
                      </td>
                      <td className="py-3 px-4 text-center font-mono">{rec.subjects.length}</td>
                      <td className="py-3 px-4 text-center font-mono font-bold text-emerald-800">
                        {rec.sgpa.toFixed(2)} ({rec.percentage}%)
                      </td>
                      <td className="py-3 px-4 text-slate-700">{rec.resultClass}</td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleDelete(rec)}
                          className="p-1.5 text-slate-400 hover:text-rose-600"
                          title="Delete result record"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-8 bg-white rounded-xl border border-slate-200 text-center text-xs text-slate-500">
              No VTU result records match your search.
            </div>
          )}
        </div>
      )}

      {/* PANEL 2: BULK CSV UPLOAD */}
      {activePanel === 'csv' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-serif text-base font-bold text-slate-900 flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-amber-600" />
                <span>Bulk Import Official VTU Result Sheet (CSV)</span>
              </h3>
              <p className="text-slate-500 mt-0.5">
                Columns: <span className="font-mono text-slate-700">USN,StudentName,Department,Semester,SubjectCode,SubjectName,CIE,SEE,Credits</span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setCsvText(SAMPLE_VTU_IMPORT_CSV);
                setCsvErrors([]);
              }}
              className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg font-semibold"
            >
              Load Sample CSV Template
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Exam Session</label>
              <input
                type="text"
                value={csvSession}
                onChange={(e) => setCsvSession(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">VTU Scheme</label>
              <select
                value={csvScheme}
                onChange={(e) => setCsvScheme(e.target.value as VtuScheme)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl"
              >
                <option value="2022">2022 CBCS Scheme</option>
                <option value="2021">2021 CBCS Scheme</option>
                <option value="2018">2018 CBCS Scheme</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Upload .csv File</label>
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={handleCsvFileUpload}
                className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-xl text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Paste CSV Data</label>
            <textarea
              rows={8}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder={SAMPLE_VTU_IMPORT_CSV}
              className="w-full p-3 bg-slate-50 border border-slate-300 rounded-xl font-mono text-[11px] focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-900"
            />
          </div>

          {csvErrors.length > 0 && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 space-y-1">
              <div className="flex items-center gap-1.5 font-bold">
                <AlertCircle className="w-4 h-4 text-rose-600" />
                <span>CSV Validation Warnings ({csvErrors.length})</span>
              </div>
              <ul className="list-disc pl-5 space-y-0.5">
                {csvErrors.slice(0, 6).map((err, idx) => (
                  <li key={idx}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          <button
            type="button"
            disabled={isSaving || !csvText.trim()}
            onClick={handleImportCsv}
            className="px-5 py-2.5 bg-[#0B192C] hover:bg-slate-800 disabled:bg-slate-400 text-white font-semibold rounded-xl inline-flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 text-amber-400" />
            <span>{isSaving ? 'Publishing to Firestore...' : 'Validate & Publish Results'}</span>
          </button>
        </div>
      )}

      {/* PANEL 3: ADD SINGLE STUDENT SEMESTER RESULT */}
      {activePanel === 'single' && (
        <form onSubmit={handleSaveSingle} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5 text-xs">
          <h3 className="font-serif text-base font-bold text-slate-900">
            Publish Single Student Semester Result
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Student USN *</label>
              <input
                type="text"
                required
                value={singleForm.usn}
                onChange={(e) => setSingleForm((p) => ({ ...p, usn: e.target.value.toUpperCase() }))}
                placeholder="3KC22CS001"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-mono font-bold uppercase"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Student Full Name *</label>
              <input
                type="text"
                required
                value={singleForm.studentName}
                onChange={(e) => setSingleForm((p) => ({ ...p, studentName: e.target.value }))}
                placeholder="Syed Mohammed Zaid"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Department</label>
              <select
                value={singleForm.departmentCode}
                onChange={(e) => setSingleForm((p) => ({ ...p, departmentCode: e.target.value }))}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl"
              >
                <option value="CSE">CSE</option>
                <option value="ECE">ECE</option>
                <option value="ME">ME</option>
                <option value="CE">CE</option>
                <option value="ASH">ASH</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Semester</label>
              <select
                value={singleForm.semester}
                onChange={(e) => setSingleForm((p) => ({ ...p, semester: Number(e.target.value) }))}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                  <option key={s} value={s}>Semester {s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Exam Session</label>
              <input
                type="text"
                value={singleForm.examSession}
                onChange={(e) => setSingleForm((p) => ({ ...p, examSession: e.target.value }))}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">VTU Scheme</label>
              <select
                value={singleForm.scheme}
                onChange={(e) => setSingleForm((p) => ({ ...p, scheme: e.target.value as VtuScheme }))}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl"
              >
                <option value="2022">2022 Scheme</option>
                <option value="2021">2021 Scheme</option>
                <option value="2018">2018 Scheme</option>
              </select>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-800">Subjects &amp; Marks (Auto-Computes Grade &amp; SGPA)</span>
              <button
                type="button"
                onClick={() =>
                  setSingleForm((p) => ({
                    ...p,
                    subjects: [
                      ...p.subjects,
                      { subjectCode: '', subjectName: '', internalMarks: 40, externalMarks: 35, credits: 3 }
                    ]
                  }))
                }
                className="text-blue-950 font-semibold hover:underline inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Subject</span>
              </button>
            </div>

            {singleForm.subjects.map((sub, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <input
                  type="text"
                  placeholder="Code"
                  value={sub.subjectCode}
                  onChange={(e) =>
                    setSingleForm((p) => ({
                      ...p,
                      subjects: p.subjects.map((item, i) =>
                        i === idx ? { ...item, subjectCode: e.target.value.toUpperCase() } : item
                      )
                    }))
                  }
                  className="col-span-3 sm:col-span-2 px-2.5 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono uppercase"
                />
                <input
                  type="text"
                  placeholder="Subject Title"
                  value={sub.subjectName}
                  onChange={(e) =>
                    setSingleForm((p) => ({
                      ...p,
                      subjects: p.subjects.map((item, i) =>
                        i === idx ? { ...item, subjectName: e.target.value } : item
                      )
                    }))
                  }
                  className="col-span-9 sm:col-span-4 px-2.5 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                />
                <input
                  type="number"
                  min={0}
                  max={50}
                  title="CIE Marks"
                  value={sub.internalMarks}
                  onChange={(e) =>
                    setSingleForm((p) => ({
                      ...p,
                      subjects: p.subjects.map((item, i) =>
                        i === idx ? { ...item, internalMarks: Number(e.target.value) } : item
                      )
                    }))
                  }
                  className="col-span-4 sm:col-span-2 px-2 py-2 bg-slate-50 border border-slate-300 rounded-lg text-center font-mono"
                />
                <input
                  type="number"
                  min={0}
                  max={60}
                  title="SEE Marks"
                  value={sub.externalMarks}
                  onChange={(e) =>
                    setSingleForm((p) => ({
                      ...p,
                      subjects: p.subjects.map((item, i) =>
                        i === idx ? { ...item, externalMarks: Number(e.target.value) } : item
                      )
                    }))
                  }
                  className="col-span-4 sm:col-span-2 px-2 py-2 bg-slate-50 border border-slate-300 rounded-lg text-center font-mono"
                />
                <input
                  type="number"
                  min={1}
                  max={6}
                  title="Credits"
                  value={sub.credits}
                  onChange={(e) =>
                    setSingleForm((p) => ({
                      ...p,
                      subjects: p.subjects.map((item, i) =>
                        i === idx ? { ...item, credits: Number(e.target.value) } : item
                      )
                    }))
                  }
                  className="col-span-3 sm:col-span-1 px-2 py-2 bg-slate-50 border border-slate-300 rounded-lg text-center font-mono"
                />
                <button
                  type="button"
                  onClick={() =>
                    setSingleForm((p) => ({
                      ...p,
                      subjects: p.subjects.length > 1 ? p.subjects.filter((_, i) => i !== idx) : p.subjects
                    }))
                  }
                  className="col-span-1 text-slate-400 hover:text-rose-600 flex justify-end"
                  aria-label="Remove subject"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <button
            type="submit"
            disabled={isSaving}
            className="px-5 py-2.5 bg-[#0B192C] hover:bg-slate-800 disabled:bg-slate-400 text-white font-semibold rounded-xl inline-flex items-center gap-2"
          >
            <Save className="w-4 h-4 text-amber-400" />
            <span>{isSaving ? 'Saving...' : 'Publish Result Record'}</span>
          </button>
        </form>
      )}
    </div>
  );
};
