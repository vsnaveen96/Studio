
import type { UserRole } from '@/types';
import { FileText, Users, UsersRound, ClipboardCheck, FileCheck2, Receipt, BookMarked } from "lucide-react";
import type React from 'react';

export interface DocCategory {
  id: string;
  title: string;
  description: string;
  icon: React.ElementType;
  defaultAccess?: UserRole[];
}

export const docCategoriesConfig: DocCategory[] = [
  { id: 'proposal', title: "Proposal / Scope", description: "Initial proposals, scope of work documents.", icon: FileText, defaultAccess: ['CGO'] },
  { id: 'client_meetings', title: "Client Meetings", description: "Minutes, agendas, and notes from client discussions.", icon: Users, defaultAccess: ['CGO', 'CTO'] },
  { id: 'dev_meetings', title: "Internal Dev Meetings", description: "Notes from internal team meetings and technical discussions.", icon: UsersRound, defaultAccess: ['CGO', 'CTO', 'Developer', 'CRM Manager'] },
  { id: 'testing', title: "Testing / QA", description: "Test plans, QA reports, bug documentation.", icon: ClipboardCheck, defaultAccess: ['CGO', 'CTO', 'Developer', 'CRM Manager'] },
  { id: 'closure', title: "Project Closure", description: "Sign-offs, final reports, and project completion documents.", icon: FileCheck2, defaultAccess: ['CGO'] },
  { id: 'invoices', title: "Invoices & Billing", description: "Invoices and billing related documents (CEO Access Only).", icon: Receipt }, // No defaultAccess here, CEO only logic handled in UI
  { id: 'other', title: "Other Documents", description: "Any other relevant project documents.", icon: BookMarked },
];
