
"use client";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { IndianRupee } from "lucide-react"; // Changed DollarSign to IndianRupee

export default function FinancialsPage() {
  return (
    <div className="container mx-auto py-8">
      <div className="flex items-center space-x-3 mb-6">
        <IndianRupee className="h-8 w-8 text-primary" /> {/* Changed DollarSign to IndianRupee */}
        <h1 className="text-3xl font-bold tracking-tight">Financials</h1>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Financial Overview</CardTitle>
          <CardDescription>
            This page will be used for viewing financial reports and data. Functionality is pending implementation.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground">
            Financial details and reporting tools will appear here.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
