import React, { useState } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.tsx';
import { useCollegeData } from '../../context/CollegeDataContext.tsx';
import { Emblem } from '../../components/common/Emblem.tsx';
import { calculateDashboardStats, formatIndianDate, isValidEmail, isValidUrl } from '../../utils/formatters.ts';
import { 
  PRESET_REAL_CAMPUS_PHOTOS, 
  type PresetCampusPhoto,
  PRESET_DEPARTMENT_PEOPLE,
  type PresetDepartmentPerson,
  INITIAL_DEPARTMENTS
} from '../../services/seedData.ts';
import type { 
  Notice, 
  NewsArticle, 
  EventItem, 
  DepartmentInfo, 
  DepartmentPerson,
  DepartmentPersonCategory,
  SiteSetting, 
  ImportantLink, 
  GalleryItem,
  NoticeCategory 
} from '../../types/index.ts';
import { 
  LayoutDashboard, 
  FileText, 
  Newspaper, 
  Calendar, 
  GraduationCap, 
  Image as ImageIcon, 
  Link as LinkIcon, 
  Settings, 
  MessageSquare, 
  LogOut, 
  Plus, 
  Trash2, 
  Edit3, 
  CheckCircle, 
  AlertCircle, 
  Pin, 
  ExternalLink, 
  X, 
  Menu,
  ShieldCheck,
  Save,
  Clock,
  ClipboardCheck,
  BookOpen,
  Camera,
  Upload,
  Sparkles,
  RefreshCw,
  Eye,
  Check,
  ImagePlus,
  CheckCircle2,
  RotateCcw,
  Users,
  Award,
  Star
} from 'lucide-react';
import { AttendanceManagement } from '../../components/admin/AttendanceManagement.tsx';
import { LibraryManagement } from '../../components/admin/LibraryManagement.tsx';
import { VtuResultsManagement } from '../../components/admin/VtuResultsManagement.tsx';

type AdminTab = 
  | 'overview'
  | 'attendance'
  | 'library'
  | 'vtu'
  | 'notices'
  | 'news'
  | 'events'
  | 'departments'
  | 'gallery'
  | 'links'
  | 'settings'
  | 'inquiries';

