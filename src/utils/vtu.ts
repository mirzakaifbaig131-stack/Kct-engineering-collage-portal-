import type { VtuResultRecord, VtuScheme, VtuSubjectMark } from '../types/index.ts';
import { formatUsn, validateUsn } from './attendance.ts';

export interface OfficialVtuPortalLink {
  id: string;
  title: string;
  category: 'Results' | 'Academics' | 'Examinations' | 'Student Services';
  description: string;
  url: string;
  hostLabel: string;
}

/**
 * Verified official Visvesvaraya Technological University (VTU), Belagavi web portals.
 * VTU does not provide a public third-party results API; all official university queries
 * must be completed on VTU's CAPTCHA-protected portals.
 */
export const OFFICIAL_VTU_SERVICES: OfficialVtuPortalLink[] = [
  {
    id: 'vtu-results',
    title: 'Official VTU Semester Results Portal',
    category: 'Results',
    description: 'Check live CBCS / NEP semester examination results, provisional marks cards, and revaluation results directly on VTU servers.',
    url: 'https://results.vtu.ac.in/',
    hostLabel: 'results.vtu.ac.in'
  },
  {
    id: 'vtu-circulars',
    title: 'VTU Circulars & Official Notifications',
    category: 'Academics',
    description: 'Official university circulars, exam form dates, academic calendar updates, and scholarship notices published by VTU Belagavi.',
    url: 'https://vtu.ac.in/',
    hostLabel: 'vtu.ac.in'
  },
  {
    id: 'vtu-syllabus',
    title: 'VTU UG & PG Scheme and Syllabus',
    category: 'Academics',
    description: 'Download official 2021 and 2022 CBCS engineering schemes, credit structures, and course syllabi for CSE, ECE, ME, CE, and ASH.',
    url: 'https://vtu.ac.in/en/ug-scheme-syllabus/',
    hostLabel: 'vtu.ac.in/en/ug-scheme-syllabus'
  },
  {
    id: 'vtu-timetable',
    title: 'VTU Examination Time Tables',
    category: 'Examinations',
    description: 'View official semester end examination (SEE) time tables, backlog schedules, and practical examination notifications.',
    url: 'https://vtu.ac.in/en/examination-time-table/',
    hostLabel: 'vtu.ac.in/en/examination-time-table'
  },
  {
    id: 'vtu-online-services',
    title: 'VTU Online Fee Payment, Revaluation & Transcripts',
    category: 'Student Services',
    description: 'Pay exam fees, apply for answer script photocopy, revaluation, official transcripts, and degree certificates.',
    url: 'https://online.vtu.ac.in/',
    hostLabel: 'online.vtu.ac.in'
  },
  {
    id: 'vtu-model-papers',
    title: 'VTU Model Question Papers',
    category: 'Examinations',
    description: 'Official VTU model question paper sets published by the Board of Studies for CBCS / NEP semester exam preparation.',
    url: 'https://vtu.ac.in/en/model-question-paper-b-e-b-tech-b-arch/',
    hostLabel: 'vtu.ac.in/en/model-question-paper'
  }
];

/**
 * Evaluates a single VTU subject mark according to CBCS/NEP grading rules.
 * Standard VTU passing rule: Total >= 40, CIE >= 18 (out of 50), SEE >= 18 (out of 50).
 */
