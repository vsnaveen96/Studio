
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
import { Users, UserCheck, UserX, Target as TargetIcon, IndianRupee as RupeeIcon, BarChartBig, TrendingUp, Loader2, CalendarDays } from "lucide-react";
import { getLeads, getUsers, setCgoYearlyTarget, updateCgoYearlyProgress } from "@/lib/mock-data";
import type { Lead, User, UserRole, CgoYearlyTarget, CgoYearlyProgress } from "@/types";
import { format, getYear, getMonth, parseISO, addYears, subYears, startOfMonth } from "date-fns";
import { db } from "@/lib/firebase";
import { ref as dbRef, onValue, off } from "firebase/database";

const CEO_EMAIL = "ceo@saraswate.com";

const allCalendarMonths = [
  { value: "all", label: "All Months (FY)" }, { value: "0", label: "January" }, { value: "1", label: "February" },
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

interface FinancialYearOption {
  id: string; // e.g., "2024-03" for FY starting April 2024
  label: string; // e.g., "FY 2024-2025 (Apr)"
  startYear: number;
  startMonth: number; // 0-11
}

const generateFinancialYearLabel = (startYear: number, startMonth: number): string => {
  const endYear = startMonth === 0 ? startYear : startYear + 1; // If Jan start, FY is within same calendar year for label simplicity.
  const monthName = new Date(2000, startMonth).toLocaleString('default', { month: 'short' });
  return `FY ${startYear}-${endYear.toString().slice(-2)} (${monthName})`;
};

export default function CgoDashboardPage() {
  const { currentUser, loading: authLoading } = useAuth();
  const router = useRouter();
  const { toast } = useToast();

  const [isAuthorized, setIsAuthorized] = useState(false);
  const [allLeadsData, setAllLeadsData] = useState<Lead[]>([]);
  const [allSystemUsers, setAllSystemUsers] = useState<User[]>([]);
  const [cgoLeads, setCgoLeads] = useState<Lead[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [isLoadingTargetAndProgress, setIsLoadingTargetAndProgress] = useState(true);

  const [selectedFinancialYearId, setSelectedFinancialYearId] = useState<string>("all_time");
  const [selectedMonthFilter, setSelectedMonthFilter] = useState<string>("all"); // For lead stats within FY
  const [availableFinancialYears, setAvailableFinancialYears] = useState<FinancialYearOption[]>([]);
  
  const [stats, setStats] = useState<CgoLeadStats>({ totalLeads: 0, convertedToCustomer: 0, droppedLeads: 0 });
  const [monthlyChartData, setMonthlyChartData] = useState<any[]>([]);

  // Target and Progress States
  const [currentFinancialYearTarget, setCurrentFinancialYearTarget] = useState<CgoYearlyTarget | null>(null);
  const [currentFinancialYearCgoProgress, setCurrentFinancialYearCgoProgress] = useState<CgoYearlyProgress | null>(null);
  
  // CEO Target Setting States
  const currentCalendarYear = getYear(new Date());
  const [targetSettingStartYear, setTargetSettingStartYear] = useState<number>(currentCalendarYear);
  const [targetSettingStartMonth, setTargetSettingStartMonth] = useState<number>(3); // Default to April (0-indexed)
  const [targetInputAmount, setTargetInputAmount] = useState<string>("");
  const [isSettingTarget, setIsSettingTarget] = useState(false);

  const targetYearOptions = useMemo(() => {
    const years = [];
    for (let i = -1; i <= 2; i++) { // Current year, 1 year past, 2 years future
      years.push(currentCalendarYear + i);
    }
    return years;
  }, [currentCalendarYear]);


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
      Promise.all([ getLeads(), getUsers() ])
      .then(([leads, users]) => {
        setAllLeadsData(leads);
        setAllSystemUsers(users);
      })
      .catch(error => {
        console.error("Error fetching initial data for CGO dashboard:", error);
        toast({ title: "Error", description: "Could not load initial dashboard data.", variant: "destructive" });
      }).finally(() => setIsLoadingData(false)); // Set loading false after initial data fetch attempt
    }
  }, [isAuthorized, currentUser, toast]);

  useEffect(() => {
    if (isAuthorized && currentUser && allLeadsData.length > 0 && allSystemUsers.length > 0 && !isLoadingData) {
      let leadsToProcess: Lead[] = [];
      const isCEOViewing = currentUser.email === CEO_EMAIL;
      const isCurrentUserCGO = currentUser.roles?.includes('CGO' as UserRole);

      if (isCEOViewing && !isCurrentUserCGO) {
        const cgoUserIds = allSystemUsers.filter(user => user.roles?.includes('CGO'as UserRole)).map(user => user.id);
        if (cgoUserIds.length > 0) leadsToProcess = allLeadsData.filter(lead => lead.createdBy && cgoUserIds.includes(lead.createdBy));
        else toast({ title: "No CGO Users", description: "No users with CGO role found.", variant: "info" });
      } else {
        leadsToProcess = allLeadsData.filter(lead => lead.createdBy === currentUser.id);
      }
      setCgoLeads(leadsToProcess);
    }
  }, [isAuthorized, currentUser, allLeadsData, allSystemUsers, toast, isLoadingData]);

  // Effect to manage availableFinancialYears from cgo_targets
  useEffect(() => {
    if (!isAuthorized) return;
    const targetsRef = dbRef(db, 'cgo_targets');
    const unsubscribe = onValue(targetsRef, (snapshot) => {
      const fetchedOptions: FinancialYearOption[] = [];
      if (snapshot.exists()) {
        const targetsData = snapshot.val();
        Object.keys(targetsData).forEach(key => { // key is "YYYY-MM"
          const [yearStr, monthStr] = key.split('-');
          const year = parseInt(yearStr);
          const month = parseInt(monthStr); // 0-indexed
          if (!isNaN(year) && !isNaN(month)) {
            fetchedOptions.push({
              id: key,
              label: generateFinancialYearLabel(year, month),
              startYear: year,
              startMonth: month,
            });
          }
        });
      }
      // Sort by start date: year then month
      fetchedOptions.sort((a, b) => {
        if (a.startYear !== b.startYear) return b.startYear - a.startYear; // Descending year
        return b.startMonth - a.startMonth; // Descending month
      });
      setAvailableFinancialYears(fetchedOptions);
      if (fetchedOptions.length > 0 && selectedFinancialYearId === "all_time") {
         setSelectedFinancialYearId(fetchedOptions[0].id); // Default to most recent FY
      }
    }, (error) => {
      console.error("Error fetching CGO targets for FY options:", error);
      toast({ title: "Error", description: "Could not load financial year options.", variant: "destructive"});
    });
    return () => unsubscribe();
  }, [isAuthorized, toast, selectedFinancialYearId]);
  

  // Filter leads and prepare chart data based on selectedFinancialYearId and selectedMonthFilter
  useEffect(() => {
    if (!cgoLeads) {
      setStats({ totalLeads: 0, convertedToCustomer: 0, droppedLeads: 0 });
      setMonthlyChartData([]);
      return;
    }

    let filteredLeads = cgoLeads;
    let chartMonths = allCalendarMonths.slice(1).map(m => ({ name: m.label.substring(0,3), total: 0, converted: 0, dropped: 0 })); // Default to calendar months

    if (selectedFinancialYearId && selectedFinancialYearId !== "all_time") {
      const currentFY = availableFinancialYears.find(fy => fy.id === selectedFinancialYearId);
      if (currentFY) {
        const fyStartDate = new Date(currentFY.startYear, currentFY.startMonth, 1);
        const fyEndDate = new Date(currentFY.startYear + 1, currentFY.startMonth, 0); // Last day of month before start month of next year

        filteredLeads = cgoLeads.filter(lead => {
          const leadDate = new Date(lead.createdAt);
          return leadDate >= fyStartDate && leadDate <= fyEndDate;
        });
        
        // Prepare chart labels for the 12 months of the selected FY
        chartMonths = [];
        for (let i = 0; i < 12; i++) {
            const monthDate = new Date(currentFY.startYear, currentFY.startMonth + i, 1);
            chartMonths.push({ name: format(monthDate, "MMM"), total: 0, converted: 0, dropped: 0 });
        }

        // Further filter by selectedMonthFilter if it's not "all"
        if (selectedMonthFilter !== "all") {
          const monthIndex = parseInt(selectedMonthFilter); // 0-11
          filteredLeads = filteredLeads.filter(lead => {
            const leadDate = new Date(lead.createdAt);
            return getMonth(leadDate) === monthIndex;
          });
        }
      }
    }
    // If selectedFinancialYearId is "all_time", filteredLeads remains all cgoLeads, chart uses calendar months for current/all years

    const newStats: CgoLeadStats = {
      totalLeads: filteredLeads.length,
      convertedToCustomer: filteredLeads.filter(l => l.status === "Customer").length,
      droppedLeads: filteredLeads.filter(l => l.status === "Dropped").length,
    };
    setStats(newStats);

    // Populate chart data
    const monthlyDataForChart = [...chartMonths].map(m => ({...m})); // Create a deep copy

    filteredLeads.forEach(lead => {
        const leadDate = new Date(lead.createdAt);
        let monthKeyForChart: string;

        if (selectedFinancialYearId && selectedFinancialYearId !== "all_time") {
            // If a specific FY is selected, the chart shows months of THAT FY
            monthKeyForChart = format(leadDate, "MMM");
        } else {
            // If "All Time", chart shows calendar year months, aggregate across all years.
            // This part might need adjustment if "All Time" chart should also be FY-aware or just calendar.
            // For simplicity, let's assume "All Time" shows aggregate per calendar month name.
            monthKeyForChart = allCalendarMonths[getMonth(leadDate) + 1].label.substring(0,3);
        }
        
        const monthEntry = monthlyDataForChart.find(m => m.name === monthKeyForChart);
        if (monthEntry) {
            monthEntry.total++;
            if (lead.status === "Customer") monthEntry.converted++;
            if (lead.status === "Dropped") monthEntry.dropped++;
        }
    });
    setMonthlyChartData(monthlyDataForChart);

  }, [cgoLeads, selectedFinancialYearId, availableFinancialYears, selectedMonthFilter]);


  // Effect for fetching and listening to target and progress for the selectedFinancialYearId
 useEffect(() => {
    let unsubscribeTarget: (() => void) | null = null;
    let unsubscribeProgress: (() => void) | null = null;

    if (!isAuthorized || !currentUser || !selectedFinancialYearId || selectedFinancialYearId === "all_time") {
      setCurrentFinancialYearTarget(null);
      setCurrentFinancialYearCgoProgress(null);
      if (currentUser?.email === CEO_EMAIL) setTargetInputAmount("");
      setIsLoadingTargetAndProgress(false);
      return;
    }

    setIsLoadingTargetAndProgress(true);
    
    // Fetch Target
    const targetRefPath = `cgo_targets/${selectedFinancialYearId}`;
    const targetRef = dbRef(db, targetRefPath);
    unsubscribeTarget = onValue(targetRef, (snapshot) => {
      if (snapshot.exists()) {
        const targetData = { id: selectedFinancialYearId, ...snapshot.val() } as CgoYearlyTarget;
        setCurrentFinancialYearTarget(targetData);
        if (currentUser.email === CEO_EMAIL) {
          setTargetInputAmount(targetData.amount?.toString() || "");
        }
      } else {
        setCurrentFinancialYearTarget(null);
        if (currentUser.email === CEO_EMAIL) {
          setTargetInputAmount("");
        }
      }
      // Don't set loading false until progress is also handled
    }, (error) => {
      console.error("Error fetching CGO yearly target:", error);
      // toast({ title: "Error", description: "Could not load yearly target.", variant: "destructive" });
      setCurrentFinancialYearTarget(null);
      if (currentUser.email === CEO_EMAIL) setTargetInputAmount("");
      setIsLoadingTargetAndProgress(false); // Set loading false on error
    });

    // Fetch Progress (only if current user is CGO)
    if (currentUser.roles?.includes('CGO' as UserRole)) {
      const progressRefPath = `cgo_progress/${selectedFinancialYearId}/${currentUser.id}`;
      const progressRef = dbRef(db, progressRefPath);
      unsubscribeProgress = onValue(progressRef, (snapshot) => {
        if (snapshot.exists()) {
          const progressData = { financialYearId: selectedFinancialYearId, cgoUserId: currentUser.id, ...snapshot.val() } as CgoYearlyProgress;
          setCurrentFinancialYearCgoProgress(progressData);
        } else {
          setCurrentFinancialYearCgoProgress(null);
        }
        setIsLoadingTargetAndProgress(false); // Set loading false after progress is fetched/checked
      }, (error) => {
        console.error("Error fetching CGO yearly progress:", error);
        // toast({ title: "Error", description: "Could not load your yearly progress.", variant: "destructive" });
        setCurrentFinancialYearCgoProgress(null);
        setIsLoadingTargetAndProgress(false); // Set loading false on error
      });
    } else {
      setIsLoadingTargetAndProgress(false); // If not CGO, no progress to fetch, set loading false
    }

    return () => {
      if (unsubscribeTarget) unsubscribeTarget();
      if (unsubscribeProgress) unsubscribeProgress();
    };
  }, [isAuthorized, currentUser, selectedFinancialYearId, toast]);


  const handleSetTarget = async () => {
    if (!currentUser || currentUser.email !== CEO_EMAIL) return;
    const amount = parseFloat(targetInputAmount);
    if (isNaN(amount) || amount < 0) {
      toast({ title: "Invalid Amount", description: "Target amount must be a non-negative number.", variant: "destructive" });
      return;
    }
    
    const financialYearIdForDb = `${targetSettingStartYear}-${String(targetSettingStartMonth).padStart(2,'0')}`; // Month is 0-indexed
    const financialYearLabelForDisplay = generateFinancialYearLabel(targetSettingStartYear, targetSettingStartMonth);

    setIsSettingTarget(true);
    try {
      // Pass financialYearId (key), amount, and ceoId
      await setCgoYearlyTarget(financialYearIdForDb, amount, currentUser.id);
      toast({ title: "Target Set", description: `Target for ${financialYearLabelForDisplay} set to ₹${amount.toLocaleString('en-IN')}.` });
      // The onValue listener for targets should update availableFinancialYears and the display
      setSelectedFinancialYearId(financialYearIdForDb); // Switch view to the newly set/updated target
    } catch (error: any) {
      toast({ title: "Error Setting Target", description: error.message || "Could not set target.", variant: "destructive" });
    } finally {
      setIsSettingTarget(false);
    }
  };

  const displayStats: StatData[] = [
    { title: "Total Leads Processed", value: stats.totalLeads, icon: Users, description: "Leads relevant to current filter." },
    { title: "Converted to Customer", value: stats.convertedToCustomer, icon: UserCheck, description: "Leads that became customers." },
    { title: "Dropped Leads", value: stats.droppedLeads, icon: UserX, description: "Leads that did not convert." },
  ];

  if (authLoading || isLoadingData || !isAuthorized) {
    return (
      <div className="p-4 md:p-8">
        <div className="flex items-center space-x-3 mb-6"> <Skeleton className="h-8 w-8 rounded-full" /> <Skeleton className="h-8 w-48" /> </div>
        <div className="grid gap-4 md:grid-cols-3 mb-6"> {[1, 2, 3].map(i => ( <Card key={i}> <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"> <Skeleton className="h-5 w-3/4" /> <Skeleton className="h-6 w-6" /> </CardHeader> <CardContent> <Skeleton className="h-8 w-1/2 mb-1" /> <Skeleton className="h-4 w-full" /> </CardContent> </Card> ))} </div>
        <Skeleton className="h-10 w-full max-w-xs mb-4" /> <Skeleton className="h-80 w-full mb-6" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const progressPercentage = currentFinancialYearTarget && currentFinancialYearTarget.amount > 0 && currentFinancialYearCgoProgress
    ? Math.min(100, (currentFinancialYearCgoProgress.achievedAmount / currentFinancialYearTarget.amount) * 100)
    : 0;
  
  const selectedFYLabel = availableFinancialYears.find(fy => fy.id === selectedFinancialYearId)?.label || "Selected Period";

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
            <Label htmlFor="fy-filter" className="text-xs">Financial Year</Label>
            <Select value={selectedFinancialYearId} onValueChange={setSelectedFinancialYearId}>
              <SelectTrigger id="fy-filter" className="h-9"> <SelectValue placeholder="Select Financial Year" /> </SelectTrigger>
              <SelectContent>
                <SelectItem value="all_time">All Time</SelectItem>
                {availableFinancialYears.map(fy => ( <SelectItem key={fy.id} value={fy.id}>{fy.label}</SelectItem> ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5 w-full sm:w-auto">
            <Label htmlFor="month-filter" className="text-xs">Month (within FY)</Label>
            <Select value={selectedMonthFilter} onValueChange={setSelectedMonthFilter} disabled={selectedFinancialYearId === "all_time"}>
              <SelectTrigger id="month-filter" className="h-9"> <SelectValue placeholder="Select Month" /> </SelectTrigger>
              <SelectContent>
                 {allCalendarMonths.map(month => ( <SelectItem key={month.value} value={month.value}>{month.label}</SelectItem> ))}
              </SelectContent>
            </Select>
            {selectedFinancialYearId === "all_time" && <p className="text-xs text-muted-foreground pt-1">Month filter applies when specific FY is chosen.</p>}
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

      {selectedFinancialYearId !== "all_time" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center"> <TargetIcon className="mr-2 h-5 w-5 text-primary"/> Target & Progress ({selectedFYLabel}) </CardTitle>
            <CardDescription> Set and track financial targets for CGOs for {selectedFYLabel}. Progress updates automatically via invoicing (future). </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {isLoadingTargetAndProgress ? (
              <div className="space-y-4"> <Skeleton className="h-8 w-1/2" /> <Skeleton className="h-10 w-full" /> <Skeleton className="h-8 w-1/3" /> </div>
            ) : (
              <>
                <div className="space-y-2">
                  <Label className="text-base font-semibold">Target for {selectedFYLabel}:</Label>
                  <p className="text-2xl font-bold flex items-center"> <RupeeIcon className="mr-1 h-6 w-6" /> {currentFinancialYearTarget ? currentFinancialYearTarget.amount.toLocaleString('en-IN', { maximumFractionDigits: 0 }) : "Not Set"} </p>
                  {currentFinancialYearTarget?.updatedAt && ( <p className="text-xs text-muted-foreground"> Last updated: {new Date(currentFinancialYearTarget.updatedAt).toLocaleString()} by {currentFinancialYearTarget.updatedBy === currentUser?.id ? "You" : "Admin"} </p> )}
                </div>

                {currentUser?.email === CEO_EMAIL && (
                  <div className="p-4 border rounded-md space-y-3 bg-muted/30">
                    <Label className="font-medium text-md">Set/Update Target</Label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 items-end">
                      <div className="space-y-1.5">
                        <Label htmlFor="targetSettingStartYear" className="text-xs">Target Start Year</Label>
                        <Select value={targetSettingStartYear.toString()} onValueChange={(val) => setTargetSettingStartYear(parseInt(val))}>
                          <SelectTrigger id="targetSettingStartYear" className="h-9"> <SelectValue /> </SelectTrigger>
                          <SelectContent> {targetYearOptions.map(year => ( <SelectItem key={year} value={year.toString()}>{year}</SelectItem> ))} </SelectContent>
                        </Select>
                      </div>
                       <div className="space-y-1.5">
                        <Label htmlFor="targetSettingStartMonth" className="text-xs">Target Start Month</Label>
                        <Select value={targetSettingStartMonth.toString()} onValueChange={(val) => setTargetSettingStartMonth(parseInt(val))}>
                          <SelectTrigger id="targetSettingStartMonth" className="h-9"> <SelectValue /> </SelectTrigger>
                          <SelectContent> {allCalendarMonths.slice(1).map(m => ( <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem> ))} </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="targetAmount" className="text-xs">Target Amount (₹)</Label>
                        <Input id="targetAmount" type="number" value={targetInputAmount} onChange={(e) => setTargetInputAmount(e.target.value)} placeholder="e.g., 2500000" disabled={isSettingTarget} className="h-9"/>
                      </div>
                    </div>
                     <Button onClick={handleSetTarget} disabled={isSettingTarget || !targetInputAmount.trim()} size="sm"> {isSettingTarget && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Set Target </Button>
                  </div>
                )}

                {currentUser?.roles?.includes('CGO'as UserRole) && (
                  <div className="space-y-3 pt-4 border-t">
                    <Label className="text-base font-semibold">Progress for {selectedFYLabel}:</Label>
                     {!currentFinancialYearTarget ? (
                        <p className="text-sm text-muted-foreground">Target not set by CEO for this financial year. Progress cannot be displayed.</p>
                     ) : (
                        <>
                            <p className="text-2xl font-bold flex items-center"> <RupeeIcon className="mr-1 h-6 w-6" /> {currentFinancialYearCgoProgress ? currentFinancialYearCgoProgress.achievedAmount.toLocaleString('en-IN', { maximumFractionDigits: 0 }) : "0"} </p>
                            {currentFinancialYearCgoProgress?.updatedAt && ( <p className="text-xs text-muted-foreground"> Progress last updated: {new Date(currentFinancialYearCgoProgress.updatedAt).toLocaleString()} </p> )}
                            
                            {currentFinancialYearTarget && currentFinancialYearTarget.amount > 0 && (
                            <div className="mt-2">
                                <Progress value={progressPercentage} className="h-3" />
                                <div className="flex justify-between text-xs text-muted-foreground mt-1">
                                <span>₹{currentFinancialYearCgoProgress ? currentFinancialYearCgoProgress.achievedAmount.toLocaleString('en-IN', { maximumFractionDigits: 0 }) : 0}</span>
                                <span>₹{currentFinancialYearTarget.amount.toLocaleString('en-IN', { maximumFractionDigits: 0 })} ({progressPercentage.toFixed(1)}%)</span>
                                </div>
                            </div>
                            )}
                        </>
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
            <CardTitle className="text-lg flex items-center"> <BarChartBig className="mr-2 h-5 w-5 text-primary" /> Monthly Lead Activity ({selectedFinancialYearId === "all_time" ? "All Time" : selectedFYLabel}) </CardTitle>
            <CardDescription> Breakdown of leads added, converted, and dropped per month. </CardDescription>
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

