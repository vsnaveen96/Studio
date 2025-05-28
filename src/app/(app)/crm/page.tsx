
// src/app/(app)/crm/page.tsx
"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Briefcase, PlusCircle } from "lucide-react";

// This is a placeholder page for the CRM.
// In a real application, you'd fetch and display leads/customers here.

export default function CrmPage() {
  return (
    <div className="container mx-auto py-8">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center space-x-3">
          <Briefcase className="h-8 w-8 text-primary" />
          <h1 className="text-3xl font-bold tracking-tight">CRM - Leads & Customers</h1>
        </div>
        <Button variant="outline">
          <PlusCircle className="mr-2 h-4 w-4" /> Add New Lead
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Leads Overview</CardTitle>
          <CardDescription>
            Manage your leads and customer relationships. (Placeholder Content)
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-10 text-muted-foreground">
            <p>CRM functionality is under development.</p>
            <p>Leads and customer data will be displayed here.</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
