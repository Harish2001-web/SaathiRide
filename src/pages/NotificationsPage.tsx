import React, { useState } from 'react';
import { Bell, Check } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { formatNotificationType } from '../shared/labels';
import type { AppPage } from '../components/layout/Navbar';

interface NotificationsPageProps {
  onNavigate: (page: AppPage, journeyId?: string) => void;
}

export function NotificationsPage({ onNavigate }: NotificationsPageProps) {
  const { currentUser } = useAuth();
  const { notifications, markNotificationRead } = useData();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  if (!currentUser) return null;

  const mine = notifications.filter(
    (n) => n.userId === currentUser.uid && (filter === 'all' || !n.read)
  );

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-bold ${
              filter === 'all' ? 'bg-slate-900 text-white' : 'text-slate-600'
            }`}
          >
            All Alerts
          </button>
          <button
            type="button"
            onClick={() => setFilter('unread')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-bold ${
              filter === 'unread' ? 'bg-slate-900 text-white' : 'text-slate-600'
            }`}
          >
            Unread Only
          </button>
        </div>
      </div>

      {mine.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          You are all caught up—no notifications to review.
        </div>
      ) : (
        <div className="space-y-3">
          {mine.map((n) => (
            <article
              key={n.id}
              className={`flex flex-col justify-between gap-3 rounded-2xl border p-5 sm:flex-row sm:items-center ${
                n.read ? 'border-slate-200 bg-white' : 'border-emerald-300 bg-emerald-50/40'
              }`}
            >
              <div className="flex items-start gap-3">
                <Bell
                  className={`mt-0.5 h-4 w-4 shrink-0 ${
                    n.read ? 'text-slate-400' : 'text-emerald-600'
                  }`}
                />
                <div>
                  <p className="text-sm font-bold text-slate-900">{n.title}</p>
                  <p className="mt-0.5 text-xs text-slate-600">{n.body}</p>
                  <p className="mt-1 text-[11px] text-slate-400">
                    {formatNotificationType(n.type)} · {new Date(n.createdAt).toLocaleString()}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {n.relatedJourneyId && (
                  <button
                    type="button"
                    onClick={() => {
                      void markNotificationRead(n.id);
                      onNavigate('ride-details', n.relatedJourneyId);
                    }}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    View Ride
                  </button>
                )}
                {!n.read && (
                  <button
                    type="button"
                    onClick={() => void markNotificationRead(n.id)}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Mark Read
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
