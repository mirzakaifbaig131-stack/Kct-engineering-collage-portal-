import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { 
  collection, 
  doc, 
  getDocs, 
  setDoc, 
  updateDoc, 
  deleteDoc, 
  query, 
  where,
  onSnapshot
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType, isFirebaseActive } from '../lib/firebase.ts';
import { 
  INITIAL_SITE_SETTINGS, 
  INITIAL_DEPARTMENTS, 
  INITIAL_NOTICES, 
  INITIAL_NEWS, 
  INITIAL_EVENTS, 
  INITIAL_IMPORTANT_LINKS, 
  INITIAL_GALLERY,
  INITIAL_LIBRARY_BOOKS,
  seedInitialDataIfEmpty
} from '../services/seedData.ts';
import { LocalDataService } from '../services/localStorageData.ts';
import { useAuth } from './AuthContext.tsx';
import type { 
  Notice, 
  NewsArticle, 
  EventItem, 
  DepartmentInfo, 
  SiteSetting, 
  ImportantLink, 
  GalleryItem, 
  ContactInquiry,
  LibraryBook 
} from '../types/index.ts';

interface CollegeDataContextType {
  siteSettings: SiteSetting;
  departments: DepartmentInfo[];
  notices: Notice[];
  news: NewsArticle[];
  events: EventItem[];
  importantLinks: ImportantLink[];
  gallery: GalleryItem[];
  inquiries: ContactInquiry[];
  libraryBooks: LibraryBook[];
  isLoading: boolean;
  error: string | null;
  isLocalStorageMode: boolean;
  resetToDefaults: () => void;
  refreshData: () => Promise<void>;
  
  // Notice actions
  createNotice: (data: Omit<Notice, 'id' | 'createdAt' | 'updatedAt'>) => Promise<string>;
  updateNotice: (id: string, data: Partial<Notice>) => Promise<void>;
  deleteNotice: (id: string) => Promise<void>;

  // News actions
  createNews: (data: Omit<NewsArticle, 'id' | 'createdAt' | 'updatedAt'>) => Promise<string>;
  updateNews: (id: string, data: Partial<NewsArticle>) => Promise<void>;
  deleteNews: (id: string) => Promise<void>;

  // Event actions
  createEvent: (data: Omit<EventItem, 'id' | 'createdAt' | 'updatedAt'>) => Promise<string>;
  updateEvent: (id: string, data: Partial<EventItem>) => Promise<void>;
  deleteEvent: (id: string) => Promise<void>;

  // Department actions
  updateDepartment: (id: string, data: Partial<DepartmentInfo>) => Promise<void>;

  // Settings actions
  updateSettings: (data: Partial<SiteSetting>) => Promise<void>;

  // Gallery actions
  createGalleryItem: (data: Omit<GalleryItem, 'id' | 'createdAt'>) => Promise<string>;
  updateGalleryItem: (id: string, data: Partial<GalleryItem>) => Promise<void>;
  deleteGalleryItem: (id: string) => Promise<void>;

  // Links actions
  createImportantLink: (data: Omit<ImportantLink, 'id'>) => Promise<string>;
  deleteImportantLink: (id: string) => Promise<void>;

  // Digital Library actions
  createLibraryBook: (data: Omit<LibraryBook, 'id' | 'createdAt' | 'updatedAt' | 'downloadCount'>) => Promise<string>;
  updateLibraryBook: (id: string, data: Partial<LibraryBook>) => Promise<void>;
  deleteLibraryBook: (id: string) => Promise<void>;
  incrementBookDownloadCount: (id: string) => Promise<void>;

  // Public inquiries
  submitContactInquiry: (data: Omit<ContactInquiry, 'id' | 'createdAt' | 'status'>) => Promise<string>;
}

const CollegeDataContext = createContext<CollegeDataContextType | undefined>(undefined);

