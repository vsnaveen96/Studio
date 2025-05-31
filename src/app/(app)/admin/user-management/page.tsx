
"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import type { User, UserRole, AttendanceLog } from "@/types"; 
import { ALL_AVAILABLE_ROLES } from "@/types"; 
import { getUsers, updateUserRoles, deleteUser as deleteUserFromDB, getAttendanceLogsForUserAndDate } from "@/lib/mock-data";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Users as UsersIcon, ShieldCheck, Edit3, Trash2, CalendarDays, Activity, ChevronLeft, ChevronRight, BarChart3, Download } from "lucide-react";
import { EditUserDialog } from "@/components/admin/EditUserDialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format, parseISO, startOfMonth, endOfMonth, eachDayOfInterval, getDay, addMonths, subMonths, isSunday } from "date-fns";
import { siteConfig } from "@/config/site";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input"; 
import { ScrollArea } from "@/components/ui/scroll-area"; 
import { useSiteSettings } from "@/contexts/SiteSettingsContext"; 
import { Skeleton } from "@/components/ui/skeleton";


const CEO_EMAIL = "ceo@saraswate.com";
const ROLES_TO_ASSIGN: UserRole[] = ['CEO', 'CGO', 'CTO', 'Developer', 'CRM Manager'];


interface DailyAttendanceSummary {
  date: Date;
  isSunday: boolean;
  isPresent: boolean;
  logCount: number;
}

