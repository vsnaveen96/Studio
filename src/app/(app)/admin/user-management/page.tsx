
"use client";

import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import type { User, UserRole } from "@/types"; // Ensure UserRole is imported
import { ALL_AVAILABLE_ROLES } from "@/types"; // Import ALL_AVAILABLE_ROLES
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


const CEO_EMAIL = "ceo@saraswate.com";
// const ROLES_TO_ASSIGN: UserRole[] = ['CEO', 'CGO', 'CTO', 'Developer', 'CRM Manager']; // Replaced by ALL_AVAILABLE_ROLES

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


  useEffect(() => {
    if (!authLoading) {
      if (!currentUser || currentUser.email !== CEO_EMAIL) {
        toast({ title: "Access Denied", description: "You are not authorized to view this page.", variant: "destructive" });
        router.replace("/my-tasks");
        return;
      }
      fetchUsers();
    }
  }, [currentUser, authLoading, router, toast]);

  const fetchUsers = async () => {
    setIsLoading(true);
    try {
      let allUsers = await getUsers();

      const rolePriority = (userRoles: User['roles'] | undefined | null): number => {
        if (!userRoles || userRoles.length === 0) return 6; // Not Assigned
        if (userRoles.includes('CEO')) return 0;
        if (userRoles.includes('CGO')) return 1;
        if (userRoles.includes('CTO')) return 2;
        if (userRoles.includes('CRM Manager')) return 3;
        if (userRoles.includes('Developer')) return 4;
        return 5; // Other roles or combination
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
  };

  const handleRolesChange = async (userId: string, newRoles: UserRole[] | null) => {
    setUpdatingRolesForUserId(userId);
    try {
      const updatedUser = await updateUserRoles(userId, newRoles || []); // Pass empty array if null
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
    if (event.button !== 0) return; // Only process left clicks
    event.preventDefault(); // Prevent default Radix trigger behavior and text selection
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
    if (deltaX > 5 || deltaY > 5) { // Threshold to detect drag
      isDraggingRef.current = true;
    }
  };

  const handleDropdownTriggerPointerUp = (event: React.PointerEvent<HTMLButtonElement>, userId: string) => {
    if (!(event.target as HTMLElement).hasPointerCapture(event.pointerId)) {
      return;
    }
    (event.target as HTMLElement).releasePointerCapture(event.pointerId);
    if (!isDraggingRef.current) { // Only toggle if not dragging
      setOpenDropdowns(prev => ({ ...prev, [userId]: !prev[userId] }));
    }
    pointerDownPosRef.current = null;
    isDraggingRef.current = false;
  };


  if (authLoading || isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[calc(100vh-10rem)]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (currentUser?.email !== CEO_EMAIL) {
    // This case should ideally be handled by the redirect in useEffect,
    // but it's good to have a fallback or clear indication.
    // router.replace("/my-tasks"); // Already handled by useEffect
    return null; 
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
          <CardDescription>Manage roles and accounts for users in Saraswate TaskFlow.</CardDescription>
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
                                    newRoles = [...new Set([...currentRoles, role])]; // Ensure unique roles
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

