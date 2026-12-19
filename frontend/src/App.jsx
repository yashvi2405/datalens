// The navigation bar, and which page each address shows.
import { NavLink, Route, Routes } from 'react-router-dom';
import { UploadPage } from './pages/UploadPage.jsx';
import { ReportsPage } from './pages/ReportsPage.jsx';
import { ReportDetailPage } from './pages/ReportDetailPage.jsx';

export function App() {
  return (
    <>
      <header className="site-header">
        <span className="site-name">DataLens</span>
        {/* NavLink adds the "active" class to the link for the current page. */}
        <nav>
          <NavLink to="/">Upload</NavLink>
          <NavLink to="/reports">Reports</NavLink>
        </nav>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<UploadPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/reports/:id" element={<ReportDetailPage />} />
          <Route path="*" element={<h1>Page not found</h1>} />
        </Routes>
      </main>
    </>
  );
}
