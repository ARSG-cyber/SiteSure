import React, { useEffect, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { organizationService } from '../services/organizationService';
import { getApiErrorMessage } from '../services/apiClient';
import { useAuth } from '../context/AuthContext';
import { formatDate } from '../utils/format';
import { PageHeader } from '../components/layout/PageHeader';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { LoadingState } from '../components/ui/LoadingState';

export const OrganizationSettingsPage: React.FC = () => {
  const { refreshSession } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [savedMsg, setSavedMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const { data: org, isLoading } = useQuery({
    queryKey: ['organization-current'],
    queryFn: () => organizationService.getCurrent(),
  });

  useEffect(() => {
    if (org) {
      setName(org.name || '');
      setEmail(org.email || '');
      setPhone(org.phone || '');
      setAddress(org.address || '');
      setLogoUrl(org.logo_url || org.logoUrl || '');
    }
  }, [org]);

  const mutation = useMutation({
    mutationFn: () =>
      organizationService.updateCurrent({
        name,
        email: email || null,
        phone: phone || null,
        address: address || null,
        logoUrl: logoUrl || null,
      }),
    onSuccess: async () => {
      await refreshSession();
      setErrorMsg('');
      setSavedMsg('Organization details updated.');
    },
    onError: (err) => setErrorMsg(getApiErrorMessage(err)),
  });

  if (isLoading || !org) {
    return <LoadingState label="Loading organization settings..." />;
  }

  return (
    <div className="max-w-2xl space-y-6">
      <PageHeader
        title="Organization Settings"
        description="Manage company profile, contact details, and workspace status"
        actions={<Badge value={org.status} />}
      />

      <div className="ss-card p-6">
        {savedMsg && (
          <div className="mb-4 rounded border border-[#CCDEC9] bg-[#EAF0E8] px-3 py-2 text-xs text-[#476B4E]">
            {savedMsg}
          </div>
        )}
        {errorMsg && (
          <div className="mb-4 rounded border border-[#ECC9C4] bg-[#F9EBEB] px-3 py-2 text-xs text-[#A2463A]">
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
            label="Organization Name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Contact Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Input
              label="Phone Number"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>
          <Input
            label="Office Address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
          />
          <Input
            label="Logo URL"
            value={logoUrl}
            onChange={(e) => setLogoUrl(e.target.value)}
            placeholder="https://..."
          />

          <div className="flex items-center justify-between border-t border-[#E8E8E2] pt-4 text-xs text-[#777B73]">
            <span>Workspace Created: {formatDate(org.created_at || org.createdAt)}</span>
            <Button type="submit" loading={mutation.isPending}>
              Save Organization Settings
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
