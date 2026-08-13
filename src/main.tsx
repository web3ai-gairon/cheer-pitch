import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import './index.css';
import { PitchTapPage } from './routes/PitchTapPage';
import { PitchStagePage } from './routes/PitchStagePage';
import { PitchAdminPage } from './routes/PitchAdminPage';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/admin" replace />} />

        {/* Role-locked tap URLs — distribute the right one to each audience. */}
        <Route path="/s" element={<PitchTapPage forcedUserType="student" />} />
        <Route path="/c" element={<PitchTapPage forcedUserType="company" />} />
        {/* Picker URL (kept for admin testing — not for distribution). */}
        <Route path="/tap" element={<PitchTapPage />} />

        {/* Big-screen stage display for projectors. */}
        <Route path="/stage" element={<PitchStagePage />} />

        {/* Organizer page: presenter names, active switching, status, export. */}
        <Route path="/admin" element={<PitchAdminPage />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>
);