export const AdminDashboard: React.FC = () => {
  const { currentUser, isAdmin, signOut, isLoading: authLoading } = useAuth();
  const { 
    notices, 
    news, 
    events, 
    departments, 
    siteSettings, 
    importantLinks, 
    gallery, 
    inquiries,
    libraryBooks,
    isLocalStorageMode,
    resetToDefaults,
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
    deleteImportantLink
  } = useCollegeData();

  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab') as AdminTab;
  const [activeTab, setActiveTab] = useState<AdminTab>(
    tabParam && ['overview', 'attendance', 'library', 'vtu', 'notices', 'news', 'events', 'departments', 'gallery', 'links', 'settings', 'inquiries'].includes(tabParam)
      ? tabParam
      : 'overview'
  );
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // Status feedback
  const [successToast, setSuccessToast] = useState<string | null>(null);
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  // Delete Confirmation Modal
  const [deleteConfirmation, setDeleteConfirmation] = useState<{
    isOpen: boolean;
    type: 'notice' | 'news' | 'event' | 'gallery' | 'link';
    id: string;
    title: string;
  } | null>(null);

  // Sign out confirmation modal
  const [showSignOutConfirm, setShowSignOutConfirm] = useState(false);

  // Modal / Form state for Notice
  const [noticeModalOpen, setNoticeModalOpen] = useState(false);
  const [editingNoticeId, setEditingNoticeId] = useState<string | null>(null);
  const [noticeForm, setNoticeForm] = useState({
    title: '',
    description: '',
    category: 'Academic' as NoticeCategory,
    status: 'published' as 'published' | 'draft',
    publishDate: new Date().toISOString().split('T')[0],
    expiryDate: '',
    documentUrl: '',
    attachmentName: '',
    isPinned: false
  });

  // Modal / Form state for News
  const [newsModalOpen, setNewsModalOpen] = useState(false);
  const [editingNewsId, setEditingNewsId] = useState<string | null>(null);
  const [newsForm, setNewsForm] = useState({
    title: '',
    description: '',
    category: 'Campus',
    status: 'published' as 'published' | 'draft',
    publishDate: new Date().toISOString().split('T')[0]
  });

  // Modal / Form state for Events
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [eventForm, setEventForm] = useState({
    title: '',
    description: '',
    eventDate: new Date().toISOString().split('T')[0],
    venue: '',
    status: 'published' as 'published' | 'draft'
  });

  // Form state for Department edit & People Collage
  const [selectedDeptId, setSelectedDeptId] = useState<string>(departments[0]?.id || 'dept-cse');
  const currentDept = departments.find((d) => d.id === selectedDeptId) || departments[0];
  const [deptForm, setDeptForm] = useState<DepartmentInfo>(currentDept);

  // Department People Collage Modal & Form State
  const [personModalOpen, setPersonModalOpen] = useState(false);
  const [editingPersonId, setEditingPersonId] = useState<string | null>(null);
  const [personImageMode, setPersonImageMode] = useState<'upload' | 'preset' | 'url'>('upload');
  const [personImageStatus, setPersonImageStatus] = useState<string | null>(null);
  const [personImageError, setPersonImageError] = useState<string | null>(null);
  const [personForm, setPersonForm] = useState<{
    name: string;
    role: string;
    category: DepartmentPersonCategory;
    imageUrl: string;
    badge: string;
    specialization: string;
    bio: string;
    isLead: boolean;
  }>({
    name: '',
    role: '',
    category: 'Faculty',
    imageUrl: '',
    badge: '',
    specialization: '',
    bio: '',
    isLead: false
  });

  // Form state for Site Settings
  const [settingsForm, setSettingsForm] = useState<SiteSetting>(siteSettings);

  // Form state for Important Link
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [linkForm, setLinkForm] = useState({
    title: '',
    url: '',
    category: 'University' as 'University' | 'Statutory' | 'Admissions' | 'Examination' | 'Resources',
    description: '',
    order: 1
  });

  // Form state for Gallery item & Real Image Management
  const [galleryModalOpen, setGalleryModalOpen] = useState(false);
  const [editingGalleryId, setEditingGalleryId] = useState<string | null>(null);
  const [galleryImageMode, setGalleryImageMode] = useState<'upload' | 'preset' | 'url'>('upload');
  const [galleryForm, setGalleryForm] = useState({
    title: '',
    category: 'Campus' as 'Campus' | 'Laboratories' | 'Events' | 'Library' | 'Sports',
    imageUrl: '',
    altText: '',
    status: 'published' as 'published' | 'draft'
  });
  const [imageUploadStatus, setImageUploadStatus] = useState<string | null>(null);
  const [imageUploadError, setImageUploadError] = useState<string | null>(null);
  const [galleryFilterCategory, setGalleryFilterCategory] = useState<string>('All');
  const [gallerySearchTerm, setGallerySearchTerm] = useState<string>('');

  // Handle direct navigation actions (e.g. from Facility cards "Change Image" -> auto-opens real image modal)
  React.useEffect(() => {
    const action = searchParams.get('action');
    const category = searchParams.get('category');
    if (category) {
      setGalleryFilterCategory(category);
    }
    if (action === 'add-photo' || action === 'add-image') {
      setActiveTab('gallery');
      const validCategory =
        category && ['Campus', 'Laboratories', 'Library', 'Events', 'Sports'].includes(category)
          ? (category as any)
          : 'Campus';
      setEditingGalleryId(null);
      setGalleryForm({
        title: '',
        category: validCategory,
        imageUrl: '',
        altText: '',
        status: 'published'
      });
      setGalleryImageMode('upload');
      setImageUploadStatus(null);
      setImageUploadError(null);
      setGalleryModalOpen(true);
    }
  }, [searchParams]);

  // Handle authentication loading state
  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#0B192C] flex items-center justify-center p-4">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-4 border-amber-400 border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="text-xs text-slate-300 font-serif">Verifying Administrator Authorization...</p>
        </div>
      </div>
    );
  }

  // Guard against unauthorized access
  if (!currentUser || !isAdmin) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl p-8 max-w-md w-full text-center space-y-4 shadow-xl">
          <AlertCircle className="w-12 h-12 text-red-600 mx-auto" />
          <h2 className="text-xl font-bold text-slate-900 font-serif">
            Administrator Authorization Required
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            You must be signed in with a pre-authorized administrator account to enter the management dashboard.
          </p>
          <div className="pt-2">
            <Link
              to="/admin/login"
              className="inline-block w-full py-2.5 bg-blue-900 text-white rounded-xl text-xs font-semibold"
            >
              Go to Administrator Login
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Calculate actual database figures
  const metrics = calculateDashboardStats(notices, news, events, inquiries, departments.length);

  // Helper feedback
  const triggerSuccess = (msg: string) => {
    setSuccessToast(msg);
    setTimeout(() => setSuccessToast(null), 4000);
  };
  const triggerError = (msg: string) => {
    setErrorToast(msg);
    setTimeout(() => setErrorToast(null), 5000);
  };

  // Notice handlers
  const handleOpenNoticeModal = (notice?: Notice) => {
    if (notice) {
      setEditingNoticeId(notice.id);
      setNoticeForm({
        title: notice.title,
        description: notice.description,
        category: notice.category,
        status: notice.status,
        publishDate: notice.publishDate,
        expiryDate: notice.expiryDate || '',
        documentUrl: notice.documentUrl || '',
        attachmentName: notice.attachmentName || '',
        isPinned: notice.isPinned || false
      });
    } else {
      setEditingNoticeId(null);
      setNoticeForm({
        title: '',
        description: '',
        category: 'Academic',
        status: 'published',
        publishDate: new Date().toISOString().split('T')[0],
        expiryDate: '',
        documentUrl: '',
        attachmentName: '',
        isPinned: false
      });
    }
    setNoticeModalOpen(true);
  };

  const handleSaveNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noticeForm.title.trim()) {
      triggerError('Notice title is required.');
      return;
    }
    if (!noticeForm.description.trim()) {
      triggerError('Notice description is required.');
      return;
    }

    setIsProcessing(true);
    try {
      if (editingNoticeId) {
        await updateNotice(editingNoticeId, noticeForm);
        triggerSuccess('Notice updated successfully.');
      } else {
        await createNotice({
          ...noticeForm,
          createdBy: currentUser?.email || 'Administrator'
        });
        triggerSuccess('Notice published successfully to public portal.');
      }
      setNoticeModalOpen(false);
    } catch (err: any) {
      triggerError(`Failed to save notice: ${err.message || 'Permission denied'}`);
    } finally {
      setIsProcessing(false);
    }
  };

  // News handlers
  const handleOpenNewsModal = (item?: NewsArticle) => {
    if (item) {
      setEditingNewsId(item.id);
      setNewsForm({
        title: item.title,
        description: item.description,
        category: item.category,
        status: item.status,
        publishDate: item.publishDate
      });
    } else {
      setEditingNewsId(null);
      setNewsForm({
        title: '',
        description: '',
        category: 'Campus',
        status: 'published',
        publishDate: new Date().toISOString().split('T')[0]
      });
    }
    setNewsModalOpen(true);
  };

  const handleSaveNews = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsForm.title.trim() || !newsForm.description.trim()) {
      triggerError('News title and description are required.');
      return;
    }

    setIsProcessing(true);
    try {
      if (editingNewsId) {
        await updateNews(editingNewsId, newsForm);
        triggerSuccess('News article updated.');
      } else {
        await createNews({
          ...newsForm,
          createdBy: currentUser?.email || 'Administrator'
        });
        triggerSuccess('News article published.');
      }
      setNewsModalOpen(false);
    } catch (err: any) {
      triggerError(`Failed to save news: ${err.message || 'Error occurred'}`);
    } finally {
      setIsProcessing(false);
    }
  };

  // Event handlers
  const handleOpenEventModal = (ev?: EventItem) => {
    if (ev) {
      setEditingEventId(ev.id);
      setEventForm({
        title: ev.title,
        description: ev.description,
        eventDate: ev.eventDate,
        venue: ev.venue,
        status: ev.status
      });
    } else {
      setEditingEventId(null);
      setEventForm({
        title: '',
        description: '',
        eventDate: new Date().toISOString().split('T')[0],
        venue: 'College Main Auditorium',
        status: 'published'
      });
    }
    setEventModalOpen(true);
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventForm.title.trim() || !eventForm.venue.trim()) {
      triggerError('Event title and venue are required.');
      return;
    }

    setIsProcessing(true);
    try {
      if (editingEventId) {
        await updateEvent(editingEventId, eventForm);
        triggerSuccess('Event updated successfully.');
      } else {
        await createEvent({
          ...eventForm,
          createdBy: currentUser?.email || 'Administrator'
        });
        triggerSuccess('Event created and published.');
      }
      setEventModalOpen(false);
    } catch (err: any) {
      triggerError(`Failed to save event: ${err.message || 'Error occurred'}`);
    } finally {
      setIsProcessing(false);
    }
  };

  // Department edit handlers
  const handleSelectDept = (id: string) => {
    setSelectedDeptId(id);
    const target = departments.find((d) => d.id === id);
    if (target) setDeptForm(target);
  };

  const handleSaveDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsProcessing(true);
    try {
      await updateDepartment(deptForm.id, deptForm);
      triggerSuccess(`Department ${deptForm.code} updated successfully.`);
    } catch (err: any) {
      triggerError(`Failed to update department: ${err.message || 'Error'}`);
    } finally {
      setIsProcessing(false);
    }
  };

  // Department People Collage Handlers
  const handleOpenAddPerson = () => {
    setEditingPersonId(null);
    setPersonForm({
      name: '',
      role: '',
      category: 'Faculty',
      imageUrl: '',
      badge: '',
      specialization: '',
      bio: '',
      isLead: false
    });
    setPersonImageMode('upload');
    setPersonImageStatus(null);
    setPersonImageError(null);
    setPersonModalOpen(true);
  };

  const handleOpenEditPerson = (person: DepartmentPerson) => {
    setEditingPersonId(person.id);
    setPersonForm({
      name: person.name,
      role: person.role,
      category: person.category,
      imageUrl: person.imageUrl,
      badge: person.badge || '',
      specialization: person.specialization || '',
      bio: person.bio || '',
      isLead: !!person.isLead
    });
    setPersonImageMode(person.imageUrl.startsWith('data:') ? 'upload' : 'url');
    setPersonImageStatus(null);
    setPersonImageError(null);
    setPersonModalOpen(true);
  };

  const handlePersonFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setPersonImageError('Please choose a valid image file (PNG, JPG, WebP).');
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      setPersonImageError('Selected file exceeds 15 MB limit.');
      return;
    }

    setPersonImageError(null);
    setPersonImageStatus('Optimizing image for fast institutional display...');

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 800;
        const MAX_HEIGHT = 800;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_WIDTH) {
            height = Math.round((height * MAX_WIDTH) / width);
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width = Math.round((width * MAX_HEIGHT) / height);
            height = MAX_HEIGHT;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.85);
          setPersonForm((prev) => ({ ...prev, imageUrl: compressedDataUrl }));
          setPersonImageStatus(`Image ready (${Math.round(compressedDataUrl.length / 1024)} KB)`);
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleSavePerson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!personForm.name.trim()) {
      triggerError('Please provide the person or team name.');
      return;
    }
    if (!personForm.role.trim()) {
      triggerError('Please specify the academic role or designation.');
      return;
    }
    if (!personForm.imageUrl.trim()) {
      triggerError('Please select or upload a real photo for the people collage.');
      return;
    }

    setIsProcessing(true);
    try {
      const currentCollage = deptForm.peopleCollage || [];
      let updatedCollage: DepartmentPerson[];

      if (editingPersonId) {
        updatedCollage = currentCollage.map((p) => 
          p.id === editingPersonId 
            ? { ...p, ...personForm, id: p.id }
            : p
        );
      } else {
        const newPerson: DepartmentPerson = {
          id: `${deptForm.code.toLowerCase()}-person-${Date.now()}`,
          ...personForm
        };
        updatedCollage = [...currentCollage, newPerson];
      }

      const updatedDept = {
        ...deptForm,
        peopleCollage: updatedCollage
      };

      setDeptForm(updatedDept);
      await updateDepartment(deptForm.id, { peopleCollage: updatedCollage });
      triggerSuccess(`People collage updated for ${deptForm.name}.`);
      setPersonModalOpen(false);
    } catch (err: any) {
      triggerError(`Failed to save person: ${err.message || 'Unknown error'}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDeletePerson = async (personId: string) => {
    const currentCollage = deptForm.peopleCollage || [];
    const updatedCollage = currentCollage.filter((p) => p.id !== personId);
    const updatedDept = { ...deptForm, peopleCollage: updatedCollage };
    setDeptForm(updatedDept);
    try {
      await updateDepartment(deptForm.id, { peopleCollage: updatedCollage });
      triggerSuccess('Removed person from department collage.');
    } catch (err: any) {
      triggerError(`Failed to remove person: ${err.message || 'Error'}`);
    }
  };

  const handleToggleLeadPerson = async (personId: string) => {
    const currentCollage = deptForm.peopleCollage || [];
    const updatedCollage = currentCollage.map((p) => 
      p.id === personId ? { ...p, isLead: !p.isLead } : p
    );
    setDeptForm({ ...deptForm, peopleCollage: updatedCollage });
    await updateDepartment(deptForm.id, { peopleCollage: updatedCollage });
  };

  const handleRestoreDefaultDepartmentPeople = async () => {
    const initial = INITIAL_DEPARTMENTS.find((d) => d.id === deptForm.id || d.code === deptForm.code);
    if (!initial || !initial.peopleCollage) {
      triggerError('No preset collage found for this department.');
      return;
    }

    setIsProcessing(true);
    try {
      const updatedDept = { ...deptForm, peopleCollage: initial.peopleCollage };
      setDeptForm(updatedDept);
      await updateDepartment(deptForm.id, { peopleCollage: initial.peopleCollage });
      triggerSuccess(`Restored ${initial.peopleCollage.length} authentic people collage photos for ${deptForm.name}.`);
    } catch (err: any) {
      triggerError(`Failed to restore collage: ${err.message || 'Error'}`);
    } finally {
      setIsProcessing(false);
    }
  };

  // Settings handlers
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidEmail(settingsForm.email)) {
      triggerError('Please enter a valid official email address.');
      return;
    }
    setIsProcessing(true);
    try {
      await updateSettings(settingsForm);
      triggerSuccess('Institutional contact settings updated successfully.');
    } catch (err: any) {
      triggerError(`Failed to update settings: ${err.message || 'Error'}`);
    } finally {
      setIsProcessing(false);
    }
  };

  // Gallery & Real Image Management Handlers
  const handleOpenGalleryModal = (item?: GalleryItem) => {
    setImageUploadStatus(null);
    setImageUploadError(null);
    if (item) {
      setEditingGalleryId(item.id);
      setGalleryForm({
        title: item.title,
        category: item.category,
        imageUrl: item.imageUrl,
        altText: item.altText,
        status: item.status
      });
      if (item.imageUrl.startsWith('data:image')) {
        setGalleryImageMode('upload');
      } else if (PRESET_REAL_CAMPUS_PHOTOS.some((p) => p.imageUrl === item.imageUrl)) {
        setGalleryImageMode('preset');
      } else {
        setGalleryImageMode(item.imageUrl ? 'url' : 'upload');
      }
    } else {
      setEditingGalleryId(null);
      setGalleryForm({
        title: '',
        category: 'Campus',
        imageUrl: '',
        altText: '',
        status: 'published'
      });
      setGalleryImageMode('upload');
    }
    setGalleryModalOpen(true);
  };

  const handleImageFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setImageUploadError('Please choose a valid image file (.jpg, .jpeg, .png, or .webp).');
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      setImageUploadError('Selected file exceeds 15 MB limit.');
      return;
    }

    setImageUploadError(null);
    setImageUploadStatus('Optimizing image for fast institutional display...');

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        // High quality proportional canvas compression for lightning-fast loads
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 1400;
        const MAX_HEIGHT = 900;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_WIDTH) {
            height *= MAX_WIDTH / width;
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width *= MAX_HEIGHT / height;
            height = MAX_HEIGHT;
          }
        }

        canvas.width = Math.round(width);
        canvas.height = Math.round(height);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
          const approximateKb = Math.round((dataUrl.length * 3) / 4 / 1024);

          const defaultTitle = file.name
            .replace(/\.[^/.]+$/, '')
            .replace(/[-_]/g, ' ')
            .replace(/\b\w/g, (c) => c.toUpperCase());

          setGalleryForm((prev) => ({
            ...prev,
            imageUrl: dataUrl,
            title: prev.title.trim() ? prev.title : defaultTitle,
            altText: prev.altText.trim()
              ? prev.altText
              : `Real photograph of ${defaultTitle} at K.C.T. Engineering College, Kalaburagi`
          }));
          setImageUploadStatus(`Real image processed successfully (${canvas.width}x${canvas.height}px, ~${approximateKb} KB)`);
        } else {
          const rawUrl = event.target?.result as string;
          setGalleryForm((prev) => ({ ...prev, imageUrl: rawUrl }));
          setImageUploadStatus('Real image loaded from file.');
        }
      };
      img.onerror = () => {
        setImageUploadError('Unable to decode the chosen image file.');
        setImageUploadStatus(null);
      };
      img.src = event.target?.result as string;
    };
    reader.onerror = () => {
      setImageUploadError('Failed to read the file from disk.');
      setImageUploadStatus(null);
    };
    reader.readAsDataURL(file);
  };

  const handleSelectPresetPhoto = (preset: PresetCampusPhoto) => {
    setGalleryForm((prev) => ({
      ...prev,
      imageUrl: preset.imageUrl,
      title: prev.title.trim() ? prev.title : preset.title,
      category: preset.category,
      altText: prev.altText.trim() ? prev.altText : preset.altText
    }));
    setImageUploadStatus(`Applied curated photo: "${preset.title}"`);
    setImageUploadError(null);
  };

  const handleSaveGallery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!galleryForm.title.trim()) {
      triggerError('Please enter an image title.');
      return;
    }
    const payloadToSave = {
      ...galleryForm,
      title: galleryForm.title.trim(),
      altText:
        galleryForm.altText.trim() ||
        `${galleryForm.title.trim()} — K.C.T. Engineering College, Kalaburagi`
    };
    setIsProcessing(true);
    try {
      if (editingGalleryId) {
        await updateGalleryItem(editingGalleryId, payloadToSave);
        triggerSuccess(`Gallery photograph "${payloadToSave.title}" updated on public site.`);
      } else {
        await createGalleryItem(payloadToSave);
        triggerSuccess(`Photograph "${payloadToSave.title}" added and published to public pages.`);
      }
      setGalleryModalOpen(false);
      setEditingGalleryId(null);
      setGalleryForm({
        title: '',
        category: 'Campus',
        imageUrl: '',
        altText: '',
        status: 'published'
      });
      setImageUploadStatus(null);
      setImageUploadError(null);
    } catch (err: any) {
      triggerError(`Failed to save gallery image: ${err.message || 'Error'}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleToggleGalleryStatus = async (item: GalleryItem) => {
    const nextStatus = item.status === 'published' ? 'draft' : 'published';
    try {
      await updateGalleryItem(item.id, { status: nextStatus });
      triggerSuccess(`Image status updated to ${nextStatus}.`);
    } catch (err: any) {
      triggerError(`Could not update status: ${err.message || 'Error'}`);
    }
  };

  const handleRestoreDefaultRealPhotos = async () => {
    setIsProcessing(true);
    try {
      for (const preset of PRESET_REAL_CAMPUS_PHOTOS) {
        const existing = gallery.find((g) => g.title === preset.title || g.imageUrl === preset.imageUrl);
        if (!existing) {
          await createGalleryItem({
            title: preset.title,
            category: preset.category,
            imageUrl: preset.imageUrl,
            altText: preset.altText,
            status: 'published'
          });
        }
      }
      triggerSuccess('Curated real campus photographs restored successfully.');
    } catch (err: any) {
      triggerError(`Failed to restore photos: ${err.message || 'Error'}`);
    } finally {
      setIsProcessing(false);
    }
  };

  // Important Link handlers
  const handleSaveLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkForm.title.trim() || !isValidUrl(linkForm.url)) {
      triggerError('Please enter a valid title and URL (starting with https://).');
      return;
    }
    setIsProcessing(true);
    try {
      await createImportantLink(linkForm);
      triggerSuccess('Resource link added.');
      setLinkModalOpen(false);
      setLinkForm({
        title: '',
        url: '',
        category: 'University',
        description: '',
        order: importantLinks.length + 1
      });
    } catch (err: any) {
      triggerError(`Failed to add link: ${err.message || 'Error'}`);
    } finally {
      setIsProcessing(false);
    }
  };

  // Destructive delete execution
  const handleExecuteDelete = async () => {
    if (!deleteConfirmation) return;
    const { type, id } = deleteConfirmation;

    setIsProcessing(true);
    try {
      if (type === 'notice') await deleteNotice(id);
      if (type === 'news') await deleteNews(id);
      if (type === 'event') await deleteEvent(id);
      if (type === 'gallery') await deleteGalleryItem(id);
      if (type === 'link') await deleteImportantLink(id);
      triggerSuccess('Record deleted successfully.');
      setDeleteConfirmation(null);
    } catch (err: any) {
      triggerError(`Failed to delete record: ${err.message || 'Permission denied'}`);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col md:flex-row">
      
      {/* Toast Notification */}
      {successToast && (
        <div className="fixed top-4 right-4 z-50 bg-emerald-900 text-white px-4 py-3 rounded-xl shadow-lg flex items-center gap-2 text-xs animate-in fade-in">
          <CheckCircle className="w-4 h-4 text-emerald-300 shrink-0" />
          <span>{successToast}</span>
        </div>
      )}

      {errorToast && (
        <div className="fixed top-4 right-4 z-50 bg-red-900 text-white px-4 py-3 rounded-xl shadow-lg flex items-center gap-2 text-xs animate-in fade-in">
          <AlertCircle className="w-4 h-4 text-red-300 shrink-0" />
          <span>{errorToast}</span>
        </div>
      )}

      {/* Mobile Top Bar */}
      <div className="md:hidden bg-[#0B192C] text-white p-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <Emblem size={32} />
          <span className="font-serif font-bold text-sm">K.C.T. Admin Portal</span>
        </div>
        <button
          onClick={() => setMobileSidebarOpen(!mobileSidebarOpen)}
          className="p-2 text-slate-300 hover:text-white rounded-lg hover:bg-slate-800"
          aria-label="Toggle admin sidebar"
        >
          {mobileSidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Sidebar Navigation */}
      <aside className={`
        ${mobileSidebarOpen ? 'block' : 'hidden'} 
        md:block w-full md:w-64 bg-[#0B192C] text-slate-300 shrink-0 flex flex-col justify-between border-r border-slate-800 z-40
      `}>
        <div>
          {/* Institution Header in Sidebar */}
          <div className="p-6 border-b border-slate-800/80">
            <div className="flex items-center gap-3 mb-2">
              <Emblem size={38} className="shrink-0" />
              <div>
                <h1 className="font-serif text-sm font-bold text-white tracking-tight leading-tight">
                  K.C.T. Engineering
                </h1>
                <p className="text-[10px] text-amber-400">Content Administration</p>
              </div>
            </div>
            <div className="text-[11px] text-slate-400 pt-1 truncate">
              Officer: <strong>{currentUser?.email}</strong>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="p-3 space-y-1 text-xs">
            {[
              { id: 'overview', label: 'Overview Metrics', icon: LayoutDashboard },
              { id: 'attendance', label: 'Attendance Management', icon: ClipboardCheck },
              { id: 'library', label: 'E-Library & Books', icon: BookOpen, badge: libraryBooks.length },
              { id: 'vtu', label: 'VTU Results & Marks', icon: Award },
              { id: 'notices', label: 'Notices & Circulars', icon: FileText, badge: notices.length },
              { id: 'news', label: 'News & Announcements', icon: Newspaper, badge: news.length },
              { id: 'events', label: 'Campus Events', icon: Calendar, badge: events.length },
              { id: 'departments', label: 'Academic Departments', icon: GraduationCap },
              { id: 'gallery', label: 'Campus Photos & Gallery', icon: Camera, badge: gallery.length },
              { id: 'links', label: 'Important Links', icon: LinkIcon },
              { id: 'settings', label: 'Site Settings & Contact', icon: Settings },
              { id: 'inquiries', label: 'Visitor Inquiries', icon: MessageSquare, badge: inquiries.filter(i => i.status === 'new').length }
            ].map((item) => {
              const Icon = item.icon;
              const isSelected = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id as AdminTab);
                    setMobileSidebarOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg transition-colors text-left ${
                    isSelected
                      ? 'bg-blue-900/60 text-white font-semibold'
                      : 'hover:bg-slate-800/70 text-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon className={`w-4 h-4 ${isSelected ? 'text-amber-400' : 'text-slate-400'}`} />
                    <span>{item.label}</span>
                  </div>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-amber-300">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer */}
        <div className="p-4 border-t border-slate-800 space-y-2">
          <Link
            to="/"
            className="flex items-center gap-2 px-3 py-2 text-xs text-slate-300 hover:text-white hover:bg-slate-800/60 rounded-lg transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
            <span>Public Website</span>
          </Link>

          <button
            onClick={() => setShowSignOutConfirm(true)}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs text-red-400 hover:text-red-300 hover:bg-red-950/40 rounded-lg transition-colors text-left"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Admin Content Body */}
      <main className="flex-1 p-4 sm:p-8 overflow-y-auto max-w-6xl">
        
        {/* Storage Mode Notice Banner */}
        {isLocalStorageMode && (
          <div className="mb-6 p-4 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-950 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-2xs">
            <div className="flex items-start gap-2.5">
              <span className="p-1 rounded bg-amber-200/80 text-amber-900 font-bold uppercase text-[10px] tracking-wider shrink-0 mt-0.5 sm:mt-0">
                Storage: Local
              </span>
              <div>
                <strong className="block text-amber-900 font-semibold">
                  Temporary Local Storage Mode (Development)
                </strong>
                <p className="text-[11px] text-amber-800 leading-normal mt-0.5">
                  Content modifications are saved in your browser's Local Storage for development and preview on GitHub/Vercel without requiring Firebase configuration. <em>Not production-secure.</em>
                </p>
              </div>
            </div>

            <button
              onClick={() => {
                resetToDefaults();
                triggerSuccess('Local storage reset to verified institutional defaults.');
              }}
              className="px-3 py-1.5 text-[11px] font-semibold text-amber-900 bg-white hover:bg-amber-100 border border-amber-300 rounded-lg shrink-0 transition-colors"
            >
              Reset Data to Defaults
            </button>
          </div>
        )}

        {/* TAB 1: OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="space-y-8">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <h2 className="font-serif text-2xl font-bold text-slate-900">
                  Institutional Content Overview
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  {isLocalStorageMode 
                    ? 'Live figures calculated from active browser local development records.' 
                    : 'Live figures calculated directly from Cloud Firestore database records.'}
                </p>
              </div>

              <button
                onClick={() => handleOpenNoticeModal()}
                className="px-4 py-2 bg-[#0B192C] text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-800 transition-colors"
              >
                <Plus className="w-4 h-4 text-amber-400" />
                <span>Publish New Circular</span>
              </button>
            </div>

            {/* Metrics Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
                <span className="text-xs text-slate-500">Published Notices</span>
                <p className="text-3xl font-mono font-bold text-slate-900 mt-1">{metrics.publishedNotices}</p>
                <span className="text-[11px] text-emerald-700 font-medium mt-1 block">Live on website</span>
              </div>

              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
                <span className="text-xs text-slate-500">Draft Notices</span>
                <p className="text-3xl font-mono font-bold text-slate-900 mt-1">{metrics.draftNotices}</p>
                <span className="text-[11px] text-purple-700 font-medium mt-1 block">Pending publication</span>
              </div>

              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
                <span className="text-xs text-slate-500">Upcoming Events</span>
                <p className="text-3xl font-mono font-bold text-slate-900 mt-1">{metrics.upcomingEvents}</p>
                <span className="text-[11px] text-blue-700 font-medium mt-1 block">Scheduled on campus</span>
              </div>

              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
                <span className="text-xs text-slate-500">Visitor Inquiries</span>
                <p className="text-3xl font-mono font-bold text-slate-900 mt-1">{metrics.inquiriesCount}</p>
                <span className="text-[11px] text-amber-700 font-medium mt-1 block">Unread queries</span>
              </div>
            </div>

            {/* Quick Access to Attendance and Real Campus Photos */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-gradient-to-r from-[#0B192C] via-slate-900 to-[#0B192C] text-white p-6 rounded-2xl border border-slate-800 shadow-sm flex flex-col justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="p-2 rounded-xl bg-amber-400/20 text-amber-300">
                      <ClipboardCheck className="w-5 h-5" />
                    </span>
                    <h3 className="font-serif text-base font-bold text-white">
                      Attendance & Timetable
                    </h3>
                  </div>
                  <p className="text-xs text-slate-300">
                    Roll call registers, student roster, VTU 75% shortage calculations, and customize lecture timings.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveTab('attendance')}
                  className="px-4 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs rounded-xl shadow-xs transition-colors shrink-0 flex items-center justify-between"
                >
                  <span>Open Attendance Module</span>
                  <ExternalLink className="w-4 h-4" />
                </button>
              </div>

              {/* Quick Access to Real Campus Photos */}
              <div className="bg-gradient-to-r from-emerald-950 via-[#0B192C] to-slate-900 text-white p-6 rounded-2xl border border-slate-800 shadow-sm flex flex-col justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="p-2 rounded-xl bg-emerald-500/20 text-emerald-400">
                      <Camera className="w-5 h-5" />
                    </span>
                    <h3 className="font-serif text-base font-bold text-white">
                      Real Campus Photos ({gallery.filter((g) => g.imageUrl).length} Active)
                    </h3>
                  </div>
                  <p className="text-xs text-slate-300">
                    Upload real images from your device, choose from curated collegiate presets, and manage Home poster banner.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveTab('gallery')}
                  className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl shadow-xs transition-colors shrink-0 flex items-center justify-between"
                >
                  <span>Upload & Manage Real Photos</span>
                  <ExternalLink className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Recently Updated Notices */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="font-serif text-lg font-bold text-slate-900">
                  Recent Institutional Notices
                </h3>
                <button
                  onClick={() => setActiveTab('notices')}
                  className="text-xs font-semibold text-blue-900 hover:underline"
                >
                  Manage All Notices
                </button>
              </div>

              <div className="divide-y divide-slate-100">
                {notices.slice(0, 5).map((notice) => (
                  <div key={notice.id} className="py-3 flex items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className={`text-[10px] uppercase font-bold px-1.5 py-0.5 rounded border ${
                          notice.status === 'published' ? 'text-emerald-700 bg-emerald-50 border-emerald-200' : 'text-purple-700 bg-purple-50 border-purple-200'
                        }`}>
                          {notice.status}
                        </span>
                        <span className="text-[10px] text-slate-500">{notice.category}</span>
                        {notice.isPinned && <Pin className="w-3 h-3 text-amber-600 rotate-45" />}
                      </div>
                      <p className="text-xs sm:text-sm font-semibold text-slate-900 line-clamp-1">
                        {notice.title}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => handleOpenNoticeModal(notice)}
                        className="p-1.5 text-slate-600 hover:text-blue-900 hover:bg-slate-100 rounded"
                        title="Edit"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setDeleteConfirmation({
                          isOpen: true,
                          type: 'notice',
                          id: notice.id,
                          title: notice.title
                        })}
                        className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Quick Admin Instructions Card */}
            <div className="p-6 bg-slate-900 text-white rounded-2xl space-y-3">
              <div className="flex items-center gap-2 text-amber-400 text-xs font-bold uppercase tracking-wider">
                <ShieldCheck className="w-4 h-4" />
                <span>Security & Administration Guidelines</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Changes saved here reflect immediately on the live public website. Do not publish unverified admission schedules, fees, or exam circulars. Ensure all documents and notices cite official college or university sanction numbers.
              </p>
            </div>
          </div>
        )}

        {/* TAB: ATTENDANCE MANAGEMENT */}
        {activeTab === 'attendance' && (
          <AttendanceManagement
            currentUserEmail={currentUser?.email}
            triggerSuccess={triggerSuccess}
            triggerError={triggerError}
          />
        )}

        {/* TAB: ONLINE DIGITAL LIBRARY & BOOKS */}
        {activeTab === 'library' && (
          <LibraryManagement
            triggerSuccess={triggerSuccess}
            triggerError={triggerError}
          />
        )}

        {/* TAB: VTU RESULTS & EXAMINATION CELL */}
        {activeTab === 'vtu' && (
          <VtuResultsManagement
            currentUserEmail={currentUser?.email}
            triggerSuccess={triggerSuccess}
            triggerError={triggerError}
          />
        )}

        {/* TAB 2: NOTICES */}
        {activeTab === 'notices' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <h2 className="font-serif text-2xl font-bold text-slate-900">
                  Manage Notices & Circulars
                </h2>
                <p className="text-xs text-slate-500">
                  Create, edit, attach documents, toggle draft/published status, and manage pinned circulars.
                </p>
              </div>

              <button
                onClick={() => handleOpenNoticeModal()}
                className="px-4 py-2.5 bg-[#0B192C] text-white rounded-xl text-xs font-semibold flex items-center gap-2 hover:bg-slate-800 transition-colors shrink-0"
              >
                <Plus className="w-4 h-4 text-amber-400" />
                <span>Create New Notice</span>
              </button>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                    <tr>
                      <th className="p-4">Title</th>
                      <th className="p-4">Category</th>
                      <th className="p-4">Date</th>
                      <th className="p-4">Status</th>
                      <th className="p-4">Attachment</th>
                      <th className="p-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {notices.map((n) => (
                      <tr key={n.id} className="hover:bg-slate-50/60">
                        <td className="p-4 max-w-xs font-medium text-slate-900">
                          <div className="flex items-center gap-1.5">
                            {n.isPinned && <Pin className="w-3 h-3 text-amber-600 rotate-45 shrink-0" />}
                            <span className="truncate">{n.title}</span>
                          </div>
                        </td>
                        <td className="p-4 text-slate-600">{n.category}</td>
                        <td className="p-4 text-slate-500 whitespace-nowrap">{formatIndianDate(n.publishDate)}</td>
                        <td className="p-4">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                            n.status === 'published' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-purple-50 text-purple-800 border border-purple-200'
                          }`}>
                            {n.status}
                          </span>
                        </td>
                        <td className="p-4 text-slate-500 truncate max-w-[140px]">
                          {n.attachmentName || (n.documentUrl ? 'Link Provided' : 'None')}
                        </td>
                        <td className="p-4 text-right space-x-2 whitespace-nowrap">
                          <button
                            onClick={() => handleOpenNoticeModal(n)}
                            className="p-1.5 text-blue-900 hover:bg-blue-50 rounded"
                            title="Edit"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setDeleteConfirmation({
                              isOpen: true,
                              type: 'notice',
                              id: n.id,
                              title: n.title
                            })}
                            className="p-1.5 text-red-600 hover:bg-red-50 rounded"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: NEWS */}
        {activeTab === 'news' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <h2 className="font-serif text-2xl font-bold text-slate-900">
                  Manage News & Announcements
                </h2>
                <p className="text-xs text-slate-500">
                  Campus updates, faculty achievements, and institutional reports.
                </p>
              </div>

              <button
                onClick={() => handleOpenNewsModal()}
                className="px-4 py-2.5 bg-[#0B192C] text-white rounded-xl text-xs font-semibold flex items-center gap-2 hover:bg-slate-800 transition-colors"
              >
                <Plus className="w-4 h-4 text-amber-400" />
                <span>Add News Article</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {news.map((item) => (
                <div key={item.id} className="bg-white p-5 rounded-xl border border-slate-200 flex flex-col justify-between shadow-xs">
                  <div>
                    <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                      <span className="font-semibold text-blue-900 uppercase text-[10px]">{item.category}</span>
                      <span>{formatIndianDate(item.publishDate)}</span>
                    </div>
                    <h3 className="font-serif text-base font-bold text-slate-900 mb-2">{item.title}</h3>
                    <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed">{item.description}</p>
                  </div>

                  <div className="pt-4 border-t border-slate-100 flex items-center justify-between mt-4">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                      item.status === 'published' ? 'bg-emerald-50 text-emerald-800' : 'bg-purple-50 text-purple-800'
                    }`}>
                      {item.status}
                    </span>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleOpenNewsModal(item)}
                        className="p-1.5 text-blue-900 hover:bg-blue-50 rounded text-xs flex items-center gap-1"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        onClick={() => setDeleteConfirmation({
                          isOpen: true,
                          type: 'news',
                          id: item.id,
                          title: item.title
                        })}
                        className="p-1.5 text-red-600 hover:bg-red-50 rounded text-xs flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 4: EVENTS */}
        {activeTab === 'events' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <h2 className="font-serif text-2xl font-bold text-slate-900">
                  Manage Campus Events
                </h2>
                <p className="text-xs text-slate-500">
                  Schedule conferences, technical symposia, and orientation seminars.
                </p>
              </div>

              <button
                onClick={() => handleOpenEventModal()}
                className="px-4 py-2.5 bg-[#0B192C] text-white rounded-xl text-xs font-semibold flex items-center gap-2 hover:bg-slate-800 transition-colors"
              >
                <Plus className="w-4 h-4 text-amber-400" />
                <span>Schedule New Event</span>
              </button>
            </div>

            <div className="space-y-3">
              {events.map((ev) => (
                <div key={ev.id} className="bg-white p-5 rounded-xl border border-slate-200 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 shadow-xs">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-blue-900 bg-blue-50 px-2 py-0.5 rounded">
                        {ev.eventDate}
                      </span>
                      <span className="text-xs text-slate-500">Venue: {ev.venue}</span>
                    </div>
                    <h3 className="font-serif text-base font-bold text-slate-900">{ev.title}</h3>
                    <p className="text-xs text-slate-600 line-clamp-1">{ev.description}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => handleOpenEventModal(ev)}
                      className="px-3 py-1.5 text-xs text-slate-700 hover:text-blue-900 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => setDeleteConfirmation({
                        isOpen: true,
                        type: 'event',
                        id: ev.id,
                        title: ev.title
                      })}
                      className="px-3 py-1.5 text-xs text-red-600 hover:bg-red-50 border border-red-200 rounded-lg"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 5: DEPARTMENTS */}
        {activeTab === 'departments' && (
          <div className="space-y-6">
            <div className="border-b border-slate-200 pb-4">
              <h2 className="font-serif text-2xl font-bold text-slate-900">
                Manage Academic Departments
              </h2>
              <p className="text-xs text-slate-500">
                Edit department overview, laboratories, vision, mission, and sanctioned intake disclosures.
              </p>
            </div>

            {/* Department selector */}
            <div className="flex flex-wrap gap-2">
              {departments.map((dept) => (
                <button
                  key={dept.id}
                  onClick={() => handleSelectDept(dept.id)}
                  className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors ${
                    selectedDeptId === dept.id
                      ? 'bg-blue-900 text-white shadow-xs'
                      : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {dept.code} - {dept.name}
                </button>
              ))}
            </div>

            {/* Department Edit Form */}
            <form onSubmit={handleSaveDepartment} className="bg-white p-8 rounded-2xl border border-slate-200 shadow-xs space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="font-serif text-lg font-bold text-slate-900">
                  Editing: {deptForm.name} ({deptForm.code})
                </h3>
                <span className="text-xs text-slate-400 font-mono">Slug: {deptForm.slug}</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Head of Department (HOD)
                  </label>
                  <input
                    type="text"
                    value={deptForm.headOfDepartment}
                    onChange={(e) => setDeptForm({ ...deptForm, headOfDepartment: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Sanctioned Intake Status
                  </label>
                  <input
                    type="text"
                    value={deptForm.intakeStatus}
                    onChange={(e) => setDeptForm({ ...deptForm, intakeStatus: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Short Description
                </label>
                <input
                  type="text"
                  value={deptForm.shortDescription}
                  onChange={(e) => setDeptForm({ ...deptForm, shortDescription: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Department Overview & Profile
                </label>
                <textarea
                  rows={4}
                  value={deptForm.overview}
                  onChange={(e) => setDeptForm({ ...deptForm, overview: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg leading-relaxed"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Department Vision
                  </label>
                  <textarea
                    rows={3}
                    value={deptForm.vision}
                    onChange={(e) => setDeptForm({ ...deptForm, vision: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Department Mission
                  </label>
                  <textarea
                    rows={3}
                    value={deptForm.mission}
                    onChange={(e) => setDeptForm({ ...deptForm, mission: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Laboratories (comma-separated list)
                </label>
                <input
                  type="text"
                  value={deptForm.laboratories?.join(', ') || ''}
                  onChange={(e) => setDeptForm({ 
                    ...deptForm, 
                    laboratories: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) 
                  })}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isProcessing}
                  className="px-6 py-2.5 bg-blue-900 text-white rounded-xl text-xs font-semibold hover:bg-blue-800 transition-colors flex items-center gap-2"
                >
                  <Save className="w-4 h-4" />
                  <span>Save Department Details</span>
                </button>
              </div>
            </form>

            {/* Department People Collage Management */}
            <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-xs space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                <div>
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-900 mb-1">
                    <Users className="w-4 h-4 text-amber-500" />
                    <span>Department Community & Visual Roster</span>
                  </div>
                  <h3 className="font-serif text-xl font-bold text-slate-900">
                    {deptForm.code} People Collage ({deptForm.peopleCollage?.length || 0} Members)
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Real photographs of professors, lab instructors, student innovators, and research teams displayed in the public collage.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleRestoreDefaultDepartmentPeople}
                    title="Populate with authentic default photo presets"
                    className="px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
                    <span>Restore Defaults</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleOpenAddPerson}
                    className="px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white rounded-xl text-xs font-semibold transition-colors flex items-center gap-2 shadow-xs"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Real Person / Image</span>
                  </button>
                </div>
              </div>

              {/* People Collage Cards Grid */}
              {deptForm.peopleCollage && deptForm.peopleCollage.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {deptForm.peopleCollage.map((person) => (
                    <div 
                      key={person.id}
                      className="border border-slate-200 rounded-xl p-3.5 bg-slate-50/50 flex flex-col justify-between hover:border-blue-300 transition-colors group relative"
                    >
                      <div>
                        {/* Photo + Details Header */}
                        <div className="flex items-start gap-3">
                          <img
                            src={person.imageUrl}
                            alt={person.name}
                            className="w-16 h-16 rounded-lg object-cover ring-1 ring-slate-200 shrink-0 bg-slate-200"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1 mb-1">
                              <span className="text-[10px] font-semibold text-blue-900 bg-blue-100/70 px-1.5 py-0.5 rounded">
                                {person.category}
                              </span>
                              {person.isLead && (
                                <span className="text-[10px] font-semibold text-amber-800 bg-amber-100/70 px-1.5 py-0.5 rounded flex items-center gap-0.5">
                                  <Star className="w-2.5 h-2.5 fill-amber-600 text-amber-600" />
                                  Lead
                                </span>
                              )}
                            </div>
                            <h4 className="font-serif text-sm font-bold text-slate-900 truncate">
                              {person.name}
                            </h4>
                            <p className="text-[11px] text-slate-600 truncate">
                              {person.role}
                            </p>
                            {person.badge && (
                              <p className="text-[10px] text-amber-700 font-mono truncate">
                                {person.badge}
                              </p>
                            )}
                          </div>
                        </div>

                        {person.specialization && (
                          <div className="mt-2.5 text-[11px] text-slate-500 border-t border-slate-200/60 pt-2 truncate">
                            <strong>Focus:</strong> {person.specialization}
                          </div>
                        )}
                      </div>

                      {/* Card Actions */}
                      <div className="mt-3 pt-2.5 border-t border-slate-200/60 flex items-center justify-between text-xs">
                        <button
                          type="button"
                          onClick={() => handleToggleLeadPerson(person.id)}
                          className={`text-[11px] font-medium flex items-center gap-1 ${
                            person.isLead ? 'text-amber-700 font-bold' : 'text-slate-500 hover:text-slate-800'
                          }`}
                        >
                          <Star className={`w-3 h-3 ${person.isLead ? 'fill-amber-500 text-amber-500' : ''}`} />
                          <span>{person.isLead ? 'Featured Lead' : 'Set as Lead'}</span>
                        </button>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenEditPerson(person)}
                            className="p-1.5 text-slate-600 hover:text-blue-900 hover:bg-white rounded-md border border-transparent hover:border-slate-200 transition-colors"
                            title="Edit person details"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeletePerson(person.id)}
                            className="p-1.5 text-red-600 hover:bg-red-50 rounded-md border border-transparent hover:border-red-200 transition-colors"
                            title="Remove from collage"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-8 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200">
                  <Users className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                  <p className="text-xs font-semibold text-slate-800">No people in this department's collage yet</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">Click "Restore Defaults" to load authentic portraits or "Add Real Person" to upload custom photos.</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 6: GALLERY & REAL IMAGE MANAGEMENT */}
        {activeTab === 'gallery' && (
          <div className="space-y-6">
            {/* Header & Main Actions */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-900 mb-1">
                  <Camera className="w-4 h-4 text-amber-500" />
                  <span>Campus Visual Media</span>
                </div>
                <h2 className="font-serif text-2xl font-bold text-slate-900">
                  Manage Campus Gallery & Poster Showcase
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Upload authentic photographs of campus buildings, engineering labs, central library, and campus events.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleRestoreDefaultRealPhotos}
                  disabled={isProcessing}
                  title="Restore verified authentic collegiate photographs for initial campus showcase"
                  className="px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors border border-slate-300"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
                  <span>Restore Curated Photos</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleOpenGalleryModal()}
                  className="px-4 py-2.5 bg-[#0B192C] text-white hover:bg-slate-800 rounded-xl text-xs font-semibold flex items-center gap-2 shadow-sm transition-all"
                >
                  <ImagePlus className="w-4 h-4 text-amber-400" />
                  <span>Upload / Add Real Photo</span>
                </button>
              </div>
            </div>

            {/* Gallery Metrics Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
                <span className="text-[11px] font-medium text-slate-500">Total Gallery Photos</span>
                <p className="text-2xl font-mono font-bold text-slate-900 mt-1">{gallery.length}</p>
                <span className="text-[10px] text-slate-400 mt-0.5 block">Stored in database</span>
              </div>

              <div className="bg-white p-4 rounded-xl border border-emerald-200 bg-emerald-50/20 shadow-2xs">
                <span className="text-[11px] font-medium text-emerald-800 flex items-center gap-1">
                  <Camera className="w-3 h-3 text-emerald-600" />
                  <span>Real Photos Attached</span>
                </span>
                <p className="text-2xl font-mono font-bold text-emerald-900 mt-1">
                  {gallery.filter((g) => g.imageUrl && g.imageUrl.trim() !== '').length}
                </p>
                <span className="text-[10px] text-emerald-700 mt-0.5 block">Verified collegiate images</span>
              </div>

              <div className="bg-white p-4 rounded-xl border border-amber-200 bg-amber-50/20 shadow-2xs">
                <span className="text-[11px] font-medium text-amber-800">Published on Banner</span>
                <p className="text-2xl font-mono font-bold text-amber-900 mt-1">
                  {gallery.filter((g) => g.status === 'published').length}
                </p>
                <span className="text-[10px] text-amber-700 mt-0.5 block">Live in Home Showcase</span>
              </div>

              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
                <span className="text-[11px] font-medium text-slate-500">Laboratories & Facilities</span>
                <p className="text-2xl font-mono font-bold text-slate-900 mt-1">
                  {gallery.filter((g) => g.category === 'Laboratories').length}
                </p>
                <span className="text-[10px] text-slate-400 mt-0.5 block">CSE, ME, ECE labs</span>
              </div>
            </div>

            {/* Filter and Search Bar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-200 shadow-2xs">
              <div className="flex flex-wrap items-center gap-1.5">
                {['All', 'Campus', 'Laboratories', 'Library', 'Events', 'Sports'].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setGalleryFilterCategory(cat)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      galleryFilterCategory === cat
                        ? 'bg-[#0B192C] text-white font-semibold'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="relative min-w-[200px]">
                <input
                  type="text"
                  placeholder="Search photo title or alt text..."
                  value={gallerySearchTerm}
                  onChange={(e) => setGallerySearchTerm(e.target.value)}
                  className="w-full pl-3 pr-8 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:outline-hidden focus:ring-1 focus:ring-blue-900"
                />
                {gallerySearchTerm && (
                  <button
                    type="button"
                    onClick={() => setGallerySearchTerm('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Gallery Cards Grid */}
            {(() => {
              const filtered = gallery.filter((item) => {
                const matchesCategory =
                  galleryFilterCategory === 'All' ||
                  item.category.toLowerCase() === galleryFilterCategory.toLowerCase();
                const matchesSearch =
                  !gallerySearchTerm.trim() ||
                  item.title.toLowerCase().includes(gallerySearchTerm.toLowerCase()) ||
                  item.altText.toLowerCase().includes(gallerySearchTerm.toLowerCase());
                return matchesCategory && matchesSearch;
              });

              if (filtered.length === 0) {
                return (
                  <div className="bg-white p-12 text-center rounded-2xl border border-dashed border-slate-300 space-y-3">
                    <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mx-auto text-slate-400">
                      <ImageIcon className="w-6 h-6" />
                    </div>
                    <h3 className="font-serif text-base font-bold text-slate-800">
                      No photographs match the active filter
                    </h3>
                    <p className="text-xs text-slate-500 max-w-sm mx-auto">
                      Adjust your search or category filter, or upload a new real photo to the gallery.
                    </p>
                    <div className="flex justify-center gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          setGalleryFilterCategory('All');
                          setGallerySearchTerm('');
                        }}
                        className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs rounded-lg font-medium"
                      >
                        Clear Filters
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenGalleryModal()}
                        className="px-3.5 py-1.5 bg-[#0B192C] text-white text-xs rounded-lg font-semibold flex items-center gap-1.5"
                      >
                        <ImagePlus className="w-3.5 h-3.5 text-amber-400" />
                        <span>Upload Real Photo</span>
                      </button>
                    </div>
                  </div>
                );
              }

              return (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {filtered.map((item) => {
                    const hasRealImage = Boolean(item.imageUrl && item.imageUrl.trim() !== '');
                    const isDataUrl = hasRealImage && item.imageUrl.startsWith('data:image');

                    return (
                      <div
                        key={item.id}
                        className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between group"
                      >
                        <div>
                          {/* Image Thumbnail Frame */}
                          <div className="relative h-44 w-full bg-slate-950 overflow-hidden">
                            {hasRealImage ? (
                              <img
                                src={item.imageUrl}
                                alt={item.altText || item.title}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                onError={(e) => {
                                  (e.target as HTMLElement).style.display = 'none';
                                }}
                              />
                            ) : (
                              <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center bg-slate-900 text-slate-400">
                                <ImageIcon className="w-8 h-8 text-slate-600 mb-1" />
                                <span className="text-[11px] font-medium text-slate-400">
                                  Campus Illustration Placeholder
                                </span>
                                <span className="text-[10px] text-slate-500">
                                  Click Edit to upload a real photograph
                                </span>
                              </div>
                            )}

                            {/* Category Badge */}
                            <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                              <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-950 bg-amber-400 rounded shadow-xs font-mono">
                                {item.category}
                              </span>
                            </div>

                            {/* Real Photo / Illustration Tag */}
                            <div className="absolute top-2.5 right-2.5">
                              {hasRealImage ? (
                                <span className="px-2 py-0.5 text-[10px] font-semibold text-emerald-100 bg-emerald-950/80 backdrop-blur-xs border border-emerald-400/40 rounded flex items-center gap-1">
                                  <Camera className="w-2.5 h-2.5 text-emerald-400" />
                                  <span>{isDataUrl ? 'Uploaded File' : 'Real Photo'}</span>
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 text-[10px] font-medium text-slate-300 bg-slate-950/80 backdrop-blur-xs rounded">
                                  Illustration
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Details */}
                          <div className="p-4 space-y-2">
                            <h4 className="font-serif font-bold text-sm text-slate-900 line-clamp-1">
                              {item.title}
                            </h4>
                            <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                              {item.altText}
                            </p>
                            {hasRealImage && (
                              <div className="pt-1 flex items-center justify-between text-[10px] text-slate-400 border-t border-slate-100">
                                <span className="truncate max-w-[200px]">
                                  {isDataUrl ? 'Embedded High-Res Base64' : item.imageUrl}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Card Bottom Controls */}
                        <div className="p-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => handleToggleGalleryStatus(item)}
                            title="Toggle between published on website or saved as draft"
                            className={`px-2 py-1 rounded text-[10px] font-semibold flex items-center gap-1 transition-colors ${
                              item.status === 'published'
                                ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                item.status === 'published' ? 'bg-emerald-600' : 'bg-slate-400'
                              }`}
                            />
                            <span className="capitalize">{item.status}</span>
                          </button>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenGalleryModal(item)}
                              title="Edit photograph source or details"
                              className="px-2.5 py-1 text-xs font-semibold text-blue-900 bg-blue-50 hover:bg-blue-100 rounded-lg flex items-center gap-1 transition-colors"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Edit Photo</span>
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                setDeleteConfirmation({
                                  isOpen: true,
                                  type: 'gallery',
                                  id: item.id,
                                  title: item.title
                                })
                              }
                              title="Delete photograph"
                              className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>
        )}

        {/* TAB 7: IMPORTANT LINKS */}
        {activeTab === 'links' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <h2 className="font-serif text-2xl font-bold text-slate-900">
                  Manage Official Resource Links
                </h2>
                <p className="text-xs text-slate-500">
                  Quick links to university, statutory authorities (AICTE, KEA, VTU), and portals.
                </p>
              </div>

              <button
                onClick={() => setLinkModalOpen(true)}
                className="px-4 py-2.5 bg-[#0B192C] text-white rounded-xl text-xs font-semibold flex items-center gap-2 hover:bg-slate-800 transition-colors"
              >
                <Plus className="w-4 h-4 text-amber-400" />
                <span>Add Resource Link</span>
              </button>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
              <div className="divide-y divide-slate-100 text-xs">
                {importantLinks.map((link) => (
                  <div key={link.id} className="p-4 flex items-center justify-between gap-4 hover:bg-slate-50">
                    <div>
                      <span className="font-bold text-[10px] uppercase text-blue-900 bg-blue-50 px-2 py-0.5 rounded mr-2">
                        {link.category}
                      </span>
                      <strong className="text-slate-900">{link.title}</strong>
                      <p className="text-slate-500 mt-0.5">{link.url}</p>
                    </div>

                    <button
                      onClick={() => setDeleteConfirmation({
                        isOpen: true,
                        type: 'link',
                        id: link.id,
                        title: link.title
                      })}
                      className="p-1.5 text-red-600 hover:bg-red-50 rounded"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 8: SETTINGS & CONTACT */}
        {activeTab === 'settings' && (
          <div className="space-y-6">
            <div className="border-b border-slate-200 pb-4">
              <h2 className="font-serif text-2xl font-bold text-slate-900">
                Site Settings & Contact Information
              </h2>
              <p className="text-xs text-slate-500">
                Update college address, phone, email, principal's statement, and announcement ticker.
              </p>
            </div>

            <form onSubmit={handleSaveSettings} className="bg-white p-8 rounded-2xl border border-slate-200 shadow-xs space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    College Name
                  </label>
                  <input
                    type="text"
                    value={settingsForm.collegeName}
                    onChange={(e) => setSettingsForm({ ...settingsForm, collegeName: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Short Name / Code
                  </label>
                  <input
                    type="text"
                    value={settingsForm.shortName}
                    onChange={(e) => setSettingsForm({ ...settingsForm, shortName: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Campus Address
                </label>
                <input
                  type="text"
                  value={settingsForm.address}
                  onChange={(e) => setSettingsForm({ ...settingsForm, address: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    City
                  </label>
                  <input
                    type="text"
                    value={settingsForm.city}
                    onChange={(e) => setSettingsForm({ ...settingsForm, city: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    State
                  </label>
                  <input
                    type="text"
                    value={settingsForm.state}
                    onChange={(e) => setSettingsForm({ ...settingsForm, state: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Pincode
                  </label>
                  <input
                    type="text"
                    value={settingsForm.pincode}
                    onChange={(e) => setSettingsForm({ ...settingsForm, pincode: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Principal's Office Phone
                  </label>
                  <input
                    type="text"
                    value={settingsForm.phone}
                    onChange={(e) => setSettingsForm({ ...settingsForm, phone: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Official Email Address
                  </label>
                  <input
                    type="email"
                    value={settingsForm.email}
                    onChange={(e) => setSettingsForm({ ...settingsForm, email: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Ticker Announcement (Shown across site top bar)
                </label>
                <input
                  type="text"
                  value={settingsForm.tickerAnnouncement}
                  onChange={(e) => setSettingsForm({ ...settingsForm, tickerAnnouncement: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Principal’s Welcome Message
                </label>
                <textarea
                  rows={4}
                  value={settingsForm.principalMessage}
                  onChange={(e) => setSettingsForm({ ...settingsForm, principalMessage: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg leading-relaxed"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isProcessing}
                  className="px-6 py-2.5 bg-blue-900 text-white rounded-xl text-xs font-semibold hover:bg-blue-800 transition-colors flex items-center gap-2"
                >
                  <Save className="w-4 h-4" />
                  <span>Update Site Settings</span>
                </button>
              </div>
            </form>
          </div>
        )}

        {/* TAB 9: INQUIRIES */}
        {activeTab === 'inquiries' && (
          <div className="space-y-6">
            <div className="border-b border-slate-200 pb-4">
              <h2 className="font-serif text-2xl font-bold text-slate-900">
                Visitor Inquiries & Submissions
              </h2>
              <p className="text-xs text-slate-500">
                Messages submitted by prospective candidates and parents via the public contact form.
              </p>
            </div>

            {inquiries.length > 0 ? (
              <div className="space-y-4">
                {inquiries.map((inq) => (
                  <div key={inq.id} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div>
                        <strong className="text-slate-900 font-serif text-sm">{inq.name}</strong>
                        <span className="text-slate-400 ml-2">({inq.email})</span>
                        {inq.phone && <span className="text-slate-500 ml-2">· Tel: {inq.phone}</span>}
                      </div>
                      <span className="text-slate-400 font-mono text-[11px]">{formatIndianDate(inq.createdAt)}</span>
                    </div>

                    <div className="font-semibold text-xs text-blue-900">
                      Subject: {inq.subject}
                    </div>

                    <p className="text-xs text-slate-700 bg-slate-50 p-3.5 rounded-lg border border-slate-100 whitespace-pre-line leading-relaxed">
                      {inq.message}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-xs text-slate-500">
                No visitor inquiries recorded yet.
              </div>
            )}
          </div>
        )}

      </main>

      {/* Notice Create/Edit Modal */}
      {noticeModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 sm:p-8 space-y-5 shadow-2xl animate-in fade-in">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-serif text-lg font-bold text-slate-900">
                {editingNoticeId ? 'Edit Official Notice' : 'Create & Publish New Notice'}
              </h3>
              <button
                onClick={() => setNoticeModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveNotice} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Notice Title *</label>
                <input
                  type="text"
                  required
                  value={noticeForm.title}
                  onChange={(e) => setNoticeForm({ ...noticeForm, title: e.target.value })}
                  placeholder="e.g. VTU Circular on Examination Schedule..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Category</label>
                  <select
                    value={noticeForm.category}
                    onChange={(e) => setNoticeForm({ ...noticeForm, category: e.target.value as NoticeCategory })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                  >
                    <option value="Academic">Academic</option>
                    <option value="Examination">Examination</option>
                    <option value="Administrative">Administrative</option>
                    <option value="Tender">Tender</option>
                    <option value="Student Welfare">Student Welfare</option>
                    <option value="General">General</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Publication Status</label>
                  <select
                    value={noticeForm.status}
                    onChange={(e) => setNoticeForm({ ...noticeForm, status: e.target.value as 'published' | 'draft' })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                  >
                    <option value="published">Published (Visible to Visitors)</option>
                    <option value="draft">Draft (Private to Admin)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Publish Date</label>
                  <input
                    type="date"
                    required
                    value={noticeForm.publishDate}
                    onChange={(e) => setNoticeForm({ ...noticeForm, publishDate: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Expiry Date (Optional)</label>
                  <input
                    type="date"
                    value={noticeForm.expiryDate}
                    onChange={(e) => setNoticeForm({ ...noticeForm, expiryDate: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Full Description & Details *</label>
                <textarea
                  rows={4}
                  required
                  value={noticeForm.description}
                  onChange={(e) => setNoticeForm({ ...noticeForm, description: e.target.value })}
                  placeholder="Detailed instructions or official notification text..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs leading-relaxed"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Document / URL Link (Optional)</label>
                  <input
                    type="url"
                    value={noticeForm.documentUrl}
                    onChange={(e) => setNoticeForm({ ...noticeForm, documentUrl: e.target.value })}
                    placeholder="https://vtu.ac.in/..."
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Attachment File Name</label>
                  <input
                    type="text"
                    value={noticeForm.attachmentName}
                    onChange={(e) => setNoticeForm({ ...noticeForm, attachmentName: e.target.value })}
                    placeholder="e.g. Exam_Time_Table.pdf"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="isPinned"
                  checked={noticeForm.isPinned}
                  onChange={(e) => setNoticeForm({ ...noticeForm, isPinned: e.target.checked })}
                  className="w-4 h-4 rounded text-blue-900"
                />
                <label htmlFor="isPinned" className="text-xs text-slate-700 font-medium">
                  Pin this notice to top of public homepage and notice board
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setNoticeModalOpen(false)}
                  className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-medium text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isProcessing}
                  className="px-5 py-2 bg-blue-900 hover:bg-blue-800 text-white font-semibold rounded-lg text-xs transition-colors"
                >
                  {isProcessing ? 'Saving...' : editingNoticeId ? 'Save Changes' : 'Publish Notice'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* News Modal */}
      {newsModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <h3 className="font-serif text-lg font-bold text-slate-900">
              {editingNewsId ? 'Edit News Article' : 'New News Article'}
            </h3>
            <form onSubmit={handleSaveNews} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Title *</label>
                <input
                  type="text"
                  required
                  value={newsForm.title}
                  onChange={(e) => setNewsForm({ ...newsForm, title: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Category</label>
                  <input
                    type="text"
                    value={newsForm.category}
                    onChange={(e) => setNewsForm({ ...newsForm, category: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Publish Date</label>
                  <input
                    type="date"
                    value={newsForm.publishDate}
                    onChange={(e) => setNewsForm({ ...newsForm, publishDate: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Description *</label>
                <textarea
                  rows={4}
                  required
                  value={newsForm.description}
                  onChange={(e) => setNewsForm({ ...newsForm, description: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setNewsModalOpen(false)}
                  className="px-4 py-2 text-slate-600 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isProcessing}
                  className="px-4 py-2 bg-blue-900 text-white rounded-lg text-xs font-semibold"
                >
                  {isProcessing ? 'Saving...' : 'Save Article'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Event Modal */}
      {eventModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <h3 className="font-serif text-lg font-bold text-slate-900">
              {editingEventId ? 'Edit Event' : 'Schedule New Event'}
            </h3>
            <form onSubmit={handleSaveEvent} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Event Title *</label>
                <input
                  type="text"
                  required
                  value={eventForm.title}
                  onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Event Date</label>
                  <input
                    type="date"
                    required
                    value={eventForm.eventDate}
                    onChange={(e) => setEventForm({ ...eventForm, eventDate: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Venue *</label>
                  <input
                    type="text"
                    required
                    value={eventForm.venue}
                    onChange={(e) => setEventForm({ ...eventForm, venue: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Event Description *</label>
                <textarea
                  rows={3}
                  required
                  value={eventForm.description}
                  onChange={(e) => setEventForm({ ...eventForm, description: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setEventModalOpen(false)}
                  className="px-4 py-2 text-slate-600 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isProcessing}
                  className="px-4 py-2 bg-blue-900 text-white rounded-lg text-xs font-semibold"
                >
                  {isProcessing ? 'Saving...' : 'Save Event'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Important Link Modal */}
      {linkModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h3 className="font-serif text-lg font-bold text-slate-900">Add Official Link</h3>
            <form onSubmit={handleSaveLink} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Title *</label>
                <input
                  type="text"
                  required
                  value={linkForm.title}
                  onChange={(e) => setLinkForm({ ...linkForm, title: e.target.value })}
                  placeholder="e.g. VTU Examination Portal"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">URL (must start with https://) *</label>
                <input
                  type="url"
                  required
                  value={linkForm.url}
                  onChange={(e) => setLinkForm({ ...linkForm, url: e.target.value })}
                  placeholder="https://vtu.ac.in"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Category</label>
                <select
                  value={linkForm.category}
                  onChange={(e) => setLinkForm({ ...linkForm, category: e.target.value as any })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                >
                  <option value="University">University</option>
                  <option value="Statutory">Statutory</option>
                  <option value="Admissions">Admissions</option>
                  <option value="Examination">Examination</option>
                  <option value="Resources">Resources</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setLinkModalOpen(false)}
                  className="px-4 py-2 text-slate-600 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isProcessing}
                  className="px-4 py-2 bg-blue-900 text-white rounded-lg text-xs font-semibold"
                >
                  Save Link
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Gallery & Real Image Modal */}
      {galleryModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-xl w-full p-5 sm:p-6 space-y-4 shadow-2xl border border-slate-200 my-8">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-lg bg-amber-400/20 text-slate-900">
                  <Camera className="w-4 h-4 text-amber-600" />
                </span>
                <div>
                  <h3 className="font-serif text-lg font-bold text-slate-900">
                    {editingGalleryId ? 'Edit Real Photo & Metadata' : 'Add Real Campus Photograph'}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Display authentic photographs on the public Home page showcase and Media Gallery.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGalleryModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveGallery} className="space-y-4 text-xs">
              {/* Image Input Source Tabs */}
              <div>
                <label className="block font-bold text-slate-800 mb-1.5">
                  Choose Real Image Source *
                </label>
                <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-xl border border-slate-200 text-center font-medium">
                  <button
                    type="button"
                    onClick={() => setGalleryImageMode('upload')}
                    className={`py-2 px-2 rounded-lg text-xs flex items-center justify-center gap-1.5 transition-all ${
                      galleryImageMode === 'upload'
                        ? 'bg-white text-slate-900 font-bold shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Upload className="w-3.5 h-3.5 text-amber-500" />
                    <span>Upload File</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setGalleryImageMode('preset')}
                    className={`py-2 px-2 rounded-lg text-xs flex items-center justify-center gap-1.5 transition-all ${
                      galleryImageMode === 'preset'
                        ? 'bg-white text-slate-900 font-bold shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                    <span>Curated Real Photos</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setGalleryImageMode('url')}
                    className={`py-2 px-2 rounded-lg text-xs flex items-center justify-center gap-1.5 transition-all ${
                      galleryImageMode === 'url'
                        ? 'bg-white text-slate-900 font-bold shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <LinkIcon className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Web URL</span>
                  </button>
                </div>
              </div>

              {/* Mode 1: File Upload */}
              {galleryImageMode === 'upload' && (
                <div className="space-y-2">
                  <div className="border-2 border-dashed border-amber-300 hover:border-amber-500 bg-amber-50/30 rounded-xl p-4 text-center transition-colors">
                    <input
                      type="file"
                      id="real-image-file-input"
                      accept="image/png, image/jpeg, image/jpg, image/webp"
                      onChange={handleImageFileUpload}
                      className="hidden"
                    />
                    <label
                      htmlFor="real-image-file-input"
                      className="cursor-pointer flex flex-col items-center justify-center gap-2"
                    >
                      <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center text-amber-700">
                        <Upload className="w-5 h-5" />
                      </div>
                      <div>
                        <span className="font-bold text-slate-900 text-xs">
                          Click to select a photo from your computer or phone
                        </span>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Supports high-res JPG, PNG, and WebP (up to 15 MB)
                        </p>
                      </div>
                      <span className="px-3 py-1 bg-[#0B192C] text-white text-[11px] font-semibold rounded-lg shadow-2xs hover:bg-slate-800 transition-colors">
                        Browse Photo Files
                      </span>
                    </label>
                  </div>

                  {imageUploadStatus && (
                    <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>{imageUploadStatus}</span>
                    </div>
                  )}

                  {imageUploadError && (
                    <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-800 text-[11px] flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                      <span>{imageUploadError}</span>
                    </div>
                  )}
                </div>
              )}

              {/* Mode 2: Real Campus Presets */}
              {galleryImageMode === 'preset' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>Select an authentic engineering campus photo:</span>
                    <span className="font-semibold text-slate-700">{PRESET_REAL_CAMPUS_PHOTOS.length} Options</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-h-56 overflow-y-auto p-1 border border-slate-200 rounded-xl bg-slate-50">
                    {PRESET_REAL_CAMPUS_PHOTOS.map((preset) => {
                      const isSelected = galleryForm.imageUrl === preset.imageUrl;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => handleSelectPresetPhoto(preset)}
                          className={`relative rounded-lg overflow-hidden border text-left flex flex-col justify-between group transition-all ${
                            isSelected
                              ? 'border-amber-500 ring-2 ring-amber-400 bg-amber-50/30'
                              : 'border-slate-200 bg-white hover:border-slate-400'
                          }`}
                        >
                          <div className="h-20 w-full relative overflow-hidden bg-slate-900">
                            <img
                              src={preset.imageUrl}
                              alt={preset.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                            />
                            {isSelected && (
                              <div className="absolute top-1 right-1 bg-amber-500 text-slate-950 p-0.5 rounded-full shadow-xs">
                                <Check className="w-3 h-3 stroke-[3]" />
                              </div>
                            )}
                            <span className="absolute bottom-1 left-1 px-1.5 py-0.2 rounded bg-black/70 text-white text-[9px] font-mono">
                              {preset.category}
                            </span>
                          </div>
                          <div className="p-1.5">
                            <span className="font-bold text-[10px] text-slate-900 line-clamp-1 block">
                              {preset.title}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Mode 3: Direct Web URL */}
              {galleryImageMode === 'url' && (
                <div className="space-y-1.5">
                  <label className="block font-semibold text-slate-700">
                    Direct Image URL (HTTPS)
                  </label>
                  <input
                    type="url"
                    value={galleryForm.imageUrl}
                    onChange={(e) => setGalleryForm({ ...galleryForm, imageUrl: e.target.value })}
                    placeholder="https://images.example.com/campus-photo.jpg"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-blue-900 focus:outline-hidden"
                  />
                  <p className="text-[11px] text-slate-400">
                    Paste any public high-resolution direct image link.
                  </p>
                </div>
              )}

              {/* Real-time Image Preview Frame */}
              {galleryForm.imageUrl && (
                <div className="p-3 bg-slate-900 rounded-xl border border-slate-800 text-white space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <div className="flex items-center gap-1.5">
                      <Camera className="w-3.5 h-3.5 text-amber-400" />
                      <span className="font-bold text-amber-300 uppercase tracking-wide text-[10px]">
                        Live Showcase Preview
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setGalleryForm({ ...galleryForm, imageUrl: '' });
                        setImageUploadStatus(null);
                      }}
                      className="text-xs text-red-400 hover:text-red-300 underline"
                    >
                      Clear Image
                    </button>
                  </div>

                  <div className="relative h-40 sm:h-44 w-full rounded-lg overflow-hidden bg-black flex items-center justify-center">
                    <img
                      src={galleryForm.imageUrl}
                      alt={galleryForm.altText || galleryForm.title || 'Preview'}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                      onError={() => {
                        setImageUploadError('Unable to load photo from specified link. Please check the URL or upload a file.');
                      }}
                    />
                    <div className="absolute top-2 left-2 px-2 py-0.5 rounded bg-amber-400 text-slate-950 font-bold text-[9px] uppercase font-mono">
                      {galleryForm.category}
                    </div>
                  </div>
                  <p className="text-[10px] text-slate-400 italic">
                    This real photo will be displayed in the 16:9 campus showcase on the Home page.
                  </p>
                </div>
              )}

              {/* Title & Category */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1 text-slate-700">
                    Image Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={galleryForm.title}
                    onChange={(e) => setGalleryForm({ ...galleryForm, title: e.target.value })}
                    placeholder="e.g. Computing Lab & High Performance Workstations"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                  />
                </div>

                <div>
                  <label className="block font-semibold mb-1 text-slate-700">
                    Category *
                  </label>
                  <select
                    value={galleryForm.category}
                    onChange={(e) =>
                      setGalleryForm({
                        ...galleryForm,
                        category: e.target.value as any
                      })
                    }
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                  >
                    <option value="Campus">Campus Infrastructure</option>
                    <option value="Laboratories">Laboratories & Workshops</option>
                    <option value="Library">Library & Reading Hall</option>
                    <option value="Events">Auditorium & Events</option>
                    <option value="Sports">Sports Ground & Complex</option>
                  </select>
                </div>
              </div>

              {/* Accessibility Alt Text */}
              <div>
                <label className="block font-semibold mb-1 text-slate-700">
                  Accessibility Alt Text *
                </label>
                <input
                  type="text"
                  required
                  value={galleryForm.altText}
                  onChange={(e) => setGalleryForm({ ...galleryForm, altText: e.target.value })}
                  placeholder="Detailed description of what is visible in the photograph for screen readers and search engines"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  Required for institutional accreditation and accessibility compliance (e.g. AICTE / NAAC / VTU).
                </p>
              </div>

              {/* Status Radio */}
              <div>
                <label className="block font-semibold mb-1 text-slate-700">
                  Publication Status
                </label>
                <div className="flex items-center gap-4 pt-1">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="gallery-status"
                      value="published"
                      checked={galleryForm.status === 'published'}
                      onChange={() => setGalleryForm({ ...galleryForm, status: 'published' })}
                      className="text-blue-900"
                    />
                    <span className="text-slate-800 font-medium">Published (Live on Home Banner & Gallery)</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="gallery-status"
                      value="draft"
                      checked={galleryForm.status === 'draft'}
                      onChange={() => setGalleryForm({ ...galleryForm, status: 'draft' })}
                      className="text-slate-600"
                    />
                    <span className="text-slate-600">Draft (Hidden from public)</span>
                  </label>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setGalleryModalOpen(false)}
                  className="px-4 py-2 text-slate-600 hover:text-slate-800 text-xs font-medium rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isProcessing}
                  className="px-5 py-2.5 bg-blue-950 hover:bg-blue-900 text-white rounded-xl text-xs font-semibold flex items-center gap-2 shadow-xs transition-colors"
                >
                  <Save className="w-4 h-4 text-amber-400" />
                  <span>{editingGalleryId ? 'Update Photograph' : 'Publish Real Photo'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Department Person / People Collage Modal */}
      {personModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-xl w-full p-5 sm:p-6 space-y-4 shadow-2xl border border-slate-200 my-8 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <span className="p-2 rounded-xl bg-blue-50 text-blue-900 border border-blue-200">
                  <Users className="w-4 h-4 text-amber-600" />
                </span>
                <div>
                  <h3 className="font-serif text-lg font-bold text-slate-900">
                    {editingPersonId ? 'Edit Person / Team Profile' : `Add Person to ${deptForm.code} Collage`}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Department: {deptForm.name}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPersonModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSavePerson} className="space-y-4 text-xs">
              {/* Image Input Source Tabs */}
              <div>
                <label className="block font-bold text-slate-800 mb-1.5">
                  Choose Real Photograph Source *
                </label>
                <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-xl border border-slate-200 text-center font-medium">
                  <button
                    type="button"
                    onClick={() => setPersonImageMode('upload')}
                    className={`py-2 px-2 rounded-lg text-xs flex items-center justify-center gap-1.5 transition-all ${
                      personImageMode === 'upload'
                        ? 'bg-white text-slate-900 font-bold shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Upload className="w-3.5 h-3.5 text-amber-500" />
                    <span>Upload File</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPersonImageMode('preset')}
                    className={`py-2 px-2 rounded-lg text-xs flex items-center justify-center gap-1.5 transition-all ${
                      personImageMode === 'preset'
                        ? 'bg-white text-slate-900 font-bold shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                    <span>Preset Portraits</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPersonImageMode('url')}
                    className={`py-2 px-2 rounded-lg text-xs flex items-center justify-center gap-1.5 transition-all ${
                      personImageMode === 'url'
                        ? 'bg-white text-slate-900 font-bold shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <LinkIcon className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Image URL</span>
                  </button>
                </div>
              </div>

              {/* Mode 1: File Upload */}
              {personImageMode === 'upload' && (
                <div className="space-y-2">
                  <label className="block font-semibold text-slate-700">
                    Upload Photograph File from Device (PNG, JPG, WebP)
                  </label>

                  {personForm.imageUrl ? (
                    <div className="relative rounded-xl border border-slate-200 overflow-hidden bg-slate-900 p-2 flex items-center gap-3">
                      <img
                        src={personForm.imageUrl}
                        alt="Preview"
                        className="w-20 h-20 object-cover rounded-lg shrink-0 bg-slate-800"
                      />
                      <div className="flex-1 min-w-0 text-white space-y-1">
                        <span className="text-[11px] text-emerald-400 font-medium flex items-center gap-1">
                          <Check className="w-3.5 h-3.5" />
                          <span>Photo ready for collage</span>
                        </span>
                        <div className="flex gap-2 pt-1">
                          <label className="cursor-pointer px-2.5 py-1 bg-white/20 hover:bg-white/30 rounded text-[11px] font-semibold transition-colors">
                            Change File
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={handlePersonFileChange}
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => setPersonForm({ ...personForm, imageUrl: '' })}
                            className="px-2.5 py-1 bg-red-600/80 hover:bg-red-600 rounded text-[11px] font-semibold transition-colors"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <label className="border-2 border-dashed border-slate-300 hover:border-blue-600 rounded-xl p-5 text-center cursor-pointer block bg-slate-50 hover:bg-blue-50/20 transition-all">
                      <Upload className="w-7 h-7 text-slate-400 mx-auto mb-1.5" />
                      <span className="block font-bold text-slate-800 text-xs">
                        Select a real photograph file
                      </span>
                      <span className="block text-[11px] text-slate-500 mt-0.5">
                        Will be automatically scaled &amp; optimized to fast high-quality portrait.
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handlePersonFileChange}
                      />
                    </label>
                  )}

                  {personImageStatus && (
                    <p className="text-[11px] text-blue-700 font-medium">
                      {personImageStatus}
                    </p>
                  )}
                  {personImageError && (
                    <p className="text-[11px] text-red-600 font-medium">
                      {personImageError}
                    </p>
                  )}
                </div>
              )}

              {/* Mode 2: Presets */}
              {personImageMode === 'preset' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block font-semibold text-slate-700">
                      Pick from Curated Authentic Educational Portraits
                    </label>
                    <span className="text-[11px] font-mono text-slate-400">
                      {PRESET_DEPARTMENT_PEOPLE.length} Presets
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-56 overflow-y-auto p-1.5 border border-slate-200 rounded-xl bg-slate-50">
                    {PRESET_DEPARTMENT_PEOPLE.map((preset) => {
                      const isSelected = personForm.imageUrl === preset.imageUrl;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            setPersonForm({
                              ...personForm,
                              imageUrl: preset.imageUrl,
                              name: personForm.name || preset.name,
                              role: personForm.role || preset.role,
                              category: preset.category,
                              badge: personForm.badge || preset.badge,
                              specialization: personForm.specialization || preset.specialization,
                              bio: personForm.bio || preset.bio
                            });
                          }}
                          className={`rounded-lg overflow-hidden border text-left transition-all p-1.5 flex items-center gap-2 ${
                            isSelected
                              ? 'border-blue-600 ring-2 ring-blue-400 bg-blue-50/50'
                              : 'border-slate-200 bg-white hover:border-slate-400'
                          }`}
                        >
                          <img
                            src={preset.imageUrl}
                            alt={preset.name}
                            className="w-10 h-10 rounded-md object-cover shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <span className="font-bold text-[10px] text-slate-900 truncate block">
                              {preset.name}
                            </span>
                            <span className="text-[9px] text-slate-500 truncate block">
                              {preset.role}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Mode 3: Direct URL */}
              {personImageMode === 'url' && (
                <div className="space-y-1.5">
                  <label className="block font-semibold text-slate-700">
                    Direct Image URL (HTTPS)
                  </label>
                  <input
                    type="url"
                    value={personForm.imageUrl}
                    onChange={(e) => setPersonForm({ ...personForm, imageUrl: e.target.value })}
                    placeholder="https://images.example.com/faculty-photo.jpg"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-blue-900 focus:outline-hidden"
                  />
                  {personForm.imageUrl && (
                    <div className="mt-2 rounded-lg border border-slate-200 overflow-hidden bg-slate-900 h-28 flex items-center justify-center">
                      <img
                        src={personForm.imageUrl}
                        alt="URL Preview"
                        className="max-h-full max-w-full object-cover"
                        onError={(e) => {
                          (e.target as HTMLElement).style.display = 'none';
                        }}
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Form Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1 text-slate-700">
                    Full Name / Team Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={personForm.name}
                    onChange={(e) => setPersonForm({ ...personForm, name: e.target.value })}
                    placeholder="e.g. Dr. Syed Mansoor Ali"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                  />
                </div>

                <div>
                  <label className="block font-semibold mb-1 text-slate-700">
                    Academic Role / Designation *
                  </label>
                  <input
                    type="text"
                    required
                    value={personForm.role}
                    onChange={(e) => setPersonForm({ ...personForm, role: e.target.value })}
                    placeholder="e.g. Professor &amp; Head of Department"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1 text-slate-700">
                    Category in Department
                  </label>
                  <select
                    value={personForm.category}
                    onChange={(e) => setPersonForm({ ...personForm, category: e.target.value as any })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                  >
                    <option value="Faculty">Faculty &amp; Professors</option>
                    <option value="Student Team">Student Innovation Team</option>
                    <option value="Technical Staff">Technical &amp; Lab Staff</option>
                    <option value="Researcher">Research Fellow / Scholar</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold mb-1 text-slate-700">
                    Credentials / Degree Badge
                  </label>
                  <input
                    type="text"
                    value={personForm.badge}
                    onChange={(e) => setPersonForm({ ...personForm, badge: e.target.value })}
                    placeholder="e.g. Ph.D., M.Tech (VTU) or Hackathon Winner"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700">
                  Specialization / Domain of Focus
                </label>
                <input
                  type="text"
                  value={personForm.specialization}
                  onChange={(e) => setPersonForm({ ...personForm, specialization: e.target.value })}
                  placeholder="e.g. Distributed Cloud Architectures, Embedded Microcontrollers"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700">
                  Profile &amp; Academic Contributions (Bio)
                </label>
                <textarea
                  rows={2}
                  value={personForm.bio}
                  onChange={(e) => setPersonForm({ ...personForm, bio: e.target.value })}
                  placeholder="Key research interests, laboratory supervision, or capstone innovation achievements..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs leading-relaxed"
                />
              </div>

              <div className="pt-1">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={personForm.isLead}
                    onChange={(e) => setPersonForm({ ...personForm, isLead: e.target.checked })}
                    className="rounded text-blue-900"
                  />
                  <span className="text-slate-800 font-medium text-xs">
                    Featured Lead (Highlighted prominently in the collage hero tile)
                  </span>
                </label>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setPersonModalOpen(false)}
                  className="px-4 py-2 text-slate-600 hover:text-slate-800 text-xs font-medium rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isProcessing}
                  className="px-5 py-2.5 bg-blue-900 hover:bg-blue-800 text-white rounded-xl text-xs font-semibold flex items-center gap-2 shadow-xs transition-colors"
                >
                  <Save className="w-4 h-4 text-amber-400" />
                  <span>{editingPersonId ? 'Update Person' : 'Save to People Collage'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirmation?.isOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 text-center space-y-4 shadow-2xl border border-red-200 animate-in fade-in">
            <div className="w-12 h-12 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-serif text-lg font-bold text-slate-900">
                Confirm Deletion
              </h3>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                Are you sure you want to permanently delete:
                <br />
                <strong>"{deleteConfirmation.title}"</strong>?
                <br />
                This action cannot be undone.
              </p>
            </div>
            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmation(null)}
                className="flex-1 py-2 px-3 border border-slate-200 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleExecuteDelete}
                disabled={isProcessing}
                className="flex-1 py-2 px-3 bg-red-600 text-white rounded-lg text-xs font-semibold hover:bg-red-700 transition-colors"
              >
                {isProcessing ? 'Deleting...' : 'Yes, Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sign Out Confirmation Modal */}
      {showSignOutConfirm && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 text-center space-y-4 shadow-2xl">
            <LogOut className="w-10 h-10 text-slate-400 mx-auto" />
            <h3 className="font-serif text-lg font-bold text-slate-900">Sign Out of Admin Portal?</h3>
            <p className="text-xs text-slate-600">
              You will need to sign in again with your authorized credentials to access management controls.
            </p>
            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setShowSignOutConfirm(false)}
                className="flex-1 py-2 text-xs border border-slate-200 rounded-lg"
              >
                Stay Logged In
              </button>
              <button
                onClick={() => {
                  signOut();
                  navigate('/');
                }}
                className="flex-1 py-2 text-xs bg-red-600 text-white rounded-lg font-semibold"
              >
                Sign Out
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