export function evaluateVtuSubject(params: {
  subjectCode: string;
  subjectName: string;
  internalMarks: number;
  externalMarks: number;
  credits: number;
}): VtuSubjectMark {
  const internalMarks = Math.max(0, Math.min(50, Math.round(Number(params.internalMarks) || 0)));
  const externalMarks = Math.max(0, Math.min(60, Math.round(Number(params.externalMarks) || 0)));
  const totalMarks = Math.min(100, internalMarks + externalMarks);
  const credits = Math.max(0, Math.min(10, Number(params.credits) || 0));

  // Passing criteria: total >= 40 and external >= 18 (unless pure CIE course where external is 0 & internal >= 40)
  const isPureInternal = externalMarks === 0 && internalMarks >= 40;
  const passed = totalMarks >= 40 && (isPureInternal || (externalMarks >= 18 && internalMarks >= 18));

  let grade: VtuSubjectMark['grade'] = 'F';
  let gradePoints = 0;

  if (!passed) {
    grade = 'F';
    gradePoints = 0;
  } else if (totalMarks >= 90) {
    grade = 'O';
    gradePoints = 10;
  } else if (totalMarks >= 80) {
    grade = 'A+';
    gradePoints = 9;
  } else if (totalMarks >= 70) {
    grade = 'A';
    gradePoints = 8;
  } else if (totalMarks >= 60) {
    grade = 'B+';
    gradePoints = 7;
  } else if (totalMarks >= 55) {
    grade = 'B';
    gradePoints = 6;
  } else if (totalMarks >= 50) {
    grade = 'C';
    gradePoints = 5;
  } else {
    grade = 'P';
    gradePoints = 4;
  }

  return {
    subjectCode: (params.subjectCode || '').trim().toUpperCase(),
    subjectName: (params.subjectName || '').trim(),
    internalMarks,
    externalMarks,
    totalMarks,
    credits,
    grade,
    gradePoints,
    result: passed ? 'P' : 'F'
  };
}

/**
 * Converts VTU SGPA/CGPA to equivalent percentage using official scheme formula:
 * - 2022 Scheme: Percentage = CGPA * 10
 * - 2018 / 2021 Scheme: Percentage = (CGPA - 0.75) * 10
 */
export function convertVtuGpaToPercentage(gpa: number, scheme: VtuScheme): number {
  if (!gpa || gpa <= 0) return 0;
  const raw = scheme === '2022' ? gpa * 10 : Math.max(0, (gpa - 0.75) * 10);
  return Math.round(raw * 100) / 100;
}

/**
 * Computes SGPA, credits, equivalent percentage, and VTU Class Awarded for a semester.
 */
export function calculateVtuSgpa(
  subjects: VtuSubjectMark[],
  scheme: VtuScheme = '2022'
): {
  totalCredits: number;
  earnedCredits: number;
  sgpa: number;
  percentage: number;
  resultClass: string;
  hasBacklog: boolean;
} {
  let totalCredits = 0;
  let earnedCredits = 0;
  let weightedPoints = 0;
  let hasBacklog = false;

  for (const sub of subjects) {
    const credits = Math.max(0, Number(sub.credits) || 0);
    totalCredits += credits;
    if (sub.result === 'P' && sub.gradePoints > 0) {
      earnedCredits += credits;
      weightedPoints += credits * sub.gradePoints;
    } else if (sub.result === 'F' || sub.grade === 'F') {
      hasBacklog = true;
    }
  }

  const sgpa = totalCredits > 0 ? Math.round((weightedPoints / totalCredits) * 100) / 100 : 0;
  const percentage = convertVtuGpaToPercentage(sgpa, scheme);

  let resultClass = 'No Subjects';
  if (totalCredits > 0) {
    if (hasBacklog) {
      resultClass = 'Fail / Backlog Pending';
    } else if (percentage >= 70) {
      resultClass = 'First Class with Distinction (FCD)';
    } else if (percentage >= 60) {
      resultClass = 'First Class (FC)';
    } else if (percentage >= 50) {
      resultClass = 'Second Class (SC)';
    } else {
      resultClass = 'Pass Class';
    }
  }

  return {
    totalCredits,
    earnedCredits,
    sgpa,
    percentage,
    resultClass,
    hasBacklog
  };
}

/**
 * Computes multi-semester CGPA from an array of { sgpa, credits }.
 */
export function calculateVtuCgpa(
  semesters: { sgpa: number; credits: number }[],
  scheme: VtuScheme = '2022'
): {
  cgpa: number;
  percentage: number;
  totalCredits: number;
  resultClass: string;
} {
  let totalCredits = 0;
  let weightedSum = 0;

  for (const sem of semesters) {
    const c = Math.max(0, Number(sem.credits) || 0);
    const s = Math.max(0, Math.min(10, Number(sem.sgpa) || 0));
    if (c > 0 && s > 0) {
      totalCredits += c;
      weightedSum += c * s;
    }
  }

  const cgpa = totalCredits > 0 ? Math.round((weightedSum / totalCredits) * 100) / 100 : 0;
  const percentage = convertVtuGpaToPercentage(cgpa, scheme);

  let resultClass = 'Enter Semester SGPA';
  if (totalCredits > 0) {
    if (percentage >= 70) resultClass = 'First Class with Distinction (FCD)';
    else if (percentage >= 60) resultClass = 'First Class (FC)';
    else if (percentage >= 50) resultClass = 'Second Class (SC)';
    else resultClass = 'Pass Class';
  }

  return { cgpa, percentage, totalCredits, resultClass };
}

