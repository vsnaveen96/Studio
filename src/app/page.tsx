
'use client';

import PrivateRoute from '@/components/private-route';
import SchedulePageContent from '@/components/schedule-page-content';

export default function SchedulePage() {
  return (
    <PrivateRoute>
      <SchedulePageContent />
    </PrivateRoute>
  );
}