export default function UserManagementPage() {
  const { currentUser, loading: authLoading } = useAuth();
  const { settings: siteSettings } = useSiteSettings(); 
  const router = useRouter();
  const { toast } = useToast();

  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true); // For user list loading
  const [updatingRolesForUserId, setUpdatingRolesForUserId] = useState<string | null>(null);

  const [userToEdit, setUserToEdit] = useState<User | null>(null);
  const [isEditUserDialogOpen, setIsEditUserDialogOpen] = useState(false);
  const [userToDelete, setUserToDelete] = useState<User | null>(null);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const [openDropdowns, setOpenDropdowns] = useState<Record<string, boolean>>({});
  const isDraggingRef = useRef(false);
  const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);

  // Attendance States
  const [selectedUserIdForAttendance, setSelectedUserIdForAttendance] = useState<string>("");
  const [currentMonth, setCurrentMonth] = useState<Date>(startOfMonth(new Date()));
  const [monthlyAttendanceData, setMonthlyAttendanceData] = useState<DailyAttendanceSummary[]>([]);
  const [isLoadingAttendance, setIsLoadingAttendance] = useState(false);
  const [activeTab, setActiveTab] = useState("userList");
  const [attendanceUserSearchTerm, setAttendanceUserSearchTerm] = useState(""); 
  const [isMonthPickerOpen, setIsMonthPickerOpen] = useState(false);


  const fetchUsers = useCallback(async () => {
    setIsLoading(true);
    try {
      let allUsers = await getUsers();

      const rolePriority = (userRoles: User['roles'] | undefined | null): number => {
        if (!userRoles || userRoles.length === 0) return 6; 
        const roles = Array.isArray(userRoles) ? userRoles : [userRoles];
        if (roles.includes('CEO')) return 0;
        if (roles.includes('CGO')) return 1;
        if (roles.includes('CTO')) return 2;
        if (roles.includes('CRM Manager')) return 3;
        if (roles.includes('Developer')) return 4;
        return 5; 
      };

      allUsers.sort((a, b) => {
        if (a.email === CEO_EMAIL && b.email !== CEO_EMAIL) return -1;
        if (a.email !== CEO_EMAIL && b.email === CEO_EMAIL) return 1;

        const priorityA = rolePriority(a.roles);
        const priorityB = rolePriority(b.roles);

        if (priorityA !== priorityB) {
          return priorityA - priorityB;
        }
        return (a.name || '').localeCompare(b.name || '');
      });

      setUsers(allUsers);
      if (allUsers.length > 0 && !selectedUserIdForAttendance) {
        setSelectedUserIdForAttendance(allUsers[0].id); 
      }
    } catch (error) {
      console.error("Failed to fetch users:", error);
      toast({ title: "Error", description: "Failed to fetch users.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  }, [toast, selectedUserIdForAttendance]);

  useEffect(() => {
    if (!authLoading) {
      if (!currentUser || currentUser.email !== CEO_EMAIL) {
        toast({ title: "Access Denied", description: "You are not authorized to view this page.", variant: "destructive" });
        router.replace("/my-tasks");
        return;
      }
      fetchUsers();
    }
  }, [currentUser, authLoading, router, toast, fetchUsers]);


  const handleRolesChange = async (userId: string, newRolesArray?: UserRole[]) => {
    setUpdatingRolesForUserId(userId);
    try {
      const rolesToStore = (newRolesArray && newRolesArray.length > 0) ? newRolesArray : null;
      const updatedUser = await updateUserRoles(userId, rolesToStore); 
      if (updatedUser) {
        fetchUsers(); 
        toast({ title: "Roles Updated", description: `${updatedUser.name}'s roles updated.` });
      } else {
         toast({ title: "Update Failed", description: "Could not update roles.", variant: "destructive" });
      }
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to update roles.", variant: "destructive" });
      fetchUsers(); 
    } finally {
      setUpdatingRolesForUserId(null);
      setOpenDropdowns(prev => ({ ...prev, [userId]: false })); 
    }
  };

  const handleOpenEditDialog = (user: User) => {
    setUserToEdit(user);
    setIsEditUserDialogOpen(true);
  };

  const handleUserUpdated = (updatedUser: User) => {
    fetchUsers();
    setIsEditUserDialogOpen(false);
    setUserToEdit(null);
  };

  const handleOpenDeleteDialog = (user: User) => {
    setUserToDelete(user);
    setIsDeleteConfirmOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!userToDelete || !currentUser) return;
    setIsDeleting(true);
    try {
      await deleteUserFromDB(currentUser, userToDelete.id);
      fetchUsers(); 
      toast({
        title: "User Data Removed",
        description: `${userToDelete.name}'s data has been removed from the application database. Their authentication account may still exist. If re-registration with the same email is needed, the Firebase Auth record might require manual deletion from the Firebase Console.`,
        variant: "default",
        duration: Infinity,
      });
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to delete user.", variant: "destructive" });
    } finally {
      setIsDeleting(false);
      setIsDeleteConfirmOpen(false);
      setUserToDelete(null);
    }
  };

  const handleDropdownTriggerPointerDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return; 
    event.preventDefault(); 
    (event.target as HTMLElement).setPointerCapture(event.pointerId);
    pointerDownPosRef.current = { x: event.clientX, y: event.clientY };
    isDraggingRef.current = false;
  };

  const handleDropdownTriggerPointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (!pointerDownPosRef.current || !(event.target as HTMLElement).hasPointerCapture(event.pointerId)) {
      return;
    }
    const deltaX = Math.abs(event.clientX - pointerDownPosRef.current.x);
    const deltaY = Math.abs(event.clientY - pointerDownPosRef.current.y);
    if (deltaX > 5 || deltaY > 5) { 
      isDraggingRef.current = true;
    }
  };

  const handleDropdownTriggerPointerUp = (event: React.PointerEvent<HTMLButtonElement>, userId: string) => {
     if (!(event.target as HTMLElement).hasPointerCapture(event.pointerId)) {
      return;
    }
    (event.target as HTMLElement).releasePointerCapture(event.pointerId);
    if (!isDraggingRef.current) { 
      setOpenDropdowns(prev => ({ ...prev, [userId]: !prev[userId] }));
    }
    pointerDownPosRef.current = null;
    isDraggingRef.current = false;
  };

  const handleFetchAttendance = async () => {
    if (!selectedUserIdForAttendance || !currentMonth) {
      toast({ title: "Missing Selection", description: "Please select a user and a month.", variant: "destructive" });
      return;
    }
    setIsLoadingAttendance(true);
    setMonthlyAttendanceData([]); 
    
    const daysInMonth = eachDayOfInterval({
      start: startOfMonth(currentMonth),
      end: endOfMonth(currentMonth)
    });

    const attendancePromises = daysInMonth.map(async (day) => {
      const dateString = format(day, 'yyyy-MM-dd');
      const logs = await getAttendanceLogsForUserAndDate(selectedUserIdForAttendance, dateString);
      return {
        date: day,
        isSunday: isSunday(day),
        isPresent: logs.length > 0,
        logCount: logs.length,
      };
    });

    try {
      const results = await Promise.all(attendancePromises);
      setMonthlyAttendanceData(results);
      if (results.every(r => !r.isPresent && !r.isSunday)) {
         toast({ title: "No Data", description: "No attendance activity found for the selected user and month." });
      }
    } catch (error) {
      console.error("Failed to fetch monthly attendance:", error);
      toast({ title: "Error", description: "Failed to fetch monthly attendance data.", variant: "destructive" });
    } finally {
      setIsLoadingAttendance(false);
    }
  };
  
  const chartData = monthlyAttendanceData.map(daySummary => ({
    name: format(daySummary.date, 'd'), 
    Present: daySummary.isSunday ? 0 : (daySummary.isPresent ? 1 : 0), 
  }));

  const handleDownloadReport = () => {
    toast({
      title: "Preparing Report",
      description: "Your report will open in the print dialog. You can save as PDF from there.",
    });
    setTimeout(() => {
      window.print();
    }, 500);
  };

  const renderUserTableSkeleton = () => (
    <TableBody>
      {[...Array(5)].map((_, i) => (
        <TableRow key={`skeleton-user-${i}`}>
          <TableCell><Skeleton className="h-9 w-full max-w-[150px]" /></TableCell>
          <TableCell><Skeleton className="h-4 w-full max-w-[200px]" /></TableCell>
          <TableCell><Skeleton className="h-4 w-full max-w-[150px]" /></TableCell>
          <TableCell><Skeleton className="h-9 w-[180px]" /></TableCell>
          <TableCell className="text-right"><Skeleton className="h-8 w-16 ml-auto" /></TableCell>
        </TableRow>
      ))}
    </TableBody>
  );

  const renderAttendanceSkeleton = () => (
    <div className="space-y-6 mt-6">
      <Skeleton className="h-10 w-1/2 mx-auto" />
      <Card>
        <CardHeader><Skeleton className="h-6 w-1/4" /></CardHeader>
        <CardContent className="h-[300px] p-2"><Skeleton className="h-full w-full" /></CardContent>
      </Card>
      <Card>
        <CardHeader><Skeleton className="h-6 w-1/3" /></CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  {[...Array(4)].map((_, i) => <TableHead key={`skel-th-${i}`}><Skeleton className="h-5 w-20" /></TableHead>)}
                </TableRow>
              </TableHeader>
              <TableBody>
                {[...Array(5)].map((_, i) => (
                  <TableRow key={`skel-tr-${i}`}>
                    {[...Array(4)].map((_, j) => <TableCell key={`skel-td-${i}-${j}`}><Skeleton className="h-4 w-full" /></TableCell>)}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );

  if (authLoading) { // Show main loader only if auth is loading
    return (
      <div className="flex items-center justify-center min-h-[calc(100vh-10rem)]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!currentUser || currentUser.email !== CEO_EMAIL) {
    return ( 
      <div className="flex items-center justify-center min-h-[calc(100vh-10rem)]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }


  const renderUserListTab = () => (
    <Card>
      <CardHeader>
        <CardTitle>Registered Users</CardTitle>
        <CardDescription>Manage roles and accounts for users in {siteConfig.name}.</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>User</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Current Roles</TableHead>
                <TableHead>Assign Roles</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            { (isLoading && users.length === 0) ? renderUserTableSkeleton() : (
              <TableBody>
                {users.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell>
                      <div className="flex items-center space-x-3">
                        <Avatar className="h-9 w-9">
                          <AvatarImage
                            src={user.avatarUrl || undefined}
                            alt={user.name || "User"}
                            data-ai-hint={user.dataAiHint || "person"}
                          />
                          <AvatarFallback>{user.name ? user.name.charAt(0).toUpperCase() : 'U'}</AvatarFallback>
                        </Avatar>
                        <span className="font-medium">{user.name}</span>
                        {(user.email === CEO_EMAIL && user.roles?.includes('CEO')) && <ShieldCheck className="h-5 w-5 text-primary" title="Primary CEO Account"/>}
                      </div>
                    </TableCell>
                    <TableCell>{user.email}</TableCell>
                    <TableCell>{(user.roles && user.roles.length > 0) ? user.roles.join(', ') : "Not Assigned"}</TableCell>
                    <TableCell>
                      <DropdownMenu
                        open={openDropdowns[user.id] || false}
                        onOpenChange={(isOpen) => setOpenDropdowns(prev => ({ ...prev, [user.id]: isOpen }))}
                      >
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="outline"
                            className="w-[180px]"
                            disabled={updatingRolesForUserId === user.id}
                            onPointerDown={handleDropdownTriggerPointerDown}
                            onPointerMove={handleDropdownTriggerPointerMove}
                            onPointerUp={(e) => handleDropdownTriggerPointerUp(e, user.id)}
                          >
                            {updatingRolesForUserId === user.id ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                            Select Roles
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent className="w-56" align="start">
                          <DropdownMenuLabel>Assign Roles</DropdownMenuLabel>
                          <DropdownMenuSeparator />
                          {ROLES_TO_ASSIGN.map((role) => (
                            <DropdownMenuItem key={role} onSelect={(e) => e.preventDefault()}>
                              <div className="flex items-center space-x-2 w-full">
                                <Checkbox
                                  id={`role-${user.id}-${role}`}
                                  checked={user.roles?.includes(role)}
                                  onCheckedChange={(checked) => {
                                    let currentRoles = [...(user.roles || [])];
                                    if (checked) {
                                      currentRoles.push(role);
                                    } else {
                                      currentRoles = currentRoles.filter(r => r !== role);
                                    }
                                    if (user.email === CEO_EMAIL && role === 'CEO' && !checked) {
                                        currentRoles.push('CEO'); 
                                        toast({title: "Action Restricted", description: "Primary CEO account must retain the CEO role.", variant: "destructive"});
                                    }
                                    handleRolesChange(user.id, [...new Set(currentRoles)]);
                                  }}
                                  disabled={updatingRolesForUserId === user.id}
                                />
                                <Label htmlFor={`role-${user.id}-${role}`} className="font-normal flex-grow cursor-pointer">
                                  {role}
                                </Label>
                              </div>
                            </DropdownMenuItem>
                          ))}
                          <DropdownMenuSeparator />
                            <DropdownMenuItem 
                              onSelect={() => {
                                  if (user.email === CEO_EMAIL) {
                                      handleRolesChange(user.id, ['CEO']);
                                      toast({title: "Action Restricted", description: "Primary CEO account must retain the CEO role.", variant: "destructive"});
                                  } else {
                                      handleRolesChange(user.id, []); 
                                  }
                              }} 
                              className="text-destructive focus:text-destructive"
                              disabled={updatingRolesForUserId === user.id}
                            >
                              Clear All Roles
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                    <TableCell className="text-right">
                      {user.email !== CEO_EMAIL ? (
                        <div className="flex items-center justify-end space-x-0.5">
                          <Button variant="ghost" size="icon" onClick={() => handleOpenEditDialog(user)} title="Edit User">
                            <Edit3 className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => handleOpenDeleteDialog(user)} title="Delete User" className="text-destructive hover:text-destructive">
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      ) : (
                        <Button variant="ghost" size="icon" onClick={() => handleOpenEditDialog(user)} title="Edit CEO Details">
                            <Edit3 className="h-4 w-4" />
                          </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            )}
          </Table>
        </div>
      </CardContent>
    </Card>
  );

  const filteredAttendanceUsers = users.filter(user =>
    user.name.toLowerCase().includes(attendanceUserSearchTerm.toLowerCase())
  );

  const renderAttendanceTab = () => (
    <Card>
      <CardHeader className="flex flex-col md:flex-row items-start md:items-center justify-between gap-2">
        <div>
          <CardTitle>Monthly Attendance Report</CardTitle>
          <CardDescription>View monthly attendance logs for users. Sundays are holidays.</CardDescription>
        </div>
        {monthlyAttendanceData.length > 0 && (
          <Button variant="outline" size="sm" onClick={handleDownloadReport} className="w-full md:w-auto">
            <Download className="mr-2 h-4 w-4" />
            Download Report
          </Button>
        )}
      </CardHeader>
      <div className="flex-1 min-h-0 overflow-y-scroll">
        <CardContent className="p-6 space-y-6" id="attendance-report-content">
          <div className="print-only hidden">
            <div className="flex items-center justify-between mb-4">
              {siteSettings?.logoUrl && (
                <img src={siteSettings.logoUrl} alt="Company Logo" className="h-12 w-auto" />
              )}
              <h1 className="text-xl font-bold">{siteConfig.name} - Attendance Report</h1>
            </div>
            <div className="mb-2 text-sm">
              <p><strong>Employee:</strong> {users.find(u => u.id === selectedUserIdForAttendance)?.name || 'N/A'}</p>
              <p><strong>Month:</strong> {format(currentMonth, "MMMM yyyy")}</p>
            </div>
          </div>

          <div className="print-hidden">
            <div className="flex flex-col sm:flex-row gap-4 items-end">
              <div className="flex-grow space-y-1.5 w-full sm:w-auto">
                <Label htmlFor="attendanceUserSelect">Select User</Label>
                <Select 
                  value={selectedUserIdForAttendance} 
                  onValueChange={setSelectedUserIdForAttendance}
                  onOpenChange={(isOpen) => {
                    if (!isOpen) {
                      setAttendanceUserSearchTerm(""); 
                    }
                  }}
                >
                  <SelectTrigger id="attendanceUserSelect" className="w-full sm:w-[240px]">
                    <SelectValue placeholder="Select a user" />
                  </SelectTrigger>
                  <SelectContent>
                    <div className="p-2">
                      <Input
                        placeholder="Search users..."
                        value={attendanceUserSearchTerm}
                        onChange={(e) => setAttendanceUserSearchTerm(e.target.value)}
                        onClick={(e) => e.stopPropagation()} 
                        className="mb-2 h-8"
                      />
                    </div>
                    <ScrollArea className="max-h-60">
                      {filteredAttendanceUsers.length > 0 ? filteredAttendanceUsers.map(user => (
                        <SelectItem key={user.id} value={user.id}>{user.name}</SelectItem>
                      )) : (
                        <div className="p-2 text-center text-sm text-muted-foreground">No users found.</div>
                      )}
                    </ScrollArea>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5 w-full sm:w-auto">
                <Label>Select Month</Label>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="icon" onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}>
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <Popover open={isMonthPickerOpen} onOpenChange={setIsMonthPickerOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        variant={"outline"}
                        className="w-full sm:w-[200px] justify-start text-left font-normal"
                      >
                        <CalendarDays className="mr-2 h-4 w-4" />
                        {format(currentMonth, "MMMM yyyy")}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0">
                      <Calendar
                        mode="single"
                        selected={currentMonth}
                        onSelect={(date) => {
                          if (date) setCurrentMonth(startOfMonth(date));
                          setIsMonthPickerOpen(false);
                        }}
                        month={currentMonth}
                        onMonthChange={setCurrentMonth}
                        captionLayout="dropdown-buttons"
                        fromYear={2020}
                        toYear={new Date().getFullYear() + 1}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                  <Button variant="outline" size="icon" onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}>
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
              <Button onClick={handleFetchAttendance} disabled={isLoadingAttendance} className="w-full sm:w-auto">
                {isLoadingAttendance && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                View Attendance
              </Button>
            </div>
          </div>

          {isLoadingAttendance && monthlyAttendanceData.length === 0 ? renderAttendanceSkeleton() : 
            monthlyAttendanceData.length > 0 ? (
            <div className="space-y-6 mt-6"> 
              <h3 className="text-xl font-semibold text-center print-hidden">
                Attendance for {users.find(u => u.id === selectedUserIdForAttendance)?.name} - {format(currentMonth, "MMMM yyyy")}
              </h3>
              
              <Card className="print-no-shadow print-no-border"> 
                <CardHeader className="print-hidden">
                  <CardTitle className="text-lg flex items-center">
                    <BarChart3 className="mr-2 h-5 w-5 text-primary"/> Presence Overview
                  </CardTitle>
                </CardHeader>
                <CardContent className="h-[300px] p-2">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 5, right: 20, left: 10, bottom: 5 }}> 
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                      <YAxis allowDecimals={false} tickFormatter={(value) => (value === 1 ? 'Present' : 'Absent')} ticks={[0,1]} domain={[0,1]}/>
                      <Tooltip formatter={(value, name, props) => {
                        const dayData = monthlyAttendanceData.find(d => format(d.date, 'd') === props.payload.name);
                        if (dayData?.isSunday) return ["Holiday", name];
                        return [value === 1 ? "Present" : "Absent", name];
                      }}/>
                      <Legend formatter={(value) => <span className="text-sm capitalize">{value}</span>} />
                      <Bar dataKey="Present" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} barSize={20} />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card className="print-no-shadow print-no-border"> 
                <CardHeader className="print-hidden"><CardTitle className="text-lg">Daily Log Summary</CardTitle></CardHeader>
                <CardContent>
                  <div className="overflow-x-auto"> 
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Date</TableHead>
                          <TableHead>Day</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead className="text-center">Log Events</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {monthlyAttendanceData.map(summary => (
                          <TableRow key={summary.date.toISOString()}>
                            <TableCell>{format(summary.date, "MMM dd, yyyy")}</TableCell>
                            <TableCell>{format(summary.date, "EEEE")}</TableCell>
                            <TableCell>
                              {summary.isSunday ? (
                                <Badge variant="secondary" className="bg-gray-300 text-gray-700">Holiday</Badge>
                              ) : summary.isPresent ? (
                                <Badge variant="default" className="bg-green-500 hover:bg-green-600">Present</Badge>
                              ) : (
                                <Badge variant="destructive">Absent</Badge>
                              )}
                            </TableCell>
                            <TableCell className="text-center">{summary.isSunday ? "-" : summary.logCount}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>
              
            </div>
          ) : (
            !isLoadingAttendance && <p className="text-center text-muted-foreground py-6 print-hidden">No attendance data to display for the selected criteria. Click "View Attendance" to fetch.</p>
          )}
           <p className="text-xs text-muted-foreground pt-4 border-t mt-6 print-hidden">
            Note: This attendance system records manual login/logout events. Automatic session tracking, precise hour calculations, and full/half day determination are complex features ideally handled with server-side logic and are not fully implemented in this client-side view. The graph shows basic daily presence.
          </p>
        </CardContent>
      </div>
    </Card>
  );

  return (
    <>
      <style jsx global>{`
        @media print {
          body * {
            visibility: hidden;
          }
          #attendance-report-content, #attendance-report-content * {
            visibility: visible;
          }
          #attendance-report-content {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
          }
          .print-hidden {
            display: none !important;
          }
          .print-only {
            display: block !important;
          }
          .print-no-shadow {
             box-shadow: none !important;
          }
          .print-no-border {
             border: none !important;
          }
        }
      `}</style>
      <div className="container mx-auto py-8">
        <div className="flex items-center space-x-3 mb-6">
            <UsersIcon className="h-8 w-8 text-primary" />
            <h1 className="text-3xl font-bold tracking-tight">User Management</h1>
          </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-1 sm:grid-cols-2 gap-2 mb-4 print-hidden h-auto">
            <TabsTrigger value="userList">
              <UsersIcon className="mr-2 h-4 w-4" /> User List
            </TabsTrigger>
            <TabsTrigger value="attendance">
              <Activity className="mr-2 h-4 w-4" /> Attendance
            </TabsTrigger>
          </TabsList>
          <TabsContent value="userList" className="print-hidden">
            {renderUserListTab()}
          </TabsContent>
          <TabsContent value="attendance" className="flex flex-col max-h-[calc(100vh-12rem)]"> {/* Make tab content a flex column and limit height */}
            {renderAttendanceTab()}
          </TabsContent>
        </Tabs>
      </div>

      {userToEdit && currentUser && (
        <EditUserDialog
          ceoUser={currentUser}
          userToEdit={userToEdit}
          isOpen={isEditUserDialogOpen}
          onClose={() => { setIsEditUserDialogOpen(false); setUserToEdit(null); }}
          onUserUpdated={handleUserUpdated}
        />
      )}

      {userToDelete && (
        <AlertDialog open={isDeleteConfirmOpen} onOpenChange={setIsDeleteConfirmOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Are you sure?</AlertDialogTitle>
              <AlertDialogDescription>
                This action will remove the user <span className="font-semibold">{userToDelete.name}</span> ({userToDelete.email}) from the application's database. Their authentication record may persist.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel onClick={() => setUserToDelete(null)} disabled={isDeleting}>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={handleConfirmDelete} disabled={isDeleting} className="bg-destructive hover:bg-destructive/90">
                {isDeleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Remove User Data
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </>
  );
}
    

      

    