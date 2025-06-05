
"use client";

import { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { Users, UserCheck, UserX, CalendarDays, Filter, BarChartBig, TrendingUp } from "lucide-react";
import { getLeads } from "@/lib/mock-data";
import type { Lead, UserRole } from "@/types";
import { format, getYear, getMonth, parseISO } from "date-fns";

const CEO_EMAIL = "ceo@saraswate.com";

const months = [
  { value: "all", label: "All Months" }, { value: "0", label: "January" }, { value: "1", label: "February" },
  { value: "2", label: "March" }, { value: "3", label: "April" }, { value: "4", label: "May" },
  { value: "5", label: "June" }, { value: "6", label: "July" }, { value: "7", label: "August" },
  { value: "8", label: "September" }, { value: "9", label: "October" }, { value: "10", label: "November" },
  { value: "11", label: "December" },
];

interface StatData {
  title: string;
  value: number;
  icon: React.ElementType;
  description: string;
}

interface CgoLeadStats {
  totalLeads: number;
  convertedToCustomer: number;
  droppedLeads: number;
}

export default function CgoDashboardPage() {
  const { currentUser, loading: authLoading } = useAuth();
  const router = useRouter();
  const { toast } = useToast();

  const [isAuthorized, setIsAuthorized] = useState(false);
  const [allLeadsData, setAllLeadsData] = useState<Lead[]>([]);
  const [cgoLeads, setCgoLeads] = useState<Lead[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(true);

  const [selectedYear, setSelectedYear] = useState<string>("all");
  const [selectedMonth, setSelectedMonth] = useState<string>("all");
  const [availableYears, setAvailableYears] = useState<string[]>(["all"]);
  const [stats, setStats] = useState<CgoLeadStats>({ totalLeads: 0, convertedToCustomer: 0, droppedLeads: 0 });
  const [monthlyChartData, setMonthlyChartData] = useState<any[]>([]);


  useEffect(() => {
    if (!authLoading && currentUser) {
      const userIsCGO = currentUser.roles?.includes('CGO' as UserRole);
      const userIsCEO = currentUser.email === CEO_EMAIL;
      if (userIsCGO || userIsCEO) {
        setIsAuthorized(true);
      } else {
        toast({ title: "Access Denied", description: "You are not authorized to view this page.", variant: "destructive" });
        router.replace("/my-tasks");
      }
    } else if (!authLoading && !currentUser) {
      router.replace("/login");
    }
  }, [currentUser, authLoading, router, toast]);

  useEffect(() => {
    if (isAuthorized && currentUser) {
      setIsLoadingData(true);
      getLeads()
        .then(leads => {
          setAllLeadsData(leads);
          const leadsByCgo = leads.filter(lead => lead.createdBy === currentUser.id);
          setCgoLeads(leadsByCgo);

          const years = Array.from(new Set(leadsByCgo.map(lead => getYear(new Date(lead.createdAt)).toString()))).sort((a, b) => parseInt(b) - parseInt(a));
          setAvailableYears(["all", ...years]);
        })
        .catch(error => {
          console.error("Error fetching leads for CGO dashboard:", error);
          toast({ title: "Error", description: "Could not load lead data.", variant: "destructive" });
        })
        .finally(() => setIsLoadingData(false));
    }
  }, [isAuthorized, currentUser, toast]);

  useEffect(() => {
    if (cgoLeads.length > 0) {
      const filtered = cgoLeads.filter(lead => {
        const leadDate = new Date(lead.createdAt);
        const yearMatch = selectedYear === "all" || getYear(leadDate).toString() === selectedYear;
        const monthMatch = selectedMonth === "all" || getMonth(leadDate).toString() === selectedMonth;
        return yearMatch && monthMatch;
      });

      const newStats: CgoLeadStats = {
        totalLeads: filtered.length,
        convertedToCustomer: filtered.filter(l => l.status === "Customer").length,
        droppedLeads: filtered.filter(l => l.status === "Dropped").length,
      };
      setStats(newStats);

      // Prepare chart data (monthly breakdown for the selected year or all years)
      const monthlyData: Record<string, { name: string, total: number, converted: number, dropped: number }> = {};
      months.slice(1).forEach(m => { // Skip "All Months"
        monthlyData[m.value] = { name: m.label.substring(0,3), total: 0, converted: 0, dropped: 0 };
      });
      
      const leadsForChart = selectedYear === "all" ? cgoLeads : cgoLeads.filter(lead => getYear(new Date(lead.createdAt)).toString() === selectedYear);

      leadsForChart.forEach(lead => {
        const monthIndex = getMonth(new Date(lead.createdAt)).toString();
        if (monthlyData[monthIndex]) {
          monthlyData[monthIndex].total++;
          if (lead.status === "Customer") monthlyData[monthIndex].converted++;
          if (lead.status === "Dropped") monthlyData[monthIndex].dropped++;
        }
      });
      setMonthlyChartData(Object.values(monthlyData));
    } else {
      setStats({ totalLeads: 0, convertedToCustomer: 0, droppedLeads: 0 });
      setMonthlyChartData([]);
    }
  }, [cgoLeads, selectedYear, selectedMonth]);


  const displayStats: StatData[] = [
    { title: "Total Leads Added", value: stats.totalLeads, icon: Users, description: "Leads you've brought in." },
    { title: "Converted to Customer", value: stats.convertedToCustomer, icon: UserCheck, description: "Leads that became customers." },
    { title: "Dropped Leads", value: stats.droppedLeads, icon: UserX, description: "Leads that did not convert." },
  ];

  if (authLoading || isLoadingData || !isAuthorized) {
    return (
      <div className="p-4 md:p-8">
        <div className="flex items-center space-x-3 mb-6">
          <Skeleton className="h-8 w-8 rounded-full" />
          <Skeleton className="h-8 w-48" />
        </div>
        <div className="grid gap-4 md:grid-cols-3 mb-6">
          {[1, 2, 3].map(i => (
            <Card key={i}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <Skeleton className="h-5 w-3/4" /> <Skeleton className="h-6 w-6" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-8 w-1/2 mb-1" /> <Skeleton className="h-4 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
        <Skeleton className="h-10 w-full max-w-xs mb-4" />
        <Skeleton className="h-80 w-full" />
      </div>
    );
  }


  return (
    <div className="p-4 md:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex items-center space-x-3">
          <TrendingUp className="h-8 w-8 text-primary" />
          <h1 className="text-3xl font-bold tracking-tight">CGO Dashboard</h1>
        </div>
        <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
          <div className="space-y-1.5 w-full sm:w-auto">
            <Label htmlFor="year-filter" className="text-xs">Year</Label>
            <Select value={selectedYear} onValueChange={setSelectedYear}>
              <SelectTrigger id="year-filter" className="h-9">
                <SelectValue placeholder="Select Year" />
              </SelectTrigger>
              <SelectContent>
                {availableYears.map(year => (
                  <SelectItem key={year} value={year}>{year === "all" ? "All Years" : year}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5 w-full sm:w-auto">
            <Label htmlFor="month-filter" className="text-xs">Month</Label>
            <Select value={selectedMonth} onValueChange={setSelectedMonth}>
              <SelectTrigger id="month-filter" className="h-9">
                <SelectValue placeholder="Select Month" />
              </SelectTrigger>
              <SelectContent>
                {months.map(month => (
                  <SelectItem key={month.value} value={month.value}>{month.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {displayStats.map(stat => (
          <Card key={stat.title}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{stat.title}</CardTitle>
              <stat.icon className="h-5 w-5 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stat.value}</div>
              <p className="text-xs text-muted-foreground">{stat.description}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {cgoLeads.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center">
                <BarChartBig className="mr-2 h-5 w-5 text-primary" />
                Monthly Lead Activity ({selectedYear === "all" ? "All Years" : selectedYear})
            </CardTitle>
            <CardDescription>
                Breakdown of leads added, converted, and dropped per month.
            </CardDescription>
          </CardHeader>
          <CardContent className="h-[350px] p-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyChartData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis fontSize={12} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: 'hsl(var(--background))', border: '1px solid hsl(var(--border))', borderRadius: 'var(--radius)'}}
                  labelStyle={{ color: 'hsl(var(--foreground))', fontWeight: 'bold' }}
                  itemStyle={{ color: 'hsl(var(--foreground))' }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="total" name="Total Added" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                <Bar dataKey="converted" name="Converted" fill="hsl(var(--chart-2))" radius={[4, 4, 0, 0]} />
                <Bar dataKey="dropped" name="Dropped" fill="hsl(var(--destructive))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      ) : (
         <Card className="col-span-1 md:col-span-3">
            <CardContent className="text-center py-10">
                <p className="text-muted-foreground">No lead data found for you to display statistics.</p>
            </CardContent>
         </Card>
      )}
    </div>
  );
}
