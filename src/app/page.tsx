
'use client';

import PrivateRoute from '@/components/private-route';
import MetroSchedulePageContent from '@/components/metro-schedule-page-content';

export default function MetroSchedulePage() {
  return (
    <PrivateRoute>
      <MetroSchedulePageContent />
    </PrivateRoute>
  );
}
