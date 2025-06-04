
"use client";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Receipt } from "lucide-react";

export default function InvoicesPage() {
  return (
    <div className="container mx-auto py-8">
      <div className="flex items-center space-x-3 mb-6">
        <Receipt className="h-8 w-8 text-primary" />
        <h1 className="text-3xl font-bold tracking-tight">Invoices</h1>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Invoice Management</CardTitle>
          <CardDescription>
            This page will be used for managing invoices. Functionality is pending implementation.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground">
            Invoice details and management tools will appear here.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
