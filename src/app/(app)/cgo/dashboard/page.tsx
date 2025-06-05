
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
import { getLeads, getUsers } from "@/lib/mock-data"; // Added getUsers
import type { Lead, User, UserRole } from "@/types"; // Added User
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
  const [allSystemUsers, setAllSystemUsers] = useState<User[]>([]); // For CEO view
  const [cgoLeads, setCgoLeads] = useState<Lead[]>([]); // Leads to be displayed based on viewer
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

  // Fetch initial data (all leads and all users)
  useEffect(() => {
    if (isAuthorized && currentUser) {
      setIsLoadingData(true);
      Promise.all([
        getLeads(),
        getUsers() // Fetch all users, needed if CEO is viewing
      ])
      .then(([leads, users]) => {
        setAllLeadsData(leads);
        setAllSystemUsers(users);
        // setIsLoadingData(false) will be handled in the processing useEffect
      })
      .catch(error => {
        console.error("Error fetching initial data for CGO dashboard:", error);
        toast({ title: "Error", description: "Could not load initial dashboard data.", variant: "destructive" });
        setIsLoadingData(false); // Set loading to false on error
      });
    }
  }, [isAuthorized, currentUser, toast]);

  // Process leads based on who is viewing
  useEffect(() => {
    if (isAuthorized && currentUser && allLeadsData && allSystemUsers) {
      let leadsToProcess: Lead[] = [];
      const isCEOViewing = currentUser.email === CEO_EMAIL;
      const isCurrentUserActuallyCGO = currentUser.roles?.includes('CGO' as UserRole);

      if (isCEOViewing && !isCurrentUserActuallyCGO) {
        // CEO is viewing, and they are NOT a CGO themselves. Show all leads from ANY CGO.
        const cgoUserIds = allSystemUsers
          .filter(user => user.roles?.includes('CGO' as UserRole))
          .map(user => user.id);

        if (cgoUserIds.length > 0) {
          leadsToProcess = allLeadsData.filter(lead => lead.createdBy && cgoUserIds.includes(lead.createdBy));
        } else {
          leadsToProcess = [];
          toast({ title: "No CGO Users", description: "No users with the CGO role found to display data.", variant: "info", duration: 5000 });
        }
      } else {
        // Either a CGO is viewing their own dashboard,
        // or CEO is viewing (and they might also be a CGO, in which case it's their 'CGO' leads)
        leadsToProcess = allLeadsData.filter(lead => lead.createdBy === currentUser.id);
      }
      
      setCgoLeads(leadsToProcess);
      setIsLoadingData(false); // Data processing complete
    } else if (isAuthorized && currentUser && !allLeadsData && !isLoadingData) {
      // Handle case where allLeadsData might be null/undefined if initial fetch failed but didn't set loading false
       setIsLoadingData(false);
       setCgoLeads([]);
    }
  }, [isAuthorized, currentUser, allLeadsData, allSystemUsers, toast]);


  // Calculate stats and chart data when cgoLeads or filters change
  useEffect(() => {
    if (cgoLeads) { // Check if cgoLeads is not null/undefined
      const filteredByTime = cgoLeads.filter(lead => {
        const leadDate = new Date(lead.createdAt);
        const yearMatch = selectedYear === "all" || getYear(leadDate).toString() === selectedYear;
        const monthMatch = selectedMonth === "all" || getMonth(leadDate).toString() === selectedMonth;
        return yearMatch && monthMatch;
      });

      const newStats: CgoLeadStats = {
        totalLeads: filteredByTime.length,
        convertedToCustomer: filteredByTime.filter(l => l.status === "Customer").length,
        droppedLeads: filteredByTime.filter(l => l.status === "Dropped").length,
      };
      setStats(newStats);

      // Prepare chart data (monthly breakdown)
      const monthlyDataForChart: Record<string, { name: string, total: number, converted: number, dropped: number }> = {};
      months.slice(1).forEach(m => { 
        monthlyDataForChart[m.value] = { name: m.label.substring(0,3), total: 0, converted: 0, dropped: 0 };
      });
      
      // Use cgoLeads for chart if "All Years" is selected, or filter cgoLeads by selectedYear for the chart
      const leadsForChartSource = selectedYear === "all" ? cgoLeads : cgoLeads.filter(lead => getYear(new Date(lead.createdAt)).toString() === selectedYear);

      leadsForChartSource.forEach(lead => {
        const monthIndex = getMonth(new Date(lead.createdAt)).toString();
        if (monthlyDataForChart[monthIndex]) {
          monthlyDataForChart[monthIndex].total++;
          if (lead.status === "Customer") monthlyDataForChart[monthIndex].converted++;
          if (lead.status === "Dropped") monthlyDataForChart[monthIndex].dropped++;
        }
      });
      setMonthlyChartData(Object.values(monthlyDataForChart));
      
      // Populate available years from the currently set cgoLeads
      const years = Array.from(new Set(cgoLeads.map(lead => getYear(new Date(lead.createdAt)).toString()))).sort((a, b) => parseInt(b) - parseInt(a));
      setAvailableYears(["all", ...years]);

    } else {
      // Reset if cgoLeads is null (e.g., during initial load or error)
      setStats({ totalLeads: 0, convertedToCustomer: 0, droppedLeads: 0 });
      setMonthlyChartData([]);
      setAvailableYears(["all"]);
    }
  }, [cgoLeads, selectedYear, selectedMonth]);


  const displayStats: StatData[] = [
    { title: "Total Leads Processed", value: stats.totalLeads, icon: Users, description: "Leads relevant to this view." },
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
          <h1 className="text-3xl font-bold tracking-tight">
            {currentUser?.email === CEO_EMAIL && !currentUser.roles?.includes('CGO' as UserRole) 
              ? "CGOs Performance Overview" 
              : "CGO Dashboard"}
          </h1>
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
            <Select value={selectedMonth} onValueChange={setSelectedMonth} disabled={selectedYear === "all" && availableYears.length > 2 /* More than 'all' and one actual year */}>
              <SelectTrigger id="month-filter" className="h-9">
                <SelectValue placeholder="Select Month" />
              </SelectTrigger>
              <SelectContent>
                {months.map(month => (
                  <SelectItem key={month.value} value={month.value}>{month.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
             {selectedYear === "all" && availableYears.length > 2 && (
                <p className="text-xs text-muted-foreground pt-1">Month filter applies when a specific year is chosen.</p>
            )}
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

      {cgoLeads && cgoLeads.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center">
                <BarChartBig className="mr-2 h-5 w-5 text-primary" />
                Monthly Lead Activity ({selectedYear === "all" ? "All Time" : `Year ${selectedYear}`})
            </CardTitle>
            <CardDescription>
                Breakdown of leads added, converted, and dropped per month.
                {selectedYear === "all" && " (Chart shows data across all available years)"}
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
                <p className="text-muted-foreground">
                    { currentUser?.email === CEO_EMAIL && !currentUser.roles?.includes('CGO' as UserRole)
                      ? "No leads found for any CGOs based on current filters."
                      : "You haven't added any leads yet, or no leads match the current filters."}
                </p>
            </CardContent>
         </Card>
      )}
    </div>
  );
}

