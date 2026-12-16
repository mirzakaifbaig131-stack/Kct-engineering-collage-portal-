import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.tsx';
import { CollegeDataProvider } from './context/CollegeDataContext.tsx';
import { Navbar } from './components/layout/Navbar.tsx';
import { NoticeTicker } from './components/layout/NoticeTicker.tsx';
import { Footer } from './components/layout/Footer.tsx';
import { ErrorBoundary } from './components/common/ErrorBoundary.tsx';
import { OfflineIndicator } from './components/common/OfflineIndicator.tsx';
import { AttendanceSyncService } from './services/attendanceSyncService.ts';

// Public Pages
import { Home } from './pages/Home.tsx';
import { About } from './pages/About.tsx';
import { Departments } from './pages/Departments.tsx';
import { DepartmentDetail } from './pages/DepartmentDetail.tsx';
import { Admissions } from './pages/Admissions.tsx';
import { Academics } from './pages/Academics.tsx';
import { Facilities } from './pages/Facilities.tsx';
import { Placements } from './pages/Placements.tsx';
import { News } from './pages/News.tsx';
import { Notices } from './pages/Notices.tsx';
import { Disclosures } from './pages/Disclosures.tsx';
import { Gallery } from './pages/Gallery.tsx';
import { Contact } from './pages/Contact.tsx';
import { Privacy } from './pages/Privacy.tsx';
import { Attendance } from './pages/Attendance.tsx';
import { Library } from './pages/Library.tsx';
import { VtuPortal } from './pages/VtuPortal.tsx';

// Student Portal Pages
import { StudentLogin } from './pages/StudentLogin.tsx';
import { StudentDashboard } from './pages/StudentDashboard.tsx';

// Admin Pages
import { AdminLogin } from './pages/admin/AdminLogin.tsx';
import { AdminDashboard } from './pages/admin/AdminDashboard.tsx';

// Scroll to top helper on navigation
function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

// Public Layout Wrapper
const PublicLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return (
    <div className="flex flex-col min-h-screen bg-slate-50 font-sans selection:bg-amber-100 selection:text-amber-900">
      <Navbar />
      <NoticeTicker />
      <main className="flex-1">
        {children}
      </main>
      <Footer />
    </div>
  );
};

export default function App() {
  useEffect(() => {
    AttendanceSyncService.startAutoSync();
  }, []);

  return (
    <ErrorBoundary>
      <AuthProvider>
        <CollegeDataProvider>
          <BrowserRouter>
            <ScrollToTop />
            <OfflineIndicator />
            <Routes>
              {/* Public Routes with Institutional Shell */}
              <Route path="/" element={<PublicLayout><Home /></PublicLayout>} />
              <Route path="/about" element={<PublicLayout><About /></PublicLayout>} />
              <Route path="/departments" element={<PublicLayout><Departments /></PublicLayout>} />
              <Route path="/departments/:slug" element={<PublicLayout><DepartmentDetail /></PublicLayout>} />
              <Route path="/admissions" element={<PublicLayout><Admissions /></PublicLayout>} />
              <Route path="/academics" element={<PublicLayout><Academics /></PublicLayout>} />
              <Route path="/facilities" element={<PublicLayout><Facilities /></PublicLayout>} />
              <Route path="/placements" element={<PublicLayout><Placements /></PublicLayout>} />
              <Route path="/news" element={<PublicLayout><News /></PublicLayout>} />
              <Route path="/notices" element={<PublicLayout><Notices /></PublicLayout>} />
              <Route path="/disclosures" element={<PublicLayout><Disclosures /></PublicLayout>} />
              <Route path="/gallery" element={<PublicLayout><Gallery /></PublicLayout>} />
              <Route path="/contact" element={<PublicLayout><Contact /></PublicLayout>} />
              <Route path="/privacy" element={<PublicLayout><Privacy /></PublicLayout>} />
              <Route path="/attendance" element={<PublicLayout><Attendance defaultTab="today" /></PublicLayout>} />
              <Route path="/attendance/today" element={<PublicLayout><Attendance defaultTab="today" /></PublicLayout>} />
              <Route path="/attendance/join" element={<PublicLayout><Attendance defaultTab="join" /></PublicLayout>} />
              <Route path="/attendance/auto" element={<PublicLayout><Attendance defaultTab="auto" /></PublicLayout>} />
              <Route path="/attendance/manual" element={<PublicLayout><Attendance defaultTab="manual" /></PublicLayout>} />
              <Route path="/attendance/reports" element={<PublicLayout><Attendance defaultTab="reports" /></PublicLayout>} />
              <Route path="/attendance/register" element={<PublicLayout><Attendance defaultTab="register" /></PublicLayout>} />
              <Route path="/library" element={<PublicLayout><Library /></PublicLayout>} />
              <Route path="/vtu" element={<PublicLayout><VtuPortal /></PublicLayout>} />

              {/* Student Portal Routes */}
              <Route path="/student/login" element={<StudentLogin />} />
              <Route path="/student/dashboard" element={<PublicLayout><StudentDashboard /></PublicLayout>} />

              {/* Admin Routes */}
              <Route path="/admin/login" element={<AdminLogin />} />
              <Route path="/admin" element={<AdminDashboard />} />

              {/* Fallback to Home */}
              <Route path="*" element={<PublicLayout><Home /></PublicLayout>} />
            </Routes>
          </BrowserRouter>
        </CollegeDataProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
