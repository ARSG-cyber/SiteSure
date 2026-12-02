import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Building2,
  CheckSquare,
  Users,
  AlertTriangle,
  ClipboardCheck,
  Bell,
  BarChart3,
  Settings,
  UserCog,
  UserCircle,
  HardHat,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Role } from '../../types';

interface NavItem {
  label: string;
  to: string;
  icon: React.FC<{ className?: string }>;
  roles?: Role[];
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    title: 'Overview',
    items: [{ label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard }],
  },
  {
    title: 'Project Operations',
    items: [
      { label: 'Projects', to: '/projects', icon: Building2 },
      { label: 'Tasks', to: '/tasks', icon: CheckSquare },
      {
        label: 'Team Members',
        to: '/team',
        icon: Users,
        roles: ['COMPANY_ADMIN', 'PROJECT_MANAGER', 'ENGINEER', 'SUPERVISOR'],
      },
    ],
  },
  {
    title: 'Quality Control',
    items: [
      { label: 'Defects', to: '/defects', icon: AlertTriangle },
      {
        label: 'Inspections',
        to: '/inspections',
        icon: ClipboardCheck,
        roles: ['COMPANY_ADMIN', 'PROJECT_MANAGER', 'ENGINEER', 'SUPERVISOR'],
      },
    ],
  },
  {
    title: 'Communication',
    items: [{ label: 'Notifications', to: '/notifications', icon: Bell }],
  },
  {
    title: 'Reporting',
    items: [
      {
        label: 'Reports',
        to: '/reports',
        icon: BarChart3,
        roles: ['COMPANY_ADMIN', 'PROJECT_MANAGER', 'ENGINEER', 'SUPERVISOR'],
      },
    ],
  },
  {
    title: 'Administration',
    items: [
      {
        label: 'Organization Settings',
        to: '/settings/organization',
        icon: Settings,
        roles: ['COMPANY_ADMIN'],
      },
      {
        label: 'User Management',
        to: '/settings/users',
        icon: UserCog,
        roles: ['COMPANY_ADMIN'],
      },
      { label: 'Profile Settings', to: '/settings/profile', icon: UserCircle },
    ],
  },
];

export const Sidebar: React.FC<{ onNavigate?: () => void }> = ({ onNavigate }) => {
  const { user, organization } = useAuth();

  return (
    <aside className="flex h-full w-[250px] flex-col border-r border-[#E8E8E2] bg-white">
      <div className="flex items-center gap-2.5 border-b border-[#E8E8E2] px-5 py-4">
        <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[#D97745] text-white">
          <HardHat className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <div className="text-base font-extrabold tracking-tight text-[#252824]">SiteSure</div>
          <div className="truncate text-[11px] font-medium text-[#777B73]">
            {organization?.name || 'Construction Control'}
          </div>
        </div>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4" aria-label="Primary Navigation">
        {NAV_GROUPS.map((group) => {
          const visibleItems = group.items.filter(
            (item) => !item.roles || (user && item.roles.includes(user.role))
          );
          if (visibleItems.length === 0) return null;

          return (
            <div key={group.title}>
              <div className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-widest text-[#777B73]">
                {group.title}
              </div>
              <div className="space-y-0.5">
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={onNavigate}
                      className={({ isActive }) =>
                        `flex items-center gap-2.5 rounded-md px-3 py-2 text-[13px] font-semibold transition-colors ${
                          isActive
                            ? 'bg-[#F8EDE5] text-[#D97745] border-l-2 border-[#D97745]'
                            : 'text-[#252824] hover:bg-[#F6F6F2] hover:text-[#252824]'
                        }`
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </NavLink>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      <div className="border-t border-[#E8E8E2] bg-[#F6F6F2]/60 px-4 py-3">
        <p className="text-[11px] font-semibold text-[#252824]">SiteSure QA Platform</p>
        <p className="text-[10px] text-[#777B73]">Every Project. Every Detail.</p>
      </div>
    </aside>
  );
};
