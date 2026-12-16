import type { Notice, NewsArticle, EventItem, ContactInquiry, DashboardMetrics, NoticeCategory } from '../types/index.ts';

/**
 * Filter notices by search text, category, and status
 */
export function filterNotices(
  notices: Notice[],
  searchQuery: string = '',
  category: string = 'All',
  status?: string
): Notice[] {
  const query = searchQuery.trim().toLowerCase();

  return notices.filter((notice) => {
    // Status filter
    if (status && status !== 'all' && notice.status !== status) {
      return false;
    }

    // Category filter
    if (category && category !== 'All' && notice.category !== category) {
      return false;
    }

    // Search query
    if (query) {
      const titleMatch = notice.title.toLowerCase().includes(query);
      const descMatch = notice.description.toLowerCase().includes(query);
      const catMatch = notice.category.toLowerCase().includes(query);
      const attMatch = notice.attachmentName?.toLowerCase().includes(query) ?? false;
      return titleMatch || descMatch || catMatch || attMatch;
    }

    return true;
  });
}

/**
 * Check if a notice has passed its expiry date
 */
export function isNoticeExpired(expiryDate?: string, referenceDate: string = new Date().toISOString().split('T')[0]): boolean {
  if (!expiryDate || expiryDate.trim() === '') {
    return false;
  }
  return expiryDate < referenceDate;
}

/**
 * Format date string into human readable Indian standard date format (DD MMM YYYY)
 */
export function formatIndianDate(dateString?: string): string {
  if (!dateString) return 'Date TBA';
  try {
    const parts = dateString.split('T')[0].split('-');
    if (parts.length === 3) {
      const year = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10) - 1;
      const day = parseInt(parts[2], 10);
      const d = new Date(Date.UTC(year, month, day));
      if (isNaN(d.getTime())) return dateString;
      return d.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC'
      });
    }
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return dateString;
    return d.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  } catch {
    return dateString;
  }
}

/**
 * Convert string to URL slug
 */
export function slugify(text: string): string {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w-]+/g, '')
    .replace(/--+/g, '-')
    .replace(/^-+/, '')
    .replace(/-+$/, '');
}

/**
 * Calculate dashboard summary metrics from actual database collections
 */
export function calculateDashboardStats(
  notices: Notice[],
  news: NewsArticle[],
  events: EventItem[],
  inquiries: ContactInquiry[] = [],
  departmentsCount: number = 5
): DashboardMetrics {
  const publishedNotices = notices.filter((n) => n.status === 'published').length;
  const draftNotices = notices.filter((n) => n.status === 'draft').length;

  const todayStr = new Date().toISOString().split('T')[0];
  const upcomingEvents = events.filter(
    (e) => e.status === 'published' && (!e.eventDate || e.eventDate >= todayStr)
  ).length;

  const newInquiries = inquiries.filter((i) => i.status === 'new').length;

  return {
    totalNotices: notices.length,
    publishedNotices,
    draftNotices,
    totalNews: news.length,
    upcomingEvents,
    totalDepartments: departmentsCount,
    inquiriesCount: newInquiries
  };
}

/**
 * Validate URL string
 */
export function isValidUrl(urlString: string): boolean {
  if (!urlString) return false;
  try {
    const url = new URL(urlString);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Validate email address format
 */
export function isValidEmail(email: string): boolean {
  if (!email) return false;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email.trim());
}

/**
 * Validate Indian phone number (10-12 digits or STD code)
 */
export function isValidIndianPhone(phone: string): boolean {
  if (!phone) return false;
  const cleaned = phone.replace(/[\s\-\(\)\+]/g, '');
  return cleaned.length >= 8 && cleaned.length <= 13 && /^\d+$/.test(cleaned);
}
