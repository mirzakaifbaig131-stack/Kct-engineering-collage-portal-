import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateVtuSubject,
  convertVtuGpaToPercentage,
  calculateVtuSgpa,
  calculateVtuCgpa,
  parseVtuResultsCsv,
  SAMPLE_VTU_IMPORT_CSV
} from './vtu.ts';

test('evaluateVtuSubject assigns correct VTU CBCS grades and grade points', () => {
  const gradeO = evaluateVtuSubject({
    subjectCode: 'bcs501',
    subjectName: 'Software Engineering',
    internalMarks: 46,
    externalMarks: 45,
    credits: 3
  });
  assert.equal(gradeO.subjectCode, 'BCS501');
  assert.equal(gradeO.totalMarks, 91);
  assert.equal(gradeO.grade, 'O');
  assert.equal(gradeO.gradePoints, 10);
  assert.equal(gradeO.result, 'P');

  const gradeAPlus = evaluateVtuSubject({
    subjectCode: 'BCS502',
    subjectName: 'Computer Networks',
    internalMarks: 44,
    externalMarks: 38,
    credits: 4
  });
  assert.equal(gradeAPlus.totalMarks, 82);
  assert.equal(gradeAPlus.grade, 'A+');
  assert.equal(gradeAPlus.gradePoints, 9);
  assert.equal(gradeAPlus.result, 'P');

  // External marks below 18 must fail even if total >= 40
  const failSee = evaluateVtuSubject({
    subjectCode: 'BCS503',
    subjectName: 'Theory of Computation',
    internalMarks: 38,
    externalMarks: 15,
    credits: 4
  });
  assert.equal(failSee.totalMarks, 53);
  assert.equal(failSee.grade, 'F');
  assert.equal(failSee.gradePoints, 0);
  assert.equal(failSee.result, 'F');
});

test('convertVtuGpaToPercentage applies 2022 and 2021/2018 official VTU formulas', () => {
  assert.equal(convertVtuGpaToPercentage(8.5, '2022'), 85);
  assert.equal(convertVtuGpaToPercentage(8.5, '2021'), 77.5);
  assert.equal(convertVtuGpaToPercentage(8.5, '2018'), 77.5);
  assert.equal(convertVtuGpaToPercentage(0, '2022'), 0);
});

test('calculateVtuSgpa computes weighted SGPA, credits, and backlog status accurately', () => {
  const subs = [
    evaluateVtuSubject({ subjectCode: 'BCS401', subjectName: 'ADA', internalMarks: 46, externalMarks: 45, credits: 3 }), // O (10) * 3 = 30
    evaluateVtuSubject({ subjectCode: 'BCS402', subjectName: 'MC', internalMarks: 42, externalMarks: 39, credits: 4 }),  // A+ (9) * 4 = 36
    evaluateVtuSubject({ subjectCode: 'BCS403', subjectName: 'DBMS', internalMarks: 40, externalMarks: 32, credits: 3 }) // A (8) * 3 = 24
  ];

  const res2022 = calculateVtuSgpa(subs, '2022');
  assert.equal(res2022.totalCredits, 10);
  assert.equal(res2022.earnedCredits, 10);
  assert.equal(res2022.sgpa, 9);
  assert.equal(res2022.percentage, 90);
  assert.equal(res2022.resultClass, 'First Class with Distinction (FCD)');
  assert.equal(res2022.hasBacklog, false);

  const resWithBacklog = calculateVtuSgpa([
    ...subs,
    evaluateVtuSubject({ subjectCode: 'BCS405', subjectName: 'DMS', internalMarks: 22, externalMarks: 12, credits: 3 })
  ], '2022');
  assert.equal(resWithBacklog.hasBacklog, true);
  assert.equal(resWithBacklog.earnedCredits, 10);
  assert.equal(resWithBacklog.totalCredits, 13);
  assert.equal(resWithBacklog.resultClass, 'Fail / Backlog Pending');
});

test('calculateVtuCgpa computes multi-semester weighted CGPA', () => {
  const cgpaRes = calculateVtuCgpa(
    [
      { sgpa: 8.5, credits: 20 },
      { sgpa: 9.0, credits: 20 }
    ],
    '2022'
  );
  assert.equal(cgpaRes.cgpa, 8.75);
  assert.equal(cgpaRes.percentage, 87.5);
  assert.equal(cgpaRes.totalCredits, 40);
  assert.equal(cgpaRes.resultClass, 'First Class with Distinction (FCD)');
});

test('parseVtuResultsCsv parses valid VTU CSV sheet and flags invalid USNs', () => {
  const parsed = parseVtuResultsCsv(SAMPLE_VTU_IMPORT_CSV, {
    examSession: 'June / July 2024',
    scheme: '2022',
    publishedBy: 'Examination Cell'
  });

  assert.equal(parsed.errors.length, 0);
  assert.equal(parsed.records.length, 1);
  assert.equal(parsed.records[0].usn, '3KC22CS001');
  assert.equal(parsed.records[0].subjects.length, 5);
  assert.equal(parsed.records[0].semester, 4);
  assert.ok(parsed.records[0].sgpa > 8);

  const badCsv = `USN,StudentName,Department,Semester,SubjectCode,SubjectName,CIE,SEE,Credits
A!,Test Student,CSE,4,BCS401,ADA,40,40,3`;
  const badParsed = parseVtuResultsCsv(badCsv, {
    examSession: 'June / July 2024',
    scheme: '2022',
    publishedBy: 'Admin'
  });
  assert.equal(badParsed.records.length, 0);
  assert.equal(badParsed.errors.length, 1);
});