export const CollegeDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAdmin, adminToken } = useAuth();
  
  const [siteSettings, setSiteSettings] = useState<SiteSetting>(() => LocalDataService.getSiteSettings());
  const [departments, setDepartments] = useState<DepartmentInfo[]>(() => LocalDataService.getDepartments());
  const [notices, setNotices] = useState<Notice[]>(() => LocalDataService.getNotices());
  const [news, setNews] = useState<NewsArticle[]>(() => LocalDataService.getNews());
  const [events, setEvents] = useState<EventItem[]>(() => LocalDataService.getEvents());
  const [importantLinks, setImportantLinks] = useState<ImportantLink[]>(() => LocalDataService.getImportantLinks());
  const [gallery, setGallery] = useState<GalleryItem[]>(() => LocalDataService.getGallery());
  const galleryRef = useRef<GalleryItem[]>(gallery);
  useEffect(() => {
    galleryRef.current = gallery;
  }, [gallery]);
  const [inquiries, setInquiries] = useState<ContactInquiry[]>(() => LocalDataService.getInquiries());
  const [libraryBooks, setLibraryBooks] = useState<LibraryBook[]>(() => LocalDataService.getLibraryBooks());
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isLocalStorageMode, setIsLocalStorageMode] = useState<boolean>(!isFirebaseActive);

  const fetchServerCmsState = useCallback(async () => {
    let serverGallery: {
      initialized: boolean;
      items: GalleryItem[];
      deletedIds: string[];
    } | null = null;
    let serverDeptOverrides: Record<string, Partial<DepartmentInfo>> = {};

    try {
      const headers: Record<string, string> = { Accept: 'application/json' };
      if (adminToken) {
        headers.Authorization = `Bearer ${adminToken}`;
      }
      const [galRes, deptRes] = await Promise.all([
        fetch('/api/gallery', { method: 'GET', headers }),
        fetch('/api/departments', { method: 'GET', headers: { Accept: 'application/json' } })
      ]);
      if (galRes.ok) {
        const data = (await galRes.json()) as {
          initialized?: boolean;
          items?: GalleryItem[];
          deletedIds?: string[];
        };
        serverGallery = {
          initialized: Boolean(data.initialized),
          items: Array.isArray(data.items) ? data.items : [],
          deletedIds: Array.isArray(data.deletedIds) ? data.deletedIds : []
        };
      }
      if (deptRes.ok) {
        const data = (await deptRes.json()) as {
          overrides?: Record<string, Partial<DepartmentInfo>>;
        };
        if (data && data.overrides && typeof data.overrides === 'object') {
          serverDeptOverrides = data.overrides;
        }
      }
    } catch {
      // Offline fallback: rely on local storage cache
    }

    return { serverGallery, serverDeptOverrides };
  }, [adminToken]);

  const applyDepartmentOverrides = (
    baseDepartments: DepartmentInfo[],
    overrides: Record<string, Partial<DepartmentInfo>>
  ): DepartmentInfo[] => {
    if (!overrides || Object.keys(overrides).length === 0) return baseDepartments;
    return baseDepartments.map((dept) => {
      const patch = overrides[dept.id];
      return patch ? { ...dept, ...patch, id: dept.id } : dept;
    });
  };

  // Load from Server CMS Store, LocalStorage, and Remote Firestore
  const fetchData = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    const { serverGallery, serverDeptOverrides } = await fetchServerCmsState();
    const mergedDeletedIds = Array.from(
      new Set([...(serverGallery?.deletedIds || []), ...LocalDataService.getDeletedGalleryIds()])
    );
    if (mergedDeletedIds.length > 0) {
      LocalDataService.saveDeletedGalleryIds(mergedDeletedIds);
    }
    const deletedGallerySet = new Set(mergedDeletedIds);

    // If Firebase is not active or db is not initialized, use server CMS + LocalDataService
    if (!isFirebaseActive || !db) {
      setIsLocalStorageMode(true);
      setSiteSettings(LocalDataService.getSiteSettings());
      const mergedDepts = applyDepartmentOverrides(LocalDataService.getDepartments(), serverDeptOverrides);
      setDepartments(mergedDepts);
      LocalDataService.saveDepartments(mergedDepts);
      setNotices(LocalDataService.getNotices());
      setNews(LocalDataService.getNews());
      setEvents(LocalDataService.getEvents());
      setImportantLinks(LocalDataService.getImportantLinks());
      const resolvedGallery = serverGallery?.initialized
        ? serverGallery.items.filter((g) => !deletedGallerySet.has(g.id))
        : LocalDataService.getGallery().filter((g) => !deletedGallerySet.has(g.id));
      setGallery(resolvedGallery);
      LocalDataService.saveGallery(resolvedGallery);
      setInquiries(LocalDataService.getInquiries());
      setLibraryBooks(LocalDataService.getLibraryBooks());
      setIsLoading(false);
      return;
    }

    try {
      const fetchWithTimeout = async <T,>(promise: Promise<T>, timeoutMs = 4000): Promise<T> => {
        return Promise.race([
          promise,
          new Promise<T>((_, reject) =>
            setTimeout(() => reject(new Error('Firestore backend response timed out')), timeoutMs)
          )
        ]);
      };

      const noticesQuery = isAdmin
        ? collection(db, 'notices')
        : query(collection(db, 'notices'), where('status', '==', 'published'));

      const newsQuery = isAdmin
        ? collection(db, 'news')
        : query(collection(db, 'news'), where('status', '==', 'published'));

      const eventsQuery = isAdmin
        ? collection(db, 'events')
        : query(collection(db, 'events'), where('status', '==', 'published'));

      const galleryQuery = isAdmin
        ? collection(db, 'gallery')
        : query(collection(db, 'gallery'), where('status', '==', 'published'));

      // Fetch primary datasets in parallel with responsive timeout guard
      const [
        settingsSnap,
        deptsSnap,
        noticesSnap,
        newsSnap,
        eventsSnap,
        linksSnap,
        gallerySnap
      ] = await fetchWithTimeout(
        Promise.all([
          getDocs(collection(db, 'siteSettings')),
          getDocs(collection(db, 'departments')),
          getDocs(noticesQuery),
          getDocs(newsQuery),
          getDocs(eventsQuery),
          getDocs(collection(db, 'importantLinks')),
          getDocs(galleryQuery)
        ]),
        4500
      );

      // 1. Site settings
      if (settingsSnap && !settingsSnap.empty) {
        const loaded = settingsSnap.docs[0].data() as SiteSetting;
        setSiteSettings(loaded);
        LocalDataService.saveSiteSettings(loaded);
      }

      // 2. Departments (apply server admin overrides so updated/deleted department photos persist publicly)
      const baseDepts =
        deptsSnap && !deptsSnap.empty
          ? deptsSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as DepartmentInfo)
          : LocalDataService.getDepartments();
      const mergedDepts = applyDepartmentOverrides(baseDepts, serverDeptOverrides);
      setDepartments(mergedDepts);
      LocalDataService.saveDepartments(mergedDepts);

      // 3. Notices
      if (noticesSnap && !noticesSnap.empty) {
        const loaded = noticesSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as Notice);
        loaded.sort((a, b) => {
          if (a.isPinned && !b.isPinned) return -1;
          if (!a.isPinned && b.isPinned) return 1;
          return b.publishDate.localeCompare(a.publishDate);
        });
        setNotices(loaded);
        LocalDataService.saveNotices(loaded);
      }

      // 4. News
      if (newsSnap && !newsSnap.empty) {
        const loaded = newsSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as NewsArticle);
        loaded.sort((a, b) => b.publishDate.localeCompare(a.publishDate));
        setNews(loaded);
        LocalDataService.saveNews(loaded);
      }

      // 5. Events
      if (eventsSnap && !eventsSnap.empty) {
        const loaded = eventsSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as EventItem);
        loaded.sort((a, b) => a.eventDate.localeCompare(b.eventDate));
        setEvents(loaded);
        LocalDataService.saveEvents(loaded);
      }

      // 6. Important links
      if (linksSnap && !linksSnap.empty) {
        const loaded = linksSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as ImportantLink);
        loaded.sort((a, b) => a.order - b.order);
        setImportantLinks(loaded);
        LocalDataService.saveImportantLinks(loaded);
      }

      // 7. Gallery: server CMS store is authoritative once admin adds/edits/deletes;
      // always filter out deletedIds so stale Firestore records never resurrect deleted photos.
      if (serverGallery?.initialized) {
        const resolved = serverGallery.items.filter((g) => !deletedGallerySet.has(g.id));
        setGallery(resolved);
        LocalDataService.saveGallery(resolved);
      } else if (gallerySnap && !gallerySnap.empty) {
        const loaded = gallerySnap.docs
          .map((d) => ({ id: d.id, ...d.data() }) as GalleryItem)
          .filter((g) => !deletedGallerySet.has(g.id));
        setGallery(loaded);
        LocalDataService.saveGallery(loaded);
      } else {
        const localFiltered = LocalDataService.getGallery().filter((g) => !deletedGallerySet.has(g.id));
        setGallery(localFiltered);
        LocalDataService.saveGallery(localFiltered);
      }

      // 8. If admin, fetch inquiries
      if (isAdmin) {
        try {
          const inqSnap = await getDocs(collection(db, 'inquiries'));
          if (!inqSnap.empty) {
            const loaded = inqSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as ContactInquiry);
            loaded.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
            setInquiries(loaded);
            LocalDataService.saveInquiries(loaded);
          }
        } catch {
          // Ignore non-fatal inquiry read error
        }
      }

      // 9. Fetch online digital library books
      try {
        const booksSnap = await getDocs(collection(db, 'libraryBooks'));
        if (!booksSnap.empty) {
          const loaded = booksSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as LibraryBook);
          loaded.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
          setLibraryBooks(loaded);
          LocalDataService.saveLibraryBooks(loaded);
        } else {
          setLibraryBooks(LocalDataService.getLibraryBooks());
        }
      } catch (bookErr) {
        setLibraryBooks(LocalDataService.getLibraryBooks());
      }

      setIsLocalStorageMode(false);
    } catch (err: any) {
      console.info('Firestore operating with resilient local storage fallback:', err?.message || err);
      setIsLocalStorageMode(true);
      // Fallback seamlessly to server CMS store + cached local storage
      setSiteSettings(LocalDataService.getSiteSettings());
      const mergedDepts = applyDepartmentOverrides(LocalDataService.getDepartments(), serverDeptOverrides);
      setDepartments(mergedDepts);
      LocalDataService.saveDepartments(mergedDepts);
      setNotices(LocalDataService.getNotices());
      setNews(LocalDataService.getNews());
      setEvents(LocalDataService.getEvents());
      setImportantLinks(LocalDataService.getImportantLinks());
      const resolvedGallery = serverGallery?.initialized
        ? serverGallery.items.filter((g) => !deletedGallerySet.has(g.id))
        : LocalDataService.getGallery().filter((g) => !deletedGallerySet.has(g.id));
      setGallery(resolvedGallery);
      LocalDataService.saveGallery(resolvedGallery);
      setInquiries(LocalDataService.getInquiries());
      setLibraryBooks(LocalDataService.getLibraryBooks());
    } finally {
      setIsLoading(false);
    }
  }, [isAdmin, fetchServerCmsState]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Live real-time sync so public pages immediately reflect admin photo additions, edits, and deletions
  const syncServerMediaOnly = useCallback(async () => {
    const { serverGallery, serverDeptOverrides } = await fetchServerCmsState();
    if (serverGallery) {
      const mergedDeletedIds = Array.from(
        new Set([...serverGallery.deletedIds, ...LocalDataService.getDeletedGalleryIds()])
      );
      if (mergedDeletedIds.length > 0) {
        LocalDataService.saveDeletedGalleryIds(mergedDeletedIds);
      }
      const deletedSet = new Set(mergedDeletedIds);
      if (serverGallery.initialized) {
        const resolved = serverGallery.items.filter((g) => !deletedSet.has(g.id));
        galleryRef.current = resolved;
        setGallery(resolved);
        LocalDataService.saveGallery(resolved);
      } else if (mergedDeletedIds.length > 0) {
        const filtered = galleryRef.current.filter((g) => !deletedSet.has(g.id));
        galleryRef.current = filtered;
        setGallery(filtered);
        LocalDataService.saveGallery(filtered);
      }
    }
    if (serverDeptOverrides && Object.keys(serverDeptOverrides).length > 0) {
      setDepartments((prev) => {
        const merged = applyDepartmentOverrides(prev, serverDeptOverrides);
        LocalDataService.saveDepartments(merged);
        return merged;
      });
    }
  }, [fetchServerCmsState]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    let eventSource: EventSource | null = null;
    if (typeof EventSource !== 'undefined') {
      try {
        eventSource = new EventSource('/api/cms/events');
        eventSource.onmessage = (event) => {
          try {
            const payload = JSON.parse(event.data) as { resource?: string };
            if (payload.resource === 'gallery' || payload.resource === 'departments') {
              void syncServerMediaOnly();
            }
          } catch {
            // Ignore malformed keepalive frames
          }
        };
      } catch {
        // Fallback cleanly if SSE unavailable
      }
    }

    const handleStorageSync = (e: StorageEvent) => {
      if (
        e.key === 'kct_dev_gallery' ||
        e.key === 'kct_dev_deleted_gallery_ids' ||
        e.key === 'kct_dev_departments'
      ) {
        void syncServerMediaOnly();
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void syncServerMediaOnly();
      }
    };

    window.addEventListener('storage', handleStorageSync);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      eventSource?.close();
      window.removeEventListener('storage', handleStorageSync);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [syncServerMediaOnly]);

  // Reset to defaults
  const resetToDefaults = () => {
    LocalDataService.resetToDefaults();
    setSiteSettings(INITIAL_SITE_SETTINGS);
    setDepartments(INITIAL_DEPARTMENTS);
    setNotices(INITIAL_NOTICES);
    setNews(INITIAL_NEWS);
    setEvents(INITIAL_EVENTS);
    setImportantLinks(INITIAL_IMPORTANT_LINKS);
    setGallery(INITIAL_GALLERY);
    setInquiries([]);
    setLibraryBooks(INITIAL_LIBRARY_BOOKS);
    LocalDataService.saveLibraryBooks(INITIAL_LIBRARY_BOOKS);
  };

  // Notice CRUD
  const createNotice = async (data: Omit<Notice, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> => {
    const id = `notice-${Date.now()}`;
    const timestamp = new Date().toISOString();
    const newNotice: Notice = {
      ...data,
      id,
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    const updated = [newNotice, ...notices];
    setNotices(updated);
    LocalDataService.saveNotices(updated);

    if (isFirebaseActive && db) {
      try {
        await setDoc(doc(db, 'notices', id), newNotice);
      } catch (e) {
        console.warn('Saved to LocalStorage (Firestore sync unavailable):', e);
      }
    }
    return id;
  };

  const updateNotice = async (id: string, data: Partial<Notice>): Promise<void> => {
    const timestamp = new Date().toISOString();
    const updatePayload = {
      ...data,
      updatedAt: timestamp,
    };

    const updated = notices.map((n) => (n.id === id ? { ...n, ...updatePayload } : n));
    setNotices(updated);
    LocalDataService.saveNotices(updated);

    if (isFirebaseActive && db) {
      try {
        await updateDoc(doc(db, 'notices', id), updatePayload);
      } catch (e) {
        console.warn('Updated in LocalStorage (Firestore sync unavailable):', e);
      }
    }
  };

  const deleteNotice = async (id: string): Promise<void> => {
    const updated = notices.filter((n) => n.id !== id);
    setNotices(updated);
    LocalDataService.saveNotices(updated);

    if (isFirebaseActive && db) {
      try {
        await deleteDoc(doc(db, 'notices', id));
      } catch (e) {
        console.warn('Deleted from LocalStorage (Firestore sync unavailable):', e);
      }
    }
  };

  // News CRUD
  const createNews = async (data: Omit<NewsArticle, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> => {
    const id = `news-${Date.now()}`;
    const timestamp = new Date().toISOString();
    const newItem: NewsArticle = {
      ...data,
      id,
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    const updated = [newItem, ...news];
    setNews(updated);
    LocalDataService.saveNews(updated);

    if (isFirebaseActive && db) {
      try {
        await setDoc(doc(db, 'news', id), newItem);
      } catch (e) {
        console.warn('Saved news to LocalStorage:', e);
      }
    }
    return id;
  };

  const updateNews = async (id: string, data: Partial<NewsArticle>): Promise<void> => {
    const timestamp = new Date().toISOString();
    const updatePayload = {
      ...data,
      updatedAt: timestamp,
    };

    const updated = news.map((n) => (n.id === id ? { ...n, ...updatePayload } : n));
    setNews(updated);
    LocalDataService.saveNews(updated);

    if (isFirebaseActive && db) {
      try {
        await updateDoc(doc(db, 'news', id), updatePayload);
      } catch (e) {
        console.warn('Updated news in LocalStorage:', e);
      }
    }
  };

  const deleteNews = async (id: string): Promise<void> => {
    const updated = news.filter((n) => n.id !== id);
    setNews(updated);
    LocalDataService.saveNews(updated);

    if (isFirebaseActive && db) {
      try {
        await deleteDoc(doc(db, 'news', id));
      } catch (e) {
        console.warn('Deleted news from LocalStorage:', e);
      }
    }
  };

  // Event CRUD
  const createEvent = async (data: Omit<EventItem, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> => {
    const id = `event-${Date.now()}`;
    const timestamp = new Date().toISOString();
    const newEvent: EventItem = {
      ...data,
      id,
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    const updated = [...events, newEvent].sort((a, b) => a.eventDate.localeCompare(b.eventDate));
    setEvents(updated);
    LocalDataService.saveEvents(updated);

    if (isFirebaseActive && db) {
      try {
        await setDoc(doc(db, 'events', id), newEvent);
      } catch (e) {
        console.warn('Saved event to LocalStorage:', e);
      }
    }
    return id;
  };

  const updateEvent = async (id: string, data: Partial<EventItem>): Promise<void> => {
    const timestamp = new Date().toISOString();
    const updatePayload = {
      ...data,
      updatedAt: timestamp,
    };

    const updated = events.map((e) => (e.id === id ? { ...e, ...updatePayload } : e));
    setEvents(updated);
    LocalDataService.saveEvents(updated);

    if (isFirebaseActive && db) {
      try {
        await updateDoc(doc(db, 'events', id), updatePayload);
      } catch (e) {
        console.warn('Updated event in LocalStorage:', e);
      }
    }
  };

  const deleteEvent = async (id: string): Promise<void> => {
    const updated = events.filter((e) => e.id !== id);
    setEvents(updated);
    LocalDataService.saveEvents(updated);

    if (isFirebaseActive && db) {
      try {
        await deleteDoc(doc(db, 'events', id));
      } catch (e) {
        console.warn('Deleted event from LocalStorage:', e);
      }
    }
  };

  // Department Update
  const updateDepartment = async (id: string, data: Partial<DepartmentInfo>): Promise<void> => {
    const timestamp = new Date().toISOString();
    const updatePayload = {
      ...data,
      updatedAt: timestamp,
    };

    const updated = departments.map((d) => (d.id === id ? { ...d, ...updatePayload } : d));
    setDepartments(updated);
    LocalDataService.saveDepartments(updated);

    if (adminToken) {
      try {
        await fetch(`/api/admin/departments/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminToken}`
          },
          body: JSON.stringify({ updates: updatePayload })
        });
      } catch (e) {
        console.warn('Department server sync unavailable:', e);
      }
    }

    if (isFirebaseActive && db && auth?.currentUser) {
      try {
        await updateDoc(doc(db, 'departments', id), updatePayload);
      } catch (e) {
        console.warn('Updated department in LocalStorage:', e);
      }
    }
  };

  // Settings Update
  const updateSettings = async (data: Partial<SiteSetting>): Promise<void> => {
    const timestamp = new Date().toISOString();
    const updatePayload = {
      ...data,
      updatedAt: timestamp,
    };

    const updated = { ...siteSettings, ...updatePayload };
    setSiteSettings(updated);
    LocalDataService.saveSiteSettings(updated);

    if (isFirebaseActive && db) {
      try {
        await updateDoc(doc(db, 'siteSettings', siteSettings.id || 'general'), updatePayload);
      } catch (e) {
        console.warn('Updated settings in LocalStorage:', e);
      }
    }
  };

  // Gallery CRUD (server-authoritative when adminToken is active so public pages update immediately)
  const createGalleryItem = async (data: Omit<GalleryItem, 'id' | 'createdAt'>): Promise<string> => {
    const id = `gal-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const timestamp = new Date().toISOString();
    const newItem: GalleryItem = {
      ...data,
      id,
      createdAt: timestamp,
    };

    const currentSnapshot = [...galleryRef.current];
    let nextItems: GalleryItem[] = [newItem, ...currentSnapshot];

    if (adminToken) {
      const res = await fetch('/api/admin/gallery', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`
        },
        body: JSON.stringify({ item: newItem, currentItems: currentSnapshot })
      });
      const resData = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 401) {
          throw new Error('Your admin session expired. Please sign in again.');
        }
        throw new Error(resData?.error || 'Failed to publish photo to server.');
      }
      if (Array.isArray(resData.items)) {
        nextItems = resData.items as GalleryItem[];
      }
    }

    galleryRef.current = nextItems;
    setGallery(nextItems);
    LocalDataService.removeDeletedGalleryId(id);
    LocalDataService.saveGallery(nextItems);

    if (isFirebaseActive && db && auth?.currentUser) {
      try {
        await setDoc(doc(db, 'gallery', id), newItem);
      } catch (e) {
        console.warn('Saved gallery item in LocalStorage:', e);
      }
    }
    return id;
  };

  const deleteGalleryItem = async (id: string): Promise<void> => {
    const currentSnapshot = [...galleryRef.current];
    let nextItems: GalleryItem[] = currentSnapshot.filter((g) => g.id !== id);

    if (adminToken) {
      const res = await fetch(`/api/admin/gallery/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`
        },
        body: JSON.stringify({ currentItems: currentSnapshot })
      });
      const resData = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 401) {
          throw new Error('Your admin session expired. Please sign in again.');
        }
        throw new Error(resData?.error || 'Failed to delete photo on server.');
      }
      if (Array.isArray(resData.items)) {
        nextItems = resData.items as GalleryItem[];
      }
    }

    galleryRef.current = nextItems;
    setGallery(nextItems);
    LocalDataService.addDeletedGalleryId(id);
    LocalDataService.saveGallery(nextItems);

    if (isFirebaseActive && db && auth?.currentUser) {
      try {
        await deleteDoc(doc(db, 'gallery', id));
      } catch (e) {
        console.warn('Deleted gallery item from LocalStorage:', e);
      }
    }
  };

  const updateGalleryItem = async (id: string, data: Partial<GalleryItem>): Promise<void> => {
    const currentSnapshot = [...galleryRef.current];
    let nextItems: GalleryItem[] = currentSnapshot.map((g) => (g.id === id ? { ...g, ...data } : g));

    if (adminToken) {
      const res = await fetch(`/api/admin/gallery/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`
        },
        body: JSON.stringify({ updates: data, currentItems: currentSnapshot })
      });
      const resData = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 401) {
          throw new Error('Your admin session expired. Please sign in again.');
        }
        throw new Error(resData?.error || 'Failed to update photo on server.');
      }
      if (Array.isArray(resData.items)) {
        nextItems = resData.items as GalleryItem[];
      }
    }

    galleryRef.current = nextItems;
    setGallery(nextItems);
    LocalDataService.saveGallery(nextItems);

    if (isFirebaseActive && db && auth?.currentUser) {
      try {
        await updateDoc(doc(db, 'gallery', id), data);
      } catch (e) {
        console.warn('Updated gallery item in LocalStorage:', e);
      }
    }
  };

  // Important Link CRUD
  const createImportantLink = async (data: Omit<ImportantLink, 'id'>): Promise<string> => {
    const id = `link-${Date.now()}`;
    const newLink: ImportantLink = {
      ...data,
      id,
    };

    const updated = [...importantLinks, newLink].sort((a, b) => a.order - b.order);
    setImportantLinks(updated);
    LocalDataService.saveImportantLinks(updated);

    if (isFirebaseActive && db) {
      try {
        await setDoc(doc(db, 'importantLinks', id), newLink);
      } catch (e) {
        console.warn('Saved important link in LocalStorage:', e);
      }
    }
    return id;
  };

  const deleteImportantLink = async (id: string): Promise<void> => {
    const updated = importantLinks.filter((l) => l.id !== id);
    setImportantLinks(updated);
    LocalDataService.saveImportantLinks(updated);

    if (isFirebaseActive && db) {
      try {
        await deleteDoc(doc(db, 'importantLinks', id));
      } catch (e) {
        console.warn('Deleted link from LocalStorage:', e);
      }
    }
  };

  // Public Contact Form Submission
  const submitContactInquiry = async (
    data: Omit<ContactInquiry, 'id' | 'createdAt' | 'status'>
  ): Promise<string> => {
    const id = `inq-${Date.now()}`;
    const timestamp = new Date().toISOString();
    const newInquiry: ContactInquiry = {
      ...data,
      id,
      createdAt: timestamp,
      status: 'new',
    };

    const updated = [newInquiry, ...inquiries];
    setInquiries(updated);
    LocalDataService.saveInquiries(updated);

    if (isFirebaseActive && db) {
      try {
        await setDoc(doc(db, 'inquiries', id), newInquiry);
      } catch (e) {
        console.warn('Saved contact inquiry in LocalStorage:', e);
      }
    }
    return id;
  };

  // Online Digital Library CRUD Operations
  const createLibraryBook = async (
    data: Omit<LibraryBook, 'id' | 'createdAt' | 'updatedAt' | 'downloadCount'>
  ): Promise<string> => {
    const id = `book-${Date.now()}`;
    const timestamp = new Date().toISOString();
    const newBook: LibraryBook = {
      ...data,
      id,
      downloadCount: 0,
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    const updated = [newBook, ...libraryBooks];
    setLibraryBooks(updated);
    LocalDataService.saveLibraryBooks(updated);

    if (isFirebaseActive && db) {
      try {
        await setDoc(doc(db, 'libraryBooks', id), newBook);
      } catch (e) {
        console.warn('Saved book to LocalStorage:', e);
      }
    }
    return id;
  };

  const updateLibraryBook = async (id: string, data: Partial<LibraryBook>): Promise<void> => {
    const timestamp = new Date().toISOString();
    const updated = libraryBooks.map((b) => (b.id === id ? { ...b, ...data, updatedAt: timestamp } : b));
    setLibraryBooks(updated);
    LocalDataService.saveLibraryBooks(updated);

    if (isFirebaseActive && db) {
      try {
        await updateDoc(doc(db, 'libraryBooks', id), { ...data, updatedAt: timestamp });
      } catch (e) {
        console.warn('Updated book in LocalStorage:', e);
      }
    }
  };

  const deleteLibraryBook = async (id: string): Promise<void> => {
    const updated = libraryBooks.filter((b) => b.id !== id);
    setLibraryBooks(updated);
    LocalDataService.saveLibraryBooks(updated);

    if (isFirebaseActive && db) {
      try {
        await deleteDoc(doc(db, 'libraryBooks', id));
      } catch (e) {
        console.warn('Deleted book from LocalStorage:', e);
      }
    }
  };

  const incrementBookDownloadCount = async (id: string): Promise<void> => {
    const target = libraryBooks.find((b) => b.id === id);
    const newCount = (target?.downloadCount || 0) + 1;
    const timestamp = new Date().toISOString();
    const updated = libraryBooks.map((b) => (b.id === id ? { ...b, downloadCount: newCount, updatedAt: timestamp } : b));
    setLibraryBooks(updated);
    LocalDataService.saveLibraryBooks(updated);

    if (isFirebaseActive && db) {
      try {
        await updateDoc(doc(db, 'libraryBooks', id), { downloadCount: newCount, updatedAt: timestamp });
      } catch (e) {
        // Local count updated
      }
    }
  };

  return (
    <CollegeDataContext.Provider
      value={{
        siteSettings,
        departments,
        notices,
        news,
        events,
        importantLinks,
        gallery,
        inquiries,
        libraryBooks,
        isLoading,
        error,
        isLocalStorageMode,
        resetToDefaults,
        refreshData: fetchData,
        createNotice,
        updateNotice,
        deleteNotice,
        createNews,
        updateNews,
        deleteNews,
        createEvent,
        updateEvent,
        deleteEvent,
        updateDepartment,
        updateSettings,
        createGalleryItem,
        updateGalleryItem,
        deleteGalleryItem,
        createImportantLink,
        deleteImportantLink,
        createLibraryBook,
        updateLibraryBook,
        deleteLibraryBook,
        incrementBookDownloadCount,
        submitContactInquiry
      }}
    >
      {children}
    </CollegeDataContext.Provider>
  );
};

export function useCollegeData(): CollegeDataContextType {
  const context = useContext(CollegeDataContext);
  if (!context) {
    throw new Error('useCollegeData must be used within a CollegeDataProvider');
  }
  return context;
}
