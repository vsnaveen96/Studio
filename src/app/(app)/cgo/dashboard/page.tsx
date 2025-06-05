
"use client";

import { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { Users, UserCheck, UserX, Target as TargetIcon, IndianRupee as RupeeIcon, BarChartBig, TrendingUp, Loader2 } from "lucide-react";
import { getLeads, getUsers, setCgoYearlyTarget, updateCgoYearlyProgress } from "@/lib/mock-data";
import type { Lead, User, UserRole, CgoYearlyTarget, CgoYearlyProgress } from "@/types";
import { format, getYear, getMonth, parseISO } from "date-fns";
import { db } from "@/lib/firebase";
import { ref as dbRef, onValue, off } from "firebase/database";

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
  const [allSystemUsers, setAllSystemUsers] = useState<User[]>([]);
  const [cgoLeads, setCgoLeads] = useState<Lead[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(true); // For leads & users
  const [isLoadingTargetAndProgress, setIsLoadingTargetAndProgress] = useState(true); // For target/progress section

  const [selectedYear, setSelectedYear] = useState<string>("all");
  const [selectedMonth, setSelectedMonth] = useState<string>("all");
  const [availableYears, setAvailableYears] = useState<string[]>(["all"]);
  const [stats, setStats] = useState<CgoLeadStats>({ totalLeads: 0, convertedToCustomer: 0, droppedLeads: 0 });
  const [monthlyChartData, setMonthlyChartData] = useState<any[]>([]);

  // Target and Progress States
  const [selectedYearTarget, setSelectedYearTarget] = useState<CgoYearlyTarget | null>(null);
  const [selectedYearCgoProgress, setSelectedYearCgoProgress] = useState<CgoYearlyProgress | null>(null);
  const [targetInputAmount, setTargetInputAmount] = useState<string>("");
  const [progressInputAmount, setProgressInputAmount] = useState<string>("");
  const [isSettingTarget, setIsSettingTarget] = useState(false);
  const [isUpdatingProgress, setIsUpdatingProgress] = useState(false);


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
      Promise.all([
        getLeads(),
        getUsers()
      ])
      .then(([leads, users]) => {
        setAllLeadsData(leads);
        setAllSystemUsers(users);
      })
      .catch(error => {
        console.error("Error fetching initial data for CGO dashboard:", error);
        toast({ title: "Error", description: "Could not load initial dashboard data.", variant: "destructive" });
        setIsLoadingData(false);
      });
    }
  }, [isAuthorized, currentUser, toast]);

  useEffect(() => {
    if (isAuthorized && currentUser && allLeadsData.length > 0 && allSystemUsers.length > 0) {
      let leadsToProcess: Lead[] = [];
      const isCEOViewing = currentUser.email === CEO_EMAIL;
      const isCurrentUserCGO = currentUser.roles?.includes('CGO' as UserRole);

      if (isCEOViewing && !isCurrentUserCGO) {
        const cgoUserIds = allSystemUsers
          .filter(user => user.roles?.includes('CGO'as UserRole))
          .map(user => user.id);
        if (cgoUserIds.length > 0) {
          leadsToProcess = allLeadsData.filter(lead => lead.createdBy && cgoUserIds.includes(lead.createdBy));
        } else {
           toast({ title: "No CGO Users", description: "No users with the CGO role found to display data.", variant: "info", duration: 5000 });
        }
      } else {
        leadsToProcess = allLeadsData.filter(lead => lead.createdBy === currentUser.id);
      }
      
      setCgoLeads(leadsToProcess);
      const years = Array.from(new Set(leadsToProcess.map(lead => getYear(new Date(lead.createdAt)).toString()))).sort((a, b) => parseInt(b) - parseInt(a));
      setAvailableYears(["all", ...years]);
      if (years.length > 0 && selectedYear === "all") {
         setSelectedYear(years[0]); // Default to most recent year if "all" was selected and years are available
      } else if (years.length === 0 && selectedYear !== "all") {
         setSelectedYear("all"); // If no years for data, reset to "all"
      }

      setIsLoadingData(false);
    } else if (isAuthorized && currentUser && (allLeadsData.length === 0 || allSystemUsers.length === 0) && !isLoadingData) {
        setIsLoadingData(false);
        setCgoLeads([]);
        setAvailableYears(["all"]);
    }
  }, [isAuthorized, currentUser, allLeadsData, allSystemUsers, toast, isLoadingData]); // Removed selectedYear

  useEffect(() => {
    if (cgoLeads) {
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

      const monthlyDataForChart: Record<string, { name: string, total: number, converted: number, dropped: number }> = {};
      months.slice(1).forEach(m => { 
        monthlyDataForChart[m.value] = { name: m.label.substring(0,3), total: 0, converted: 0, dropped: 0 };
      });
      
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
    } else {
      setStats({ totalLeads: 0, convertedToCustomer: 0, droppedLeads: 0 });
      setMonthlyChartData([]);
    }
  }, [cgoLeads, selectedYear, selectedMonth]);

  // Target & Progress Listeners
  useEffect(() => {
    let unsubscribeTarget: (() => void) | null = null;
    let unsubscribeProgress: (() => void) | null = null;

    const isCurrentUserViewingAsCgo = currentUser?.roles?.includes('CGO' as UserRole);

    if (!isAuthorized || !currentUser || selectedYear === "all") {
      setSelectedYearTarget(null);
      setSelectedYearCgoProgress(null);
      setTargetInputAmount("");
      setProgressInputAmount("");
      setIsLoadingTargetAndProgress(false);
      return;
    }

    setIsLoadingTargetAndProgress(true);
    let targetLoaded = false;
    let progressLoadedOrNotApplicable = !isCurrentUserViewingAsCgo;

    const checkLoadingComplete = () => {
      if (targetLoaded && progressLoadedOrNotApplicable) {
        setIsLoadingTargetAndProgress(false);
      }
    };

    const targetRefPath = `cgo_targets/${selectedYear}`;
    const targetRef = dbRef(db, targetRefPath);
    unsubscribeTarget = onValue(targetRef, (snapshot) => {
      if (snapshot.exists()) {
        const targetData = { year: parseInt(selectedYear), ...snapshot.val() } as CgoYearlyTarget;
        setSelectedYearTarget(targetData);
        if (currentUser.email === CEO_EMAIL) {
             setTargetInputAmount(targetData.amount?.toString() || "");
        }
      } else {
        setSelectedYearTarget(null);
         if (currentUser.email === CEO_EMAIL) {
            setTargetInputAmount("");
        }
      }
      targetLoaded = true;
      checkLoadingComplete();
    }, (error) => {
      console.error("Error fetching CGO yearly target:", error);
      toast({ title: "Error", description: "Could not load yearly target.", variant: "destructive" });
      setSelectedYearTarget(null);
      if (currentUser.email === CEO_EMAIL) setTargetInputAmount("");
      targetLoaded = true;
      checkLoadingComplete();
    });

    if (isCurrentUserViewingAsCgo) {
      const progressRefPath = `cgo_progress/${selectedYear}/${currentUser.id}`;
      const progressRef = dbRef(db, progressRefPath);
      unsubscribeProgress = onValue(progressRef, (snapshot) => {
        if (snapshot.exists()) {
          const progressData = { year: parseInt(selectedYear), cgoUserId: currentUser.id, ...snapshot.val() } as CgoYearlyProgress;
          setSelectedYearCgoProgress(progressData);
          setProgressInputAmount(progressData.achievedAmount?.toString() || "");
        } else {
          setSelectedYearCgoProgress(null);
          setProgressInputAmount("");
        }
        progressLoadedOrNotApplicable = true;
        checkLoadingComplete();
      }, (error) => {
        console.error("Error fetching CGO yearly progress:", error);
        toast({ title: "Error", description: "Could not load your yearly progress.", variant: "destructive" });
        setSelectedYearCgoProgress(null);
        setProgressInputAmount("");
        progressLoadedOrNotApplicable = true;
        checkLoadingComplete();
      });
    } else {
        checkLoadingComplete(); // If not CGO, progress is not applicable, consider it "loaded" for check
    }

    return () => {
      if (unsubscribeTarget) unsubscribeTarget();
      if (unsubscribeProgress) unsubscribeProgress();
    };
  }, [isAuthorized, currentUser, selectedYear, toast]);


  const handleSetTarget = async () => {
    if (!currentUser || currentUser.email !== CEO_EMAIL || selectedYear === "all") return;
    const amount = parseFloat(targetInputAmount);
    if (isNaN(amount) || amount < 0) {
      toast({ title: "Invalid Amount", description: "Target amount must be a non-negative number.", variant: "destructive" });
      return;
    }
    setIsSettingTarget(true);
    try {
      await setCgoYearlyTarget(parseInt(selectedYear), amount, currentUser.id);
      toast({ title: "Target Set", description: `Yearly target for ${selectedYear} set to ₹${amount.toLocaleString('en-IN')}.` });
    } catch (error: any) {
      toast({ title: "Error Setting Target", description: error.message || "Could not set target.", variant: "destructive" });
    } finally {
      setIsSettingTarget(false);
    }
  };

  const handleUpdateProgress = async () => {
    if (!currentUser || !currentUser.roles?.includes('CGO'as UserRole) || selectedYear === "all") return;
    const amount = parseFloat(progressInputAmount);
    if (isNaN(amount) || amount < 0) {
      toast({ title: "Invalid Amount", description: "Achieved amount must be a non-negative number.", variant: "destructive" });
      return;
    }
    setIsUpdatingProgress(true);
    try {
      await updateCgoYearlyProgress(parseInt(selectedYear), currentUser.id, amount);
      toast({ title: "Progress Updated", description: `Your progress for ${selectedYear} updated to ₹${amount.toLocaleString('en-IN')}.` });
    } catch (error: any) {
      toast({ title: "Error Updating Progress", description: error.message || "Could not update progress.", variant: "destructive" });
    } finally {
      setIsUpdatingProgress(false);
    }
  };


  const displayStats: StatData[] = [
    { title: "Total Leads Processed", value: stats.totalLeads, icon: Users, description: "Leads relevant to this view." },
    { title: "Converted to Customer", value: stats.convertedToCustomer, icon: UserCheck, description: "Leads that became customers." },
    { title: "Dropped Leads", value: stats.droppedLeads, icon: UserX, description: "Leads that did not convert." },
  ];

  if (authLoading || isLoadingData || !isAuthorized) {
    return (
      <div className="p-4 md:p-8">
        <div className="flex items-center space-x-3 mb-6"> <Skeleton className="h-8 w-8 rounded-full" /> <Skeleton className="h-8 w-48" /> </div>
        <div className="grid gap-4 md:grid-cols-3 mb-6"> {[1, 2, 3].map(i => ( <Card key={i}> <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"> <Skeleton className="h-5 w-3/4" /> <Skeleton className="h-6 w-6" /> </CardHeader> <CardContent> <Skeleton className="h-8 w-1/2 mb-1" /> <Skeleton className="h-4 w-full" /> </CardContent> </Card> ))} </div>
        <Skeleton className="h-10 w-full max-w-xs mb-4" /> <Skeleton className="h-80 w-full mb-6" />
        <Skeleton className="h-64 w-full" /> {/* Skeleton for target/progress area */}
      </div>
    );
  }

  const progressPercentage = selectedYearTarget && selectedYearTarget.amount > 0 && selectedYearCgoProgress
    ? (selectedYearCgoProgress.achievedAmount / selectedYearTarget.amount) * 100
    : 0;

  return (
    <div className="p-4 md:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex items-center space-x-3">
          <TrendingUp className="h-8 w-8 text-primary" />
          <h1 className="text-3xl font-bold tracking-tight">
            {currentUser?.email === CEO_EMAIL && !currentUser.roles?.includes('CGO'as UserRole) 
              ? "CGOs Performance Overview" 
              : "CGO Dashboard"}
          </h1>
        </div>
        <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
          <div className="space-y-1.5 w-full sm:w-auto">
            <Label htmlFor="year-filter" className="text-xs">Year</Label>
            <Select value={selectedYear} onValueChange={setSelectedYear}>
              <SelectTrigger id="year-filter" className="h-9"> <SelectValue placeholder="Select Year" /> </SelectTrigger>
              <SelectContent> {availableYears.map(year => ( <SelectItem key={year} value={year}>{year === "all" ? "All Years" : year}</SelectItem> ))} </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5 w-full sm:w-auto">
            <Label htmlFor="month-filter" className="text-xs">Month</Label>
            <Select value={selectedMonth} onValueChange={setSelectedMonth} disabled={selectedYear === "all"}>
              <SelectTrigger id="month-filter" className="h-9"> <SelectValue placeholder="Select Month" /> </SelectTrigger>
              <SelectContent> {months.map(month => ( <SelectItem key={month.value} value={month.value}>{month.label}</SelectItem> ))} </SelectContent>
            </Select>
            {selectedYear === "all" && <p className="text-xs text-muted-foreground pt-1">Month filter applies when a specific year is chosen.</p>}
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {displayStats.map(stat => (
          <Card key={stat.title}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"> <CardTitle className="text-sm font-medium">{stat.title}</CardTitle> <stat.icon className="h-5 w-5 text-muted-foreground" /> </CardHeader>
            <CardContent> <div className="text-2xl font-bold">{stat.value}</div> <p className="text-xs text-muted-foreground">{stat.description}</p> </CardContent>
          </Card>
        ))}
      </div>

      {selectedYear !== "all" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center"> <TargetIcon className="mr-2 h-5 w-5 text-primary"/> Yearly Target & Progress ({selectedYear}) </CardTitle>
            <CardDescription> Set and track financial targets for the CGO role for the year {selectedYear}. </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {isLoadingTargetAndProgress ? (
              <div className="space-y-4"> <Skeleton className="h-8 w-1/2" /> <Skeleton className="h-10 w-full" /> <Skeleton className="h-8 w-1/3" /> </div>
            ) : (
              <>
                <div className="space-y-2">
                  <Label className="text-base font-semibold">Target for {selectedYear}:</Label>
                  <p className="text-2xl font-bold flex items-center"> <RupeeIcon className="mr-1 h-6 w-6" /> {selectedYearTarget ? selectedYearTarget.amount.toLocaleString('en-IN', { maximumFractionDigits: 0 }) : "Not Set"} </p>
                  {selectedYearTarget?.updatedAt && ( <p className="text-xs text-muted-foreground"> Last updated: {new Date(selectedYearTarget.updatedAt).toLocaleString()} </p> )}
                </div>

                {currentUser?.email === CEO_EMAIL && (
                  <div className="p-4 border rounded-md space-y-3 bg-muted/30">
                    <Label htmlFor="targetAmount" className="font-medium">Set/Update Target for {selectedYear} (₹)</Label>
                    <div className="flex items-center gap-2">
                      <Input id="targetAmount" type="number" value={targetInputAmount} onChange={(e) => setTargetInputAmount(e.target.value)} placeholder="e.g., 2500000" disabled={isSettingTarget} className="max-w-xs"/>
                      <Button onClick={handleSetTarget} disabled={isSettingTarget || !targetInputAmount.trim()}> {isSettingTarget && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Set Target </Button>
                    </div>
                  </div>
                )}

                {currentUser?.roles?.includes('CGO'as UserRole) && (
                  <div className="space-y-3 pt-4 border-t">
                    <Label className="text-base font-semibold">Your Progress for {selectedYear}:</Label>
                    <div className="flex items-center gap-2">
                      <RupeeIcon className="mr-1 h-5 w-5 text-muted-foreground" />
                      <Input id="progressAmount" type="number" value={progressInputAmount} onChange={(e) => setProgressInputAmount(e.target.value)} placeholder="e.g., 1200000" disabled={isUpdatingProgress || !selectedYearTarget} className="max-w-xs"/>
                      <Button onClick={handleUpdateProgress} disabled={isUpdatingProgress || !progressInputAmount.trim() || !selectedYearTarget}> {isUpdatingProgress && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Update Progress </Button>
                    </div>
                    {!selectedYearTarget && <p className="text-xs text-destructive">Target not set by CEO. Progress cannot be updated.</p>}
                    {selectedYearCgoProgress?.updatedAt && ( <p className="text-xs text-muted-foreground"> Your progress last updated: {new Date(selectedYearCgoProgress.updatedAt).toLocaleString()} </p> )}

                    {selectedYearTarget && selectedYearTarget.amount > 0 && (
                      <div className="mt-2">
                        <Progress value={progressPercentage} className="h-3" />
                        <div className="flex justify-between text-xs text-muted-foreground mt-1">
                          <span>₹{selectedYearCgoProgress ? selectedYearCgoProgress.achievedAmount.toLocaleString('en-IN', { maximumFractionDigits: 0 }) : 0}</span>
                          <span>₹{selectedYearTarget.amount.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      )}

      {cgoLeads && cgoLeads.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center"> <BarChartBig className="mr-2 h-5 w-5 text-primary" /> Monthly Lead Activity ({selectedYear === "all" ? "All Time" : `Year ${selectedYear}`}) </CardTitle>
            <CardDescription> Breakdown of leads added, converted, and dropped per month. {selectedYear === "all" && " (Chart shows data across all available years)"} </CardDescription>
          </CardHeader>
          <CardContent className="h-[350px] p-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyChartData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis fontSize={12} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--background))', border: '1px solid hsl(var(--border))', borderRadius: 'var(--radius)'}} labelStyle={{ color: 'hsl(var(--foreground))', fontWeight: 'bold' }} itemStyle={{ color: 'hsl(var(--foreground))' }} />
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
                    { currentUser?.email === CEO_EMAIL && !currentUser.roles?.includes('CGO'as UserRole)
                      ? "No leads found for any CGOs based on current filters."
                      : "You haven't added any leads yet, or no leads match the current filters."}
                </p>
            </CardContent>
         </Card>
      )}
    </div>
  );
}
