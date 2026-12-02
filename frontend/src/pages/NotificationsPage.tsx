import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Check, CheckCheck } from 'lucide-react';
import { notificationService } from '../services/notificationService';
import { NotificationItem } from '../types';
import { formatRelative } from '../utils/format';
import { PageHeader } from '../components/layout/PageHeader';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { LoadingState } from '../components/ui/LoadingState';

export const NotificationsPage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [unreadOnly, setUnreadOnly] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['notifications', 'page', unreadOnly],
    queryFn: () => notificationService.list({ unreadOnly, limit: 50 }),
  });

  const markReadMutation = useMutation({
    mutationFn: (id: string) => notificationService.markRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const markAllMutation = useMutation({
    mutationFn: () => notificationService.markAllRead(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const openEntity = async (n: NotificationItem) => {
    if (!n.is_read) {
      await markReadMutation.mutateAsync(n.id);
    }
    if (n.related_entity_type === 'DEFECT' && n.related_entity_id) {
      navigate(`/defects/${n.related_entity_id}`);
    } else if (n.related_entity_type === 'PROJECT' && n.related_entity_id) {
      navigate(`/projects/${n.related_entity_id}`);
    } else if (n.related_entity_type === 'INSPECTION' && n.related_entity_id) {
      navigate(`/inspections/${n.related_entity_id}`);
    } else if (n.related_entity_type === 'TASK') {
      navigate('/tasks');
    }
  };

  const items = data?.items || [];
  const unreadCount = data?.unreadCount || 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description={`${unreadCount} unread operational alert${unreadCount === 1 ? '' : 's'}`}
        actions={
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant={unreadOnly ? 'primary' : 'outline'}
              onClick={() => setUnreadOnly((prev) => !prev)}
            >
              {unreadOnly ? 'Showing Unread' : 'Filter Unread'}
            </Button>
            {unreadCount > 0 && (
              <Button
                size="sm"
                variant="outline"
                loading={markAllMutation.isPending}
                onClick={() => markAllMutation.mutate()}
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark All Read
              </Button>
            )}
          </div>
        }
      />

      {isLoading ? (
        <LoadingState label="Loading notifications..." />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No notifications"
          description="You are completely up to date on assignments and verifications."
        />
      ) : (
        <div className="ss-card divide-y divide-[#E8E8E2]">
          {items.map((n) => (
            <div
              key={n.id}
              className={`flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between ${
                n.is_read ? 'bg-white' : 'bg-[#F8EDE5]/40'
              }`}
            >
              <button
                type="button"
                onClick={() => openEntity(n)}
                className="flex-1 text-left"
              >
                <div className="flex items-center gap-2">
                  {!n.is_read && <span className="h-2 w-2 rounded-full bg-[#D97745]" />}
                  <span className="text-sm font-bold text-[#252824]">{n.title}</span>
                  <span className="text-[11px] text-[#777B73]">{formatRelative(n.created_at)}</span>
                </div>
                <p className="mt-1 text-xs text-[#777B73]">{n.message}</p>
              </button>

              {!n.is_read && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => markReadMutation.mutate(n.id)}
                >
                  <Check className="h-3.5 w-3.5" />
                  Mark Read
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
