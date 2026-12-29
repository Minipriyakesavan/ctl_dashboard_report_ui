import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';

const TABS = [
  { path: '/', label: 'Overview' },
  { path: '/performers', label: 'Top & Non-Performers' },
  { path: '/departments', label: 'Department Summary' },
  { path: '/resources', label: 'All Resources' },
  { path: '/chat', label: 'AI Chat' },
];

export default function NavTabs() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isAdmin } = useAuth();

  const uploadTabLabel = user?.can_upload ? 'Upload Data' : 'Download Data';
  const canSeeAdmin = false;

  const tabs = isAdmin
    ? [...TABS, { path: '/upload', label: uploadTabLabel }, ...(canSeeAdmin ? [{ path: '/admin', label: 'Admin' }] : [])]
    : TABS;

  return (
    <div className="nav-tabs">
      {tabs.map((tab) => (
        <button
          key={tab.path}
          className={`nav-tab${location.pathname === tab.path ? ' active' : ''}`}
          onClick={() => navigate(tab.path)}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}
