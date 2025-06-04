
"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Mail, AlertTriangle } from "lucide-react";

export default function OutlookPage() {
  const outlookUrl = "https://outlook.office.com/mail/";

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center space-x-3 mb-6">
        <Mail className="h-8 w-8 text-primary" />
        <h1 className="text-3xl font-bold tracking-tight">Outlook Mail</h1>
      </div>
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="flex items-center text-sm">
            <AlertTriangle className="h-4 w-4 mr-2 text-orange-500" />
            Embedding External Sites
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-xs text-muted-foreground">
            Please note: For security reasons, many websites, including Microsoft Outlook, may prevent themselves
            from being embedded into other websites (like this application) using an iframe.
            If the content below is blank or shows an error, it likely means Outlook is blocking this.
            In such cases, you would need to access Outlook directly in its own browser tab.
          </p>
        </CardContent>
      </Card>
      <div className="flex-grow rounded-lg overflow-hidden border shadow-sm">
        <iframe
          src={outlookUrl}
          title="Outlook Mail"
          className="w-full h-full border-0"
          sandbox="allow-forms allow-modals allow-popups allow-presentation allow-same-origin allow-scripts"
        />
      </div>
    </div>
  );
}
