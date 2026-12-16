import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filterNotices,
  isNoticeExpired,
  formatIndianDate,
  slugify,
  calculateDashboardStats,
  isValidUrl,
  isValidEmail,
  isValidIndianPhone
} from './formatters.ts';
import type { Notice, NewsArticle, EventItem, ContactInquiry } from '../types/index.ts';

const mockNotices: Notice[] = [
  {
    id: '1',
    title: 'VTU Odd Semester Examination Timetable 2026',
    description: 'Detailed timetable for 3rd, 5th and 7th semester BE students.',
    category: 'Examination',
    status: 'published',
    publishDate: '2026-03-01',
    createdAt: '2026-03-01T00:00:00Z',
    updatedAt: '2026-03-01T00:00:00Z',
    createdBy: 'admin'
  },
  {
    id: '2',
    title: 'Faculty Development Program on AI and ML',
    description: 'Upcoming 5-day national workshop in CSE department.',
    category: 'Academic',
    status: 'draft',
    publishDate: '2026-03-10',
    createdAt: '2026-03-10T00:00:00Z',
    updatedAt: '2026-03-10T00:00:00Z',
    createdBy: 'admin'
  },
  {
    id: '3',
    title: 'Campus Maintenance Tender Notification',
    description: 'Quotations invited for civil maintenance works.',
    category: 'Tender',
    status: 'published',
    publishDate: '2026-02-15',
    createdAt: '2026-02-15T00:00:00Z',
    updatedAt: '2026-02-15T00:00:00Z',
    createdBy: 'admin'
  }
];

test('filterNotices searches by text query', () => {
  const result = filterNotices(mockNotices, 'timetable');
  assert.equal(result.length, 1);
  assert.equal(result[0].id, '1');
});

test('filterNotices filters by category and status', () => {
  const examOnly = filterNotices(mockNotices, '', 'Examination');
  assert.equal(examOnly.length, 1);
  assert.equal(examOnly[0].category, 'Examination');

  const publishedOnly = filterNotices(mockNotices, '', 'All', 'published');
  assert.equal(publishedOnly.length, 2);

  const draftsOnly = filterNotices(mockNotices, '', 'All', 'draft');
  assert.equal(draftsOnly.length, 1);
  assert.equal(draftsOnly[0].id, '2');
});

test('isNoticeExpired evaluates dates correctly', () => {
  assert.equal(isNoticeExpired('2026-01-01', '2026-03-01'), true);
  assert.equal(isNoticeExpired('2026-05-01', '2026-03-01'), false);
  assert.equal(isNoticeExpired(undefined, '2026-03-01'), false);
  assert.equal(isNoticeExpired('', '2026-03-01'), false);
});

test('slugify formats strings cleanly', () => {
  assert.equal(slugify('Computer Science & Engineering'), 'computer-science-engineering');
  assert.equal(slugify('  K.C.T. College 2026! '), 'kct-college-2026');
});

test('calculateDashboardStats tallies published, drafts and metrics', () => {
  const news: NewsArticle[] = [
    {
      id: 'n1',
      title: 'News 1',
      description: 'Desc',
      category: 'Campus',
      status: 'published',
      publishDate: '2026-03-01',
      createdAt: '2026-03-01',
      updatedAt: '2026-03-01',
      createdBy: 'admin'
    }
  ];

  const futureEventDate = new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0];

  const events: EventItem[] = [
    {
      id: 'e1',
      title: 'Annual Tech Fest',
      description: 'Desc',
      eventDate: futureEventDate,
      venue: 'Auditorium',
      status: 'published',
      createdAt: '2026-03-01',
      updatedAt: '2026-03-01',
      createdBy: 'admin'
    }
  ];

  const inquiries: ContactInquiry[] = [
    {
      id: 'i1',
      name: 'Adil',
      email: 'adil@example.com',
      subject: 'Admission inquiry',
      message: 'Details please',
      createdAt: '2026-03-01',
      status: 'new'
    }
  ];

  const metrics = calculateDashboardStats(mockNotices, news, events, inquiries, 5);
  assert.equal(metrics.totalNotices, 3);
  assert.equal(metrics.publishedNotices, 2);
  assert.equal(metrics.draftNotices, 1);
  assert.equal(metrics.totalNews, 1);
  assert.equal(metrics.upcomingEvents, 1);
  assert.equal(metrics.totalDepartments, 5);
  assert.equal(metrics.inquiriesCount, 1);
});

test('validation helpers work as expected', () => {
  assert.equal(isValidUrl('https://vtu.ac.in'), true);
  assert.equal(isValidUrl('not-a-url'), false);
  assert.equal(isValidEmail('principal@kctengineering.edu.in'), true);
  assert.equal(isValidEmail('invalid-email'), false);
  assert.equal(isValidIndianPhone('08472-258022'), true);
  assert.equal(isValidIndianPhone('9876543210'), true);
  assert.equal(isValidIndianPhone('123'), false);
});
