import React, { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext';
import { authService } from '../services/authService';
import { getApiErrorMessage } from '../services/apiClient';
import { formatRoleLabel } from '../utils/format';
import { PageHeader } from '../components/layout/PageHeader';
import { Avatar } from '../components/ui/Avatar';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';

export const ProfilePage: React.FC = () => {
  const { user, organization, refreshSession } = useAuth();
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [savedMsg, setSavedMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (user) {
      setFullName(user.fullName || '');
      setPhone(user.phone || '');
      setAvatarUrl(user.avatarUrl || '');
    }
  }, [user]);

  const mutation = useMutation({
    mutationFn: () =>
      authService.updateMe({
        fullName,
        phone: phone || null,
        avatarUrl: avatarUrl || null,
      }),
    onSuccess: async () => {
      await refreshSession();
      setErrorMsg('');
      setSavedMsg('Profile settings saved.');
    },
    onError: (err) => setErrorMsg(getApiErrorMessage(err)),
  });

  if (!user) return null;

  return (
    <div className="max-w-xl space-y-6">
      <PageHeader
        title="Profile Settings"
        description="Update your personal contact details and display information"
      />

      <div className="ss-card p-6 space-y-5">
        <div className="flex items-center gap-4 border-b border-[#E8E8E2] pb-4">
          <Avatar name={user.fullName} src={user.avatarUrl} size="lg" />
          <div>
            <div className="text-base font-bold text-[#252824]">{user.fullName}</div>
            <div className="text-xs text-[#777B73]">
              {user.email} · {formatRoleLabel(user.role)}
            </div>
            <div className="text-xs font-semibold text-[#657B63]">{organization?.name}</div>
          </div>
        </div>

        {savedMsg && (
          <div className="rounded border border-[#CCDEC9] bg-[#EAF0E8] px-3 py-2 text-xs text-[#476B4E]">
            {savedMsg}
          </div>
        )}
        {errorMsg && (
          <div className="rounded border border-[#ECC9C4] bg-[#F9EBEB] px-3 py-2 text-xs text-[#A2463A]">
            {errorMsg}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setSavedMsg('');
            mutation.mutate();
          }}
          className="space-y-4"
        >
          <Input
            label="Full Name"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
          />
          <Input
            label="Phone Number"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
          <Input
            label="Avatar Image URL"
            value={avatarUrl}
            onChange={(e) => setAvatarUrl(e.target.value)}
            placeholder="https://..."
          />
          <div className="flex justify-end">
            <Button type="submit" loading={mutation.isPending}>
              Update Profile
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
