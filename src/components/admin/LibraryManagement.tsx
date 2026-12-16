import React, { useState, useMemo, useRef } from 'react';
import { useCollegeData } from '../../context/CollegeDataContext.tsx';
import type { LibraryBook, LibraryBookCategory } from '../../types/index.ts';
import { DEFAULT_SAMPLE_PDF_DATA_URL } from '../../services/seedData.ts';
import {
  BookOpen,
  Plus,
  Search,
  Download,
  Eye,
  Trash2,
  Edit3,
  FileText,
  Upload,
  CheckCircle2,
  X,
  AlertTriangle,
  Building2,
  GraduationCap,
  Sparkles,
  ExternalLink,
  Layers,
  HardDrive,
  Copy,
  Maximize2,
  Minimize2
} from 'lucide-react';

interface LibraryManagementProps {
  triggerSuccess: (msg: string) => void;
  triggerError: (msg: string) => void;
}

const CATEGORIES: LibraryBookCategory[] = [
  'Textbook',
  'Reference Book',
  'Lecture Notes',
  'Lab Manual',
  'Question Bank',
  'Syllabus Copy'
];

const DEPARTMENTS = [
  { code: 'CSE', name: 'Computer Science & Engg.' },
  { code: 'ECE', name: 'Electronics & Communication Engg.' },
  { code: 'ME', name: 'Mechanical Engg.' },
  { code: 'CE', name: 'Civil Engg.' },
  { code: 'ASH', name: 'Applied Science & Humanities (1st Year)' },
  { code: 'GEN', name: 'General Engineering' }
];

const PRESET_COVERS: { label: string; url: string }[] = [
  {
    label: 'Computer Science (Code/Networking)',
    url: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=600&q=80'
  },
  {
    label: 'Mathematics & Algorithms',
    url: 'https://images.unsplash.com/photo-1532012164546-f432f2e3edd9?auto=format&fit=crop&w=600&q=80'
  },
  {
    label: 'Electronics & Circuits',
    url: 'https://images.unsplash.com/photo-1497633762265-9d179a990aa6?auto=format&fit=crop&w=600&q=80'
  },
  {
    label: 'Mechanical Engineering Elements',
    url: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=600&q=80'
  },
  {
    label: 'Civil & Structural Design',
    url: 'https://images.unsplash.com/photo-1541888946425-d0fbb186156f?auto=format&fit=crop&w=600&q=80'
  },
  {
    label: 'General Technical / Physics',
    url: 'https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=600&q=80'
  }
];

