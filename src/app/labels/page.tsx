
'use client';

import PrivateRoute from '@/components/private-route';
import LabelsPageContent from '@/components/labels-page-content';

export default function LabelsPage() {
  return (
    <PrivateRoute>
      <LabelsPageContent />
    </PrivateRoute>
  );
}
