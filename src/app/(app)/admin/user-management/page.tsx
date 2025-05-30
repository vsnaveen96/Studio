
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
import { Loader2, Users as UsersIcon, ShieldCheck, Edit3, Trash2, CalendarDays, Activity } from "lucide-react";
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
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format, parseISO } from "date-fns";
import { siteConfig } from "@/config/site"; // Import siteConfig


const CEO_EMAIL = "ceo@saraswate.com";

export default function UserManagementPage() {
  const { currentUser, loading: authLoading } = useAuth();
  const router = useRouter();
  const { toast } = useToast();

  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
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
  const [selectedDateForAttendance, setSelectedDateForAttendance] = useState<Date | undefined>(new Date());
  const [attendanceLogs, setAttendanceLogs] = useState<AttendanceLog[]>([]);
  const [isLoadingAttendance, setIsLoadingAttendance] = useState(false);
  const [activeTab, setActiveTab] = useState("userList");


  const fetchUsers = useCallback(async () => {
    setIsLoading(true);
    try {
      let allUsers = await getUsers();

      const rolePriority = (userRoles: User['roles'] | undefined | null): number => {
        if (!userRoles || userRoles.length === 0) return 6; 
        if (userRoles.includes('CEO')) return 0;
        if (userRoles.includes('CGO')) return 1;
        if (userRoles.includes('CTO')) return 2;
        if (userRoles.includes('CRM Manager')) return 3;
        if (userRoles.includes('Developer')) return 4;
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
        setSelectedUserIdForAttendance(allUsers[0].id); // Default to first user for attendance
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


  const handleRolesChange = async (userId: string, newRoles: UserRole[] | null) => {
    setUpdatingRolesForUserId(userId);
    try {
      const updatedUser = await updateUserRoles(userId, newRoles || []); 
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

  const handleDropdownTriggerPointerDown = (event: React.PointerEvent<HTMLButtonElement>, userId: string) => {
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
    if (!selectedUserIdForAttendance || !selectedDateForAttendance) {
      toast({ title: "Missing Selection", description: "Please select a user and a date.", variant: "destructive" });
      return;
    }
    setIsLoadingAttendance(true);
    setAttendanceLogs([]); // Clear previous logs
    try {
      const dateString = format(selectedDateForAttendance, 'yyyy-MM-dd');
      const logs = await getAttendanceLogsForUserAndDate(selectedUserIdForAttendance, dateString);
      setAttendanceLogs(logs);
      if (logs.length === 0) {
        toast({ title: "No Data", description: "No attendance logs found for the selected user and date." });
      }
    } catch (error) {
      console.error("Failed to fetch attendance:", error);
      toast({ title: "Error", description: "Failed to fetch attendance logs.", variant: "destructive" });
    } finally {
      setIsLoadingAttendance(false);
    }
  };


  if (authLoading || isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[calc(100vh-10rem)]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (currentUser?.email !== CEO_EMAIL) {
    return null; 
  }

  const renderUserListTab = () => (
    <Card>
      <CardHeader>
        <CardTitle>Registered Users</CardTitle>
        <CardDescription>Manage roles and accounts for users in {siteConfig.name}.</CardDescription>
      </CardHeader>
      <CardContent>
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
                    {user.roles?.includes('CEO') && user.email === CEO_EMAIL && <ShieldCheck className="h-5 w-5 text-primary" title="Primary CEO Account"/>}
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
                        onPointerDown={(e) => handleDropdownTriggerPointerDown(e, user.id)}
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
                      {ALL_AVAILABLE_ROLES.map((role) => (
                        <DropdownMenuItem key={role} onSelect={(e) => e.preventDefault()}>
                          <div className="flex items-center space-x-2 w-full">
                            <Checkbox
                              id={`role-${user.id}-${role}`}
                              checked={user.roles?.includes(role)}
                              onCheckedChange={(checked) => {
                                const currentRoles = user.roles || [];
                                let newRoles: UserRole[];
                                if (checked) {
                                  newRoles = [...new Set([...currentRoles, role])]; 
                                } else {
                                  newRoles = currentRoles.filter(r => r !== role);
                                }
                                handleRolesChange(user.id, newRoles);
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
                        <DropdownMenuItem onSelect={() => handleRolesChange(user.id, [])} className="text-destructive focus:text-destructive">
                          Clear All Roles
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
                <TableCell className="text-right">
                  {user.email !== CEO_EMAIL ? (
                    <div className="flex items-center justify-end space-x-2">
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
        </Table>
      </CardContent>
    </Card>
  );

  const renderAttendanceTab = () => (
    <Card>
      <CardHeader>
        <CardTitle>Attendance Report</CardTitle>
        <CardDescription>View daily attendance logs for users.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="flex flex-col sm:flex-row gap-4 items-end">
          <div className="flex-grow space-y-1.5">
            <Label htmlFor="attendanceUserSelect">Select User</Label>
            <Select value={selectedUserIdForAttendance} onValueChange={setSelectedUserIdForAttendance}>
              <SelectTrigger id="attendanceUserSelect">
                <SelectValue placeholder="Select a user" />
              </SelectTrigger>
              <SelectContent>
                {users.map(user => (
                  <SelectItem key={user.id} value={user.id}>{user.name} ({user.email})</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="attendanceDate">Select Date</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant={"outline"}
                  className="w-full sm:w-[280px] justify-start text-left font-normal"
                >
                  <CalendarDays className="mr-2 h-4 w-4" />
                  {selectedDateForAttendance ? format(selectedDateForAttendance, "PPP") : <span>Pick a date</span>}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0">
                <Calendar
                  mode="single"
                  selected={selectedDateForAttendance}
                  onSelect={setSelectedDateForAttendance}
                  initialFocus
                />
              </PopoverContent>
            </Popover>
          </div>
          <Button onClick={handleFetchAttendance} disabled={isLoadingAttendance}>
            {isLoadingAttendance && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            View Attendance
          </Button>
        </div>

        {isLoadingAttendance ? (
          <div className="flex justify-center items-center py-10">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : attendanceLogs.length > 0 ? (
          <div className="space-y-3">
            <h3 className="text-lg font-medium">
              Logs for {users.find(u => u.id === selectedUserIdForAttendance)?.name} on {selectedDateForAttendance ? format(selectedDateForAttendance, "PPP") : ""}
            </h3>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Time</TableHead>
                  <TableHead>Event Type</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {attendanceLogs.map(log => (
                  <TableRow key={log.id}>
                    <TableCell>{format(new Date(log.timestamp), "p")}</TableCell>
                    <TableCell className={log.type === 'login' ? 'text-green-600' : 'text-red-600'}>
                      {log.type.charAt(0).toUpperCase() + log.type.slice(1)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          !isLoadingAttendance && <p className="text-center text-muted-foreground py-6">No attendance data found for the selected criteria, or click "View Attendance".</p>
        )}
        <p className="text-xs text-muted-foreground pt-4 border-t">
          Note: This attendance system currently records manual login and logout events. Automatic session tracking and full/half day calculations are complex features ideally handled with server-side logic. This view provides a basic log of recorded events.
        </p>
      </CardContent>
    </Card>
  );


  return (
    <>
    <div className="container mx-auto py-8">
       <div className="flex items-center space-x-3 mb-6">
          <UsersIcon className="h-8 w-8 text-primary" />
          <h1 className="text-3xl font-bold tracking-tight">User Management</h1>
        </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-2 mb-4">
          <TabsTrigger value="userList">
            <UsersIcon className="mr-2 h-4 w-4" /> User List
          </TabsTrigger>
          <TabsTrigger value="attendance">
            <Activity className="mr-2 h-4 w-4" /> Attendance
          </TabsTrigger>
        </TabsList>
        <TabsContent value="userList">
          {renderUserListTab()}
        </TabsContent>
        <TabsContent value="attendance">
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