function formatBytes(bytes?: number): string {
  if (!bytes || bytes === 0) return 'PDF File';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

export const LibraryManagement: React.FC<LibraryManagementProps> = ({
  triggerSuccess,
  triggerError
}) => {
  const { libraryBooks, createLibraryBook, updateLibraryBook, deleteLibraryBook } = useCollegeData();

  // Filter and search state
  const [searchQuery, setSearchQuery] = useState('');
  const [filterDept, setFilterDept] = useState('ALL');
  const [filterCategory, setFilterCategory] = useState<string>('ALL');
  const [filterSemester, setFilterSemester] = useState<number>(0);

  // Modal states
  const [bookModalOpen, setBookModalOpen] = useState(false);
  const [editingBookId, setEditingBookId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<LibraryBook | null>(null);
  const [previewBook, setPreviewBook] = useState<LibraryBook | null>(null);
  const [previewFullscreen, setPreviewFullscreen] = useState(false);

  // File input ref for PDF upload
  const pdfFileInputRef = useRef<HTMLInputElement | null>(null);

  // Book Form State
  const [formData, setFormData] = useState({
    title: '',
    author: '',
    departmentCode: 'CSE',
    semester: 5,
    subjectCode: '',
    subjectName: '',
    category: 'Textbook' as LibraryBookCategory,
    description: '',
    pdfUrl: DEFAULT_SAMPLE_PDF_DATA_URL,
    pdfFileName: 'vtu_course_notes.pdf',
    fileSizeBytes: 2048576,
    coverImageUrl: PRESET_COVERS[0].url,
    publicationYear: new Date().getFullYear(),
    publisher: 'VTU / Educational Publishing',
    edition: '1st Edition',
    isFeatured: false,
    pdfUploadSource: 'file' as 'file' | 'url' | 'sample',
    externalUrlInput: ''
  });

  // Calculate stats
  const totalBooks = libraryBooks.length;
  const totalDownloads = libraryBooks.reduce((acc, b) => acc + (b.downloadCount || 0), 0);
  const featuredBooksCount = libraryBooks.filter((b) => b.isFeatured).length;

  // Filtered books for table
  const filteredBooks = useMemo(() => {
    return libraryBooks.filter((book) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesTitle = book.title.toLowerCase().includes(q);
        const matchesAuthor = book.author.toLowerCase().includes(q);
        const matchesCode = book.subjectCode?.toLowerCase().includes(q) || false;
        const matchesDesc = book.description?.toLowerCase().includes(q) || false;
        if (!matchesTitle && !matchesAuthor && !matchesCode && !matchesDesc) return false;
      }
      if (filterDept !== 'ALL' && book.departmentCode !== filterDept) return false;
      if (filterCategory !== 'ALL' && book.category !== filterCategory) return false;
      if (filterSemester !== 0 && book.semester !== filterSemester && book.semester !== 0) return false;
      return true;
    });
  }, [libraryBooks, searchQuery, filterDept, filterCategory, filterSemester]);

  // Open modal for new book
  const handleOpenAddModal = () => {
    setEditingBookId(null);
    setFormData({
      title: '',
      author: '',
      departmentCode: 'CSE',
      semester: 5,
      subjectCode: '',
      subjectName: '',
      category: 'Textbook',
      description: '',
      pdfUrl: DEFAULT_SAMPLE_PDF_DATA_URL,
      pdfFileName: 'vtu_textbook_sample.pdf',
      fileSizeBytes: 3145728, // 3 MB sample
      coverImageUrl: PRESET_COVERS[0].url,
      publicationYear: new Date().getFullYear(),
      publisher: 'Pearson / VTU Publications',
      edition: 'Latest Edition',
      isFeatured: false,
      pdfUploadSource: 'file',
      externalUrlInput: ''
    });
    setBookModalOpen(true);
  };

  // Open modal for editing existing book
  const handleOpenEditModal = (book: LibraryBook) => {
    setEditingBookId(book.id);
    const isDataUrl = book.pdfUrl.startsWith('data:');
    setFormData({
      title: book.title,
      author: book.author,
      departmentCode: book.departmentCode,
      semester: book.semester,
      subjectCode: book.subjectCode || '',
      subjectName: book.subjectName || '',
      category: book.category,
      description: book.description,
      pdfUrl: book.pdfUrl,
      pdfFileName: book.pdfFileName || `${book.title.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`,
      fileSizeBytes: book.fileSizeBytes || 2048576,
      coverImageUrl: book.coverImageUrl || PRESET_COVERS[0].url,
      publicationYear: book.publicationYear || new Date().getFullYear(),
      publisher: book.publisher || '',
      edition: book.edition || '',
      isFeatured: !!book.isFeatured,
      pdfUploadSource: isDataUrl ? 'file' : 'url',
      externalUrlInput: isDataUrl ? '' : book.pdfUrl
    });
    setBookModalOpen(true);
  };

  // Handle PDF file upload via input
  const handlePdfFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      triggerError('Please select a valid PDF document (.pdf).');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      setFormData((prev) => ({
        ...prev,
        pdfUrl: result,
        pdfFileName: file.name,
        fileSizeBytes: file.size,
        pdfUploadSource: 'file'
      }));
      triggerSuccess(`Loaded PDF: ${file.name} (${formatBytes(file.size)})`);
    };
    reader.onerror = () => {
      triggerError('Failed to read PDF file from disk.');
    };
    reader.readAsDataURL(file);
  };

  // Submit book form
  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.title.trim()) {
      triggerError('Book title is required.');
      return;
    }
    if (!formData.author.trim()) {
      triggerError('Author name is required.');
      return;
    }

    let finalPdfUrl = formData.pdfUrl;
    if (formData.pdfUploadSource === 'url') {
      if (!formData.externalUrlInput.trim()) {
        triggerError('Please enter a valid PDF web URL or switch to file upload.');
        return;
      }
      finalPdfUrl = formData.externalUrlInput.trim();
    }

    try {
      if (editingBookId) {
        await updateLibraryBook(editingBookId, {
          title: formData.title.trim(),
          author: formData.author.trim(),
          departmentCode: formData.departmentCode,
          semester: Number(formData.semester),
          subjectCode: formData.subjectCode.trim() || undefined,
          subjectName: formData.subjectName.trim() || undefined,
          category: formData.category,
          description: formData.description.trim(),
          pdfUrl: finalPdfUrl,
          pdfFileName: formData.pdfFileName.trim() || `${formData.title.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`,
          fileSizeBytes: formData.fileSizeBytes,
          coverImageUrl: formData.coverImageUrl,
          publicationYear: Number(formData.publicationYear) || undefined,
          publisher: formData.publisher.trim() || undefined,
          edition: formData.edition.trim() || undefined,
          isFeatured: formData.isFeatured
        });
        triggerSuccess(`Updated "${formData.title}" successfully.`);
      } else {
        await createLibraryBook({
          title: formData.title.trim(),
          author: formData.author.trim(),
          departmentCode: formData.departmentCode,
          semester: Number(formData.semester),
          subjectCode: formData.subjectCode.trim() || undefined,
          subjectName: formData.subjectName.trim() || undefined,
          category: formData.category,
          description: formData.description.trim(),
          pdfUrl: finalPdfUrl,
          pdfFileName: formData.pdfFileName.trim() || `${formData.title.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`,
          fileSizeBytes: formData.fileSizeBytes,
          coverImageUrl: formData.coverImageUrl,
          publicationYear: Number(formData.publicationYear) || undefined,
          publisher: formData.publisher.trim() || undefined,
          edition: formData.edition.trim() || undefined,
          isFeatured: formData.isFeatured,
          uploadedBy: 'Central Library Admin'
        });
        triggerSuccess(`Published "${formData.title}" with PDF to Online Library.`);
      }

      setBookModalOpen(false);
      setEditingBookId(null);
    } catch (err: any) {
      triggerError(`Failed to save book: ${err?.message || 'Unknown error'}`);
    }
  };

  // Confirm and execute delete
  const handleExecuteDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteLibraryBook(deleteTarget.id);
      triggerSuccess(`Deleted "${deleteTarget.title}" from library repository.`);
      setDeleteTarget(null);
    } catch (err: any) {
      triggerError(`Failed to delete book: ${err?.message || 'Error'}`);
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-blue-900 uppercase tracking-wider mb-1">
            <BookOpen className="w-4 h-4 text-amber-500" />
            <span>Digital Repository Management</span>
          </div>
          <h2 className="font-serif text-2xl font-bold text-slate-900">
            Online Engineering Library & PDFs
          </h2>
          <p className="text-xs text-slate-500">
            Post, upload, and curate VTU textbooks, department lab manuals, reference materials, and question papers for students and faculty.
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenAddModal}
          className="px-4 py-2.5 bg-[#0B192C] hover:bg-slate-800 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-xs transition-colors shrink-0"
        >
          <Plus className="w-4 h-4 text-amber-400" />
          <span>Post New Book / PDF</span>
        </button>
      </div>

      {/* Metrics Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
            <span>Total Cataloged</span>
            <BookOpen className="w-4 h-4 text-blue-900" />
          </div>
          <div className="text-2xl font-serif font-bold text-slate-900">{totalBooks}</div>
          <div className="text-[11px] text-slate-500 font-mono mt-0.5">E-Books & Manuals</div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
            <span>Student Reads</span>
            <Download className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-serif font-bold text-emerald-700">{totalDownloads}</div>
          <div className="text-[11px] text-slate-500 font-mono mt-0.5">PDF Accesses</div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
            <span>Departments</span>
            <Building2 className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-serif font-bold text-amber-700">{DEPARTMENTS.length}</div>
          <div className="text-[11px] text-slate-500 font-mono mt-0.5">B.E. Branches</div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
            <span>Featured Titles</span>
            <Sparkles className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-2xl font-serif font-bold text-indigo-700">{featuredBooksCount}</div>
          <div className="text-[11px] text-slate-500 font-mono mt-0.5">Recommended</div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          {/* Search Box */}
          <div className="flex-1 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search books by title, author, subject code (e.g. 21CS51)..."
              className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-1 focus:ring-blue-900"
            />
          </div>

          {/* Department Filter */}
          <div className="w-full sm:w-48">
            <select
              value={filterDept}
              onChange={(e) => setFilterDept(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium"
            >
              <option value="ALL">All Departments</option>
              {DEPARTMENTS.map((d) => (
                <option key={d.code} value={d.code}>
                  {d.code} - {d.name}
                </option>
              ))}
            </select>
          </div>

          {/* Category Filter */}
          <div className="w-full sm:w-44">
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium"
            >
              <option value="ALL">All Categories</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          {/* Semester Filter */}
          <div className="w-full sm:w-36">
            <select
              value={filterSemester}
              onChange={(e) => setFilterSemester(Number(e.target.value))}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium"
            >
              <option value={0}>All Semesters</option>
              {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                <option key={s} value={s}>Semester {s}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Status / Active count */}
        <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
          <span>
            Displaying <strong className="text-slate-800">{filteredBooks.length}</strong> of {libraryBooks.length} resources
          </span>
          {(filterDept !== 'ALL' || filterCategory !== 'ALL' || filterSemester !== 0 || searchQuery) && (
            <button
              type="button"
              onClick={() => {
                setFilterDept('ALL');
                setFilterCategory('ALL');
                setFilterSemester(0);
                setSearchQuery('');
              }}
              className="text-xs text-rose-700 hover:underline"
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      {/* Books Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase text-[11px] tracking-wider">
              <tr>
                <th className="py-3 px-4 w-12 text-center">#</th>
                <th className="py-3 px-4">Book Title & Details</th>
                <th className="py-3 px-4">Author & Publisher</th>
                <th className="py-3 px-4">Branch & Sem</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">File Specs</th>
                <th className="py-3 px-4 text-center">Reads</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredBooks.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    <BookOpen className="w-8 h-8 mx-auto text-slate-300 mb-2" />
                    <p className="font-medium text-slate-600">No books found matching criteria</p>
                    <p className="text-[11px] text-slate-400">Click "+ Post New Book / PDF" above to add books to the catalog.</p>
                  </td>
                </tr>
              ) : (
                filteredBooks.map((book, index) => (
                  <tr key={book.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4 text-center font-mono font-bold text-slate-400">
                      {index + 1}
                    </td>

                    {/* Title & Subject */}
                    <td className="py-3 px-4 max-w-xs">
                      <div className="font-semibold text-slate-900 text-xs line-clamp-1">
                        {book.title}
                      </div>
                      <div className="text-[11px] text-slate-500 flex items-center gap-1.5 font-mono">
                        {book.subjectCode && (
                          <span className="text-blue-900 font-bold">{book.subjectCode}</span>
                        )}
                        {book.isFeatured && (
                          <span className="text-amber-700 font-sans text-[10px]">★ Featured</span>
                        )}
                      </div>
                    </td>

                    {/* Author & Publisher */}
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-800 text-xs line-clamp-1">
                        {book.author}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {book.publisher || 'VTU Scheme'} {book.edition ? `· ${book.edition}` : ''}
                      </div>
                    </td>

                    {/* Branch & Sem */}
                    <td className="py-3 px-4">
                      <span className="font-bold font-mono text-blue-900">{book.departmentCode}</span>
                      <span className="text-slate-400 mx-1">·</span>
                      <span className="text-slate-600 font-mono text-xs">
                        {book.semester ? `Sem ${book.semester}` : 'All Sem'}
                      </span>
                    </td>

                    {/* Category */}
                    <td className="py-3 px-4">
                      <span className="inline-block text-[11px] font-medium text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md">
                        {book.category}
                      </span>
                    </td>

                    {/* File Specs */}
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-500">
                      <div className="flex items-center gap-1">
                        <FileText className="w-3.5 h-3.5 text-slate-400" />
                        <span>{formatBytes(book.fileSizeBytes)}</span>
                      </div>
                      <div className="truncate max-w-[120px] text-[10px] text-slate-400" title={book.pdfFileName}>
                        {book.pdfFileName || 'PDF'}
                      </div>
                    </td>

                    {/* Downloads */}
                    <td className="py-3 px-4 text-center font-mono font-bold text-slate-700 text-xs">
                      {book.downloadCount || 0}
                    </td>

                    {/* Actions */}
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setPreviewBook(book)}
                          className="p-1.5 text-blue-900 hover:bg-blue-50 rounded-lg transition-colors"
                          title="Preview PDF"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(book)}
                          className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
                          title="Edit Book Details"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(book)}
                          className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors"
                          title="Delete Book"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>

                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ========================================================= */}
      {/* POST / EDIT BOOK PDF MODAL */}
      {/* ========================================================= */}
      {bookModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-3xl w-full p-6 space-y-5 shadow-2xl border border-slate-200 my-8 max-h-[92vh] overflow-y-auto">
            
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <span className="p-2 rounded-xl bg-blue-50 text-blue-900">
                  <BookOpen className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="font-serif text-lg font-bold text-slate-900">
                    {editingBookId ? 'Edit Book / PDF Resource' : 'Post New Book & PDF Resource'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Provide bibliographic details, branch allocation, and upload the PDF file
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setBookModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="space-y-4">
              
              {/* Row 1: Title & Author */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Book / Resource Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    placeholder="e.g. Design of Machine Elements"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium focus:ring-1 focus:ring-blue-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Author(s) *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.author}
                    onChange={(e) => setFormData({ ...formData, author: e.target.value })}
                    placeholder="e.g. V.B. Bhandari / Andrew S. Tanenbaum"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium focus:ring-1 focus:ring-blue-900 focus:outline-none"
                  />
                </div>
              </div>

              {/* Row 2: Department, Semester & Category */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Academic Branch
                  </label>
                  <select
                    value={formData.departmentCode}
                    onChange={(e) => setFormData({ ...formData, departmentCode: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium"
                  >
                    {DEPARTMENTS.map((d) => (
                      <option key={d.code} value={d.code}>
                        {d.code} - {d.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Semester
                  </label>
                  <select
                    value={formData.semester}
                    onChange={(e) => setFormData({ ...formData, semester: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium"
                  >
                    <option value={0}>All Semesters / General</option>
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                      <option key={s} value={s}>Semester {s}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Resource Category
                  </label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value as LibraryBookCategory })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Row 3: VTU Subject Code & Subject Name */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    VTU Subject Code (Optional)
                  </label>
                  <input
                    type="text"
                    value={formData.subjectCode}
                    onChange={(e) => setFormData({ ...formData, subjectCode: e.target.value.toUpperCase() })}
                    placeholder="e.g. 21CS51, 21EC52, 21ME53"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono font-bold focus:ring-1 focus:ring-blue-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Subject / Course Name (Optional)
                  </label>
                  <input
                    type="text"
                    value={formData.subjectName}
                    onChange={(e) => setFormData({ ...formData, subjectName: e.target.value })}
                    placeholder="e.g. Computer Networks and Security"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium focus:ring-1 focus:ring-blue-900 focus:outline-none"
                  />
                </div>
              </div>

              {/* Row 4: Publisher, Edition, Year */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Publisher
                  </label>
                  <input
                    type="text"
                    value={formData.publisher}
                    onChange={(e) => setFormData({ ...formData, publisher: e.target.value })}
                    placeholder="e.g. Pearson / Universities Press"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Edition
                  </label>
                  <input
                    type="text"
                    value={formData.edition}
                    onChange={(e) => setFormData({ ...formData, edition: e.target.value })}
                    placeholder="e.g. 5th Edition"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Publication Year
                  </label>
                  <input
                    type="number"
                    value={formData.publicationYear}
                    onChange={(e) => setFormData({ ...formData, publicationYear: Number(e.target.value) })}
                    placeholder="e.g. 2024"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono"
                  />
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Description / Syllabus Topics Covered
                </label>
                <textarea
                  rows={3}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Overview of modules, textbook chapters, VTU syllabus alignment, and lab manual experiments..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-sans leading-relaxed focus:ring-1 focus:ring-blue-900 focus:outline-none"
                />
              </div>

              {/* ========================================================= */}
              {/* PDF ATTACHMENT / FILE UPLOAD SECTION */}
              {/* ========================================================= */}
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-blue-900" />
                    <span className="text-xs font-bold text-slate-900">PDF Document Source</span>
                  </div>

                  {/* Mode switcher */}
                  <div className="flex items-center gap-1 bg-white p-0.5 rounded-lg border border-slate-200 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, pdfUploadSource: 'file' })}
                      className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                        formData.pdfUploadSource === 'file'
                          ? 'bg-[#0B192C] text-white shadow-2xs font-semibold'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Upload File
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, pdfUploadSource: 'url' })}
                      className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                        formData.pdfUploadSource === 'url'
                          ? 'bg-[#0B192C] text-white shadow-2xs font-semibold'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Web Link
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFormData({
                          ...formData,
                          pdfUploadSource: 'sample',
                          pdfUrl: DEFAULT_SAMPLE_PDF_DATA_URL,
                          pdfFileName: 'vtu_course_notes_sample.pdf',
                          fileSizeBytes: 2097152
                        });
                        triggerSuccess('Applied verified VTU sample PDF template.');
                      }}
                      className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                        formData.pdfUploadSource === 'sample'
                          ? 'bg-[#0B192C] text-white shadow-2xs font-semibold'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Sample Template
                    </button>
                  </div>
                </div>

                {formData.pdfUploadSource === 'file' && (
                  <div className="space-y-2">
                    <input
                      ref={pdfFileInputRef}
                      type="file"
                      accept=".pdf,application/pdf"
                      onChange={handlePdfFileChange}
                      className="hidden"
                      id="pdfFileInput"
                    />

                    <div
                      onClick={() => pdfFileInputRef.current?.click()}
                      className="border-2 border-dashed border-slate-300 hover:border-blue-900 hover:bg-white rounded-xl p-6 text-center cursor-pointer transition-all space-y-2"
                    >
                      <div className="w-10 h-10 rounded-full bg-blue-50 text-blue-900 flex items-center justify-center mx-auto">
                        <Upload className="w-5 h-5" />
                      </div>
                      <div className="text-xs font-semibold text-slate-800">
                        Click to select PDF file from your device
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        Supports .pdf files up to 25 MB
                      </div>
                    </div>

                    {formData.pdfFileName && (
                      <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between text-xs text-emerald-900">
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          <span className="font-mono font-medium">{formData.pdfFileName}</span>
                          <span className="text-[11px] text-emerald-700">({formatBytes(formData.fileSizeBytes)})</span>
                        </div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-white/60 px-2 py-0.5 rounded">
                          Ready to Post
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {formData.pdfUploadSource === 'url' && (
                  <div className="space-y-2">
                    <label className="block text-[11px] font-semibold text-slate-600">
                      External Public PDF URL:
                    </label>
                    <input
                      type="url"
                      value={formData.externalUrlInput}
                      onChange={(e) => setFormData({ ...formData, externalUrlInput: e.target.value })}
                      placeholder="https://example.com/materials/vtu-syllabus-notes.pdf"
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-mono"
                    />
                    <p className="text-[10px] text-slate-500">
                      Enter direct link to a PDF document hosted on an institutional portal or Google Drive.
                    </p>
                  </div>
                )}

                {formData.pdfUploadSource === 'sample' && (
                  <div className="p-3 bg-blue-50/70 border border-blue-200 rounded-xl text-xs text-blue-950 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-blue-700 shrink-0" />
                    <span>
                      Standard verified academic VTU PDF template attached ({formData.pdfFileName}, {formatBytes(formData.fileSizeBytes)}).
                    </span>
                  </div>
                )}
              </div>

              {/* Cover Image Selection */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Select Book Cover Preset / Theme
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {PRESET_COVERS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setFormData({ ...formData, coverImageUrl: preset.url })}
                      className={`p-2 rounded-xl border text-left flex items-center gap-2 transition-all ${
                        formData.coverImageUrl === preset.url
                          ? 'border-blue-900 bg-blue-50/50 ring-1 ring-blue-900'
                          : 'border-slate-200 hover:border-slate-300 bg-slate-50'
                      }`}
                    >
                      <img
                        src={preset.url}
                        alt={preset.label}
                        className="w-8 h-8 rounded-lg object-cover shrink-0"
                      />
                      <span className="text-[11px] font-medium text-slate-800 line-clamp-1">
                        {preset.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Featured toggle */}
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="isFeaturedBook"
                  checked={formData.isFeatured}
                  onChange={(e) => setFormData({ ...formData, isFeatured: e.target.checked })}
                  className="rounded text-blue-900 focus:ring-blue-900 w-4 h-4"
                />
                <label htmlFor="isFeaturedBook" className="text-xs font-semibold text-slate-800 cursor-pointer">
                  Mark as Recommended / Featured Resource for VTU Scheme
                </label>
              </div>

              {/* Modal Action Buttons */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setBookModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-[#0B192C] hover:bg-slate-800 text-white rounded-xl text-xs font-bold shadow-xs transition-colors flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4 text-amber-400" />
                  <span>{editingBookId ? 'Save Changes' : 'Publish Book & PDF'}</span>
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* IN-APP PDF VIEWER MODAL */}
      {/* ========================================================= */}
      {previewBook && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 animate-in fade-in">
          <div className={`bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-slate-300 transition-all ${
            previewFullscreen ? 'w-full h-full rounded-none' : 'max-w-4xl w-full h-[88vh]'
          }`}>
            <div className="bg-[#0B192C] text-white p-3.5 px-6 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <FileText className="w-5 h-5 text-amber-400 shrink-0" />
                <div className="min-w-0">
                  <h4 className="font-serif text-sm sm:text-base font-bold text-white truncate">
                    {previewBook.title}
                  </h4>
                  <div className="text-[11px] text-slate-300 font-mono">
                    {previewBook.author} · {previewBook.departmentCode} · {formatBytes(previewBook.fileSizeBytes)}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setPreviewFullscreen(!previewFullscreen)}
                  className="p-1.5 text-slate-300 hover:text-white rounded-lg"
                  title="Toggle Fullscreen"
                >
                  {previewFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewBook(null)}
                  className="p-1.5 text-slate-300 hover:text-white rounded-lg"
                  title="Close Preview"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 bg-slate-900 relative">
              {previewBook.pdfUrl ? (
                <iframe
                  src={previewBook.pdfUrl}
                  title={previewBook.title}
                  className="w-full h-full border-0 bg-slate-900"
                />
              ) : (
                <div className="p-8 text-center text-slate-400">
                  No preview available for this document.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* DELETE CONFIRMATION MODAL */}
      {/* ========================================================= */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 text-center space-y-4 shadow-2xl border border-rose-200">
            <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>

            <div className="space-y-1.5">
              <h3 className="font-serif text-lg font-bold text-slate-900">
                Delete Learning Resource
              </h3>
              <p className="text-sm font-semibold text-slate-800">
                "{deleteTarget.title}"
              </p>
              <p className="text-xs text-slate-500 font-mono">
                {deleteTarget.author} · {deleteTarget.departmentCode} (Sem {deleteTarget.semester || 'All'})
              </p>
              <div className="mt-2 p-3 bg-amber-50 border border-amber-200 rounded-xl text-left text-xs text-amber-900">
                This will remove the book, metadata, and attached PDF from the student digital library catalog.
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="flex-1 py-2.5 px-4 border border-slate-300 text-slate-700 rounded-xl text-xs font-semibold hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleExecuteDelete}
                className="flex-1 py-2.5 px-4 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-xs"
              >
                Yes, Delete Book
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
