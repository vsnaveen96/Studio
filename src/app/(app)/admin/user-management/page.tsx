
"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import type { User, UserRole } from "@/types"; 
import { ALL_AVAILABLE_ROLES } from "@/types"; 
import { getUsers, updateUserRoles, deleteUser as deleteUserFromDB } from "@/lib/mock-data";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Users as UsersIcon, ShieldCheck, Edit3, Trash2 } from "lucide-react";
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
import { siteConfig } from "@/config/site";
import { Skeleton } from "@/components/ui/skeleton";


const CEO_EMAIL = "ceo@saraswate.com";
const ROLES_TO_ASSIGN: UserRole[] = ['CEO', 'CGO', 'CTO', 'Developer', 'CRM Manager'];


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
    } catch (error) {
      console.error("Failed to fetch users:", error);
      toast({ title: "Error", description: "Failed to fetch users.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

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


  if (authLoading || (!currentUser && !authLoading)) {
    return (
      <div className="flex items-center justify-center min-h-[calc(100vh-10rem)]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <>
      <div className="container mx-auto py-8">
        <div className="flex items-center space-x-3 mb-6">
            <UsersIcon className="h-8 w-8 text-primary" />
            <h1 className="text-3xl font-bold tracking-tight">User Management</h1>
        </div>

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
    
