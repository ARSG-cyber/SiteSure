import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Search, Users } from 'lucide-react';
import { projectService } from '../services/projectService';
import { ProjectMember } from '../types';
import { formatRoleLabel } from '../utils/format';
import { PageHeader } from '../components/layout/PageHeader';
import { LoadingState } from '../components/ui/LoadingState';
import { DataTable, Column } from '../components/ui/DataTable';
import { Avatar } from '../components/ui/Avatar';
import { Badge } from '../components/ui/Badge';
import { EmptyState } from '../components/ui/EmptyState';

export const TeamPage: React.FC = () => {
  const [search, setSearch] = useState('');

  const { data: team = [], isLoading } = useQuery({
    queryKey: ['team-directory'],
    queryFn: () => projectService.listAllTeam(),
  });

  const filtered = team.filter((m) => {
    const q = search.toLowerCase();
    return (
      !q ||
      m.full_name.toLowerCase().includes(q) ||
      m.project_role.toLowerCase().includes(q) ||
      (m.project_name || '').toLowerCase().includes(q)
    );
  });

  const columns: Column<ProjectMember>[] = [
    {
      key: 'member',
      header: 'Team Member',
      render: (m) => (
        <div className="flex items-center gap-2.5">
          <Avatar name={m.full_name} src={m.avatar_url} size="sm" />
          <div>
            <div className="font-bold text-[#252824]">{m.full_name}</div>
            <div className="text-xs text-[#777B73]">{m.email}</div>
          </div>
        </div>
      ),
    },
    {
      key: 'orgRole',
      header: 'Organization Role',
      render: (m) => (
        <span className="text-xs font-semibold text-[#252824]">
          {formatRoleLabel(m.organization_role)}
        </span>
      ),
    },
    {
      key: 'project',
      header: 'Project',
      render: (m) => (
        <Link
          to={`/projects/${m.project_id}`}
          className="text-xs font-semibold text-[#D97745] hover:underline"
        >
          {m.project_code} · {m.project_name}
        </Link>
      ),
    },
    {
      key: 'responsibility',
      header: 'Project Responsibility',
      render: (m) => <span className="text-xs text-[#252824]">{m.project_role}</span>,
    },
    {
      key: 'tasks',
      header: 'Assigned Tasks',
      render: (m) => <span className="text-xs font-bold">{m.assigned_task_count}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (m) => (
        <Badge
          value={m.is_active ? 'ACTIVE' : 'CANCELLED'}
          label={m.is_active ? 'Active' : 'Inactive'}
        />
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Project Team Members"
        description="Directory of engineers, supervisors, workers, and subcontractors assigned across projects"
      />

      <div className="ss-card p-4">
        <div className="relative max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#777B73]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search member, responsibility, or project..."
            className="ss-input pl-9"
          />
        </div>
      </div>

      {isLoading ? (
        <LoadingState label="Loading project team assignments..." />
      ) : (
        <DataTable
          columns={columns}
          data={filtered}
          keyExtractor={(m) => m.id}
          emptyState={
            <EmptyState
              icon={Users}
              title="No team assignments found"
              description="Assign organization members inside a project's Team tab."
            />
          }
        />
      )}
    </div>
  );
};