/**
 * Parses a college Examination Cell VTU CSV export into structured VtuResultRecord objects.
 * Expected CSV header columns:
 * USN,StudentName,Department,Semester,SubjectCode,SubjectName,CIE,SEE,Credits
 */
export function parseVtuResultsCsv(
  csvText: string,
  options: {
    examSession: string;
    scheme: VtuScheme;
    publishedBy: string;
    sourceNote?: string;
  }
): {
  records: VtuResultRecord[];
  errors: string[];
} {
  const errors: string[] = [];
  const lines = (csvText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    return {
      records: [],
      errors: ['CSV must include a header row and at least one student subject row.']
    };
  }

  const grouped = new Map<
    string,
    {
      usn: string;
      studentName: string;
      departmentCode: string;
      semester: number;
      subjects: VtuSubjectMark[];
    }
  >();

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
    if (cols.length < 9) {
      errors.push(`Row ${i + 1}: Expected 9 columns (USN,StudentName,Department,Semester,SubjectCode,SubjectName,CIE,SEE,Credits).`);
      continue;
    }

    const [rawUsn, studentName, rawDept, rawSem, subCode, subName, rawCie, rawSee, rawCredits] = cols;
    const usn = formatUsn(rawUsn);
    if (!validateUsn(usn)) {
      errors.push(`Row ${i + 1}: Invalid USN "${rawUsn}".`);
      continue;
    }

    const semester = Math.max(1, Math.min(8, Number(rawSem) || 1));
    const departmentCode = (rawDept || 'CSE').toUpperCase();
    const key = `${usn}__SEM${semester}`;

    if (!grouped.has(key)) {
      grouped.set(key, {
        usn,
        studentName: studentName || usn,
        departmentCode,
        semester,
        subjects: []
      });
    }

    const evaluated = evaluateVtuSubject({
      subjectCode: subCode,
      subjectName: subName,
      internalMarks: Number(rawCie),
      externalMarks: Number(rawSee),
      credits: Number(rawCredits)
    });

    grouped.get(key)!.subjects.push(evaluated);
  }

  const now = new Date().toISOString();
  const records: VtuResultRecord[] = [];

  grouped.forEach((group) => {
    const metrics = calculateVtuSgpa(group.subjects, options.scheme);
    const slugSession = options.examSession.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const id = `vtu-${group.usn.toLowerCase()}-sem${group.semester}-${slugSession || 'exam'}`;

    records.push({
      id,
      usn: group.usn,
      studentName: group.studentName,
      departmentCode: group.departmentCode,
      semester: group.semester,
      examSession: options.examSession,
      scheme: options.scheme,
      subjects: group.subjects,
      totalCredits: metrics.totalCredits,
      earnedCredits: metrics.earnedCredits,
      sgpa: metrics.sgpa,
      percentage: metrics.percentage,
      resultClass: metrics.resultClass,
      status: 'published',
      sourceNote: options.sourceNote || 'Published by K.C.T. Examination Cell from VTU Result Sheet',
      publishedBy: options.publishedBy,
      publishedAt: now,
      updatedAt: now
    });
  });

  return { records, errors };
}

export const SAMPLE_VTU_IMPORT_CSV = `USN,StudentName,Department,Semester,SubjectCode,SubjectName,CIE,SEE,Credits
3KC22CS001,Syed Mohammed Zaid,CSE,4,BCS401,Analysis & Design of Algorithms,44,41,3
3KC22CS001,Syed Mohammed Zaid,CSE,4,BCS402,Microcontrollers,42,38,4
3KC22CS001,Syed Mohammed Zaid,CSE,4,BCS403,Database Management Systems,46,43,4
3KC22CS001,Syed Mohammed Zaid,CSE,4,BCS405A,Discrete Mathematical Structures,40,36,3
3KC22CS001,Syed Mohammed Zaid,CSE,4,BCSL404,Analysis & Design of Algorithms Lab,48,44,1`;
