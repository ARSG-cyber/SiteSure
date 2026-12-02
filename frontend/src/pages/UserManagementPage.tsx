import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { UserCog, UserPlus } from 'lucide-react';
import { organizationService } from '../services/organizationService';
import { getApiErrorMessage } from '../services/apiClient';
import { useAuth } from '../context/AuthContext';
import { OrganizationMember, Role } from '../types';
import { formatDate, formatRoleLabel } from '../utils/format';
import { PageHeader } from '../components/layout/PageHeader';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Modal } from '../components/ui/Modal';
import { Badge } from '../components/ui/Badge';
import { Avatar } from '../components/ui/Avatar';
import { DataTable, Column } from '../components/ui/DataTable';
import { LoadingState } from '../components/ui/LoadingState';
import { EmptyState } from '../components/ui/EmptyState';

const ROLE_OPTIONS: Array<{ value: Role; label: string }> = [
  { value: 'COMPANY_ADMIN', label: 'Company Admin' },
  { value: 'PROJECT_MANAGER', label: 'Project Manager' },
  { value: 'ENGINEER', label: 'Engineer' },
  { value: 'SUPERVISOR', label: 'Supervisor' },
  { value: 'WORKER', label: 'Worker' },
  { value: 'SUBCONTRACTOR', label: 'Subcontractor' },
];

export const UserManagementPage: React.FC = () => {
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('Password123!');
  const [role, setRole] = useState<Role>('ENGINEER');
  const [phone, setPhone] = useState('');
  const [formError, setFormError] = useState('');

  const { data: members = [], isLoading } = useQuery({
    queryKey: ['organization-members'],
    queryFn: () => organizationService.listMembers(),
  });

  const addMutation = useMutation({
    mutationFn: () =>
      organizationService.addMember({
        fullName,
        email,
        password,
        role,
        phone: phone || null,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['organization-members'] });
      setModalOpen(false);
      setFullName('');
      setEmail('');
      setPhone('');
      setFormError('');
    },
    onError: (err) => setFormError(getApiErrorMessage(err)),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: { role?: Role; isActive?: boolean } }) =>
      organizationService.updateMember(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['organization-members'] });
    },
  });

  const columns: Column<OrganizationMember>[] = [
    {
      key: 'user',
      header: 'Employee / Contractor',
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
      key: 'role',
      header: 'Role',
      render: (m) => (
        <select
          aria-label={`Role for ${m.full_name}`}
          value={m.role}
          disabled={m.user_id === currentUser?.id}
          onChange={(e) =>
            updateMutation.mutate({
              id: m.membership_id,
              payload: { role: e.target.value as Role },
            })
          }
          className="rounded border border-[#E8E8E2] bg-[#F6F6F2] px-2 py-1 text-xs font-semibold text-[#252824] disabled:opacity-60"
        >
          {ROLE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      ),
    },
    {
      key: 'joined',
      header: 'Joined',
      render: (m) => <span className="text-xs text-[#777B73]">{formatDate(m.joined_at)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (m) => (
        <Badge
          value={m.is_active ? 'ACTIVE' : 'CANCELLED'}
          label={m.is_active ? 'Active' : 'Deactivated'}
        />
      ),
    },
    {
      key: 'actions',
      header: 'Access Control',
      render: (m) =>
        m.user_id === currentUser?.id ? (
          <span className="text-xs text-[#777B73]">Current Admin</span>
        ) : (
          <Button
            size="sm"
            variant={m.is_active ? 'outline' : 'secondary'}
            onClick={() =>
              updateMutation.mutate({
                id: m.membership_id,
                payload: { isActive: !m.is_active },
              })
            }
          >
            {m.is_active ? 'Deactivate' : 'Activate'}
          </Button>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="User Management"
        description="Invite employees, assign one of the six organizational roles, and manage access"
        actions={
          <Button onClick={() => setModalOpen(true)}>
            <UserPlus className="h-4 w-4" />
            Invite / Add User
          </Button>
        }
      />

      {isLoading ? (
        <LoadingState label="Loading organization users..." />
      ) : (
        <DataTable
          columns={columns}
          data={members}
          keyExtractor={(m) => m.membership_id}
          emptyState={
            <EmptyState
              icon={UserCog}
              title="No members yet"
              description="Add project managers, engineers, supervisors, workers, and subcontractors."
            />
          }
        />
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add Organization User"
        subtitle="Create a user account inside your organization"
      >
        {formError && (
          <div className="mb-3 rounded border border-[#ECC9C4] bg-[#F9EBEB] px-3 py-2 text-xs text-[#A2463A]">
            {formError}
          </div>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addMutation.mutate();
          }}
          className="space-y-3.5"
        >
          <Input
            label="Full Name"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="e.g. Bilal Ahmed"
          />
          <Input
            label="Work Email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="bilal@company.com"
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label="Organization Role"
              value={role}
              onChange={(e) => setRole(e.target.value as Role)}
              options={ROLE_OPTIONS.map((o) => ({ value: o.value, label: formatRoleLabel(o.value) }))}
            />
            <Input
              label="Phone (Optional)"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>
          <Input
            label="Initial Password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            hint="Minimum 8 characters"
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={addMutation.isPending}>
              Create User
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
