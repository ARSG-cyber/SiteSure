import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Bell, LogOut, Menu, Plus, Search } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { notificationService } from '../../services/notificationService';
import { formatRoleLabel } from '../../utils/format';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';

interface TopbarProps {
  onOpenMobileMenu: () => void;
}

const ROUTE_TITLES: Record<string, string> = {
  dashboard: 'Dashboard',
  projects: 'Projects',
  tasks: 'Tasks',
  team: 'Team Members',
  defects: 'Defects',
  inspections: 'Inspections',
  notifications: 'Notifications',
  reports: 'Reports & Analytics',
  settings: 'Settings',
  organization: 'Organization Settings',
  users: 'User Management',
  profile: 'Profile Settings',
};

export const Topbar: React.FC<TopbarProps> = ({ onOpenMobileMenu }) => {
  const { user, organization, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');

  const { data: notifData } = useQuery({
    queryKey: ['notifications', 'header'],
    queryFn: () => notificationService.list({ limit: 5 }),
    refetchInterval: 30000,
    enabled: Boolean(user),
  });

  const unreadCount = notifData?.unreadCount || 0;

  const segments = location.pathname.split('/').filter(Boolean);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchTerm.trim()) return;
    navigate(`/defects?search=${encodeURIComponent(searchTerm.trim())}`);
    setSearchTerm('');
  };

  const quickAction = (() => {
    if (!user) return null;
    if (['COMPANY_ADMIN', 'PROJECT_MANAGER', 'ENGINEER', 'SUPERVISOR'].includes(user.role)) {
      return { label: 'Report Defect', to: '/defects?new=1' };
    }
    return { label: 'My Tasks', to: '/tasks?view=my' };
  })();

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[#E8E8E2] bg-white px-4 lg:px-6">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="rounded-md border border-[#E8E8E2] p-2 text-[#252824] hover:bg-[#F0F0EA] lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>

        <nav className="hidden sm:flex items-center gap-1.5 text-xs text-[#777B73]" aria-label="Breadcrumb">
          <Link to="/dashboard" className="font-medium hover:text-[#252824]">
            SiteSure
          </Link>
          {segments.map((seg, idx) => {
            const label = ROUTE_TITLES[seg] || (seg.length > 16 ? 'Details' : seg);
            const isLast = idx === segments.length - 1;
            return (
              <React.Fragment key={`${seg}-${idx}`}>
                <span>/</span>
                <span className={isLast ? 'font-semibold text-[#252824]' : ''}>{label}</span>
              </React.Fragment>
            );
          })}
        </nav>
      </div>

      <div className="flex items-center gap-2.5 sm:gap-3">
        <form onSubmit={handleSearchSubmit} className="hidden md:flex items-center relative">
          <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#777B73]" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search defects..."
            className="w-48 lg:w-60 rounded-md border border-[#E8E8E2] bg-[#F6F6F2] py-1.5 pl-8 pr-3 text-xs text-[#252824] placeholder:text-[#777B73] focus:border-[#D97745] focus:bg-white focus:outline-none"
          />
        </form>

        {quickAction && (
          <Button
            size="sm"
            onClick={() => navigate(quickAction.to)}
            className="hidden sm:inline-flex"
          >
            <Plus className="h-3.5 w-3.5" />
            {quickAction.label}
          </Button>
        )}

        <Link
          to="/notifications"
          aria-label="Notifications"
          className="relative rounded-md border border-[#E8E8E2] bg-white p-2 text-[#252824] hover:bg-[#F0F0EA]"
        >
          <Bell className="h-4 w-4" />
          {unreadCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#D97745] px-1 text-[10px] font-bold text-white">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </Link>

        <div className="hidden xl:flex items-center rounded-md border border-[#E8E8E2] bg-[#F6F6F2] px-2.5 py-1 text-xs font-medium text-[#252824]">
          {organization?.name}
        </div>

        {user && (
          <div className="flex items-center gap-2 border-l border-[#E8E8E2] pl-2.5">
            <Avatar name={user.fullName} src={user.avatarUrl} size="sm" />
            <div className="hidden sm:block leading-tight">
              <div className="text-xs font-bold text-[#252824]">{user.fullName}</div>
              <div className="text-[10px] font-medium text-[#777B73]">
                {formatRoleLabel(user.role)}
              </div>
            </div>
            <button
              type="button"
              onClick={logout}
              title="Sign out"
              aria-label="Sign out"
              className="ml-1 rounded-md p-1.5 text-[#777B73] hover:bg-[#F0F0EA] hover:text-[#C9685B]"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </header>
  );
};
