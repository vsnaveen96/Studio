
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import type { User } from "@/types";
// Updated imports to use RTDB functions
import { getUsers, updateUserRole, deleteUser as deleteUserFromDB } from "@/lib/mock-data"; 
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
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

const CEO_EMAIL = "ceo@saraswate.com";
const ROLES: Exclude<User['role'], 'CEO' | null | undefined>[] = ['CGO', 'CTO', 'Developer']; // CEO role is not assignable here

export default function UserManagementPage() {
  const { currentUser, loading: authLoading } = useAuth();
  const router = useRouter();
  const { toast } = useToast();

  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [updatingRoleId, setUpdatingRoleId] = useState<string | null>(null);

  const [userToEdit, setUserToEdit] = useState<User | null>(null);
  const [isEditUserDialogOpen, setIsEditUserDialogOpen] = useState(false);
  const [userToDelete, setUserToDelete] = useState<User | null>(null);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);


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

      // Custom sorting logic
      const rolePriority = (role: User['role'] | undefined | null): number => {
        if (role === 'CEO') return 0; // Should ideally be handled by email check first for the specific CEO
        if (role === 'CGO') return 1;
        if (role === 'CTO') return 2;
        if (role === 'Developer') return 3;
        if (role) return 4; // Any other defined role not explicitly listed above
        return 5; // For null or undefined roles (Not Assigned)
      };

      allUsers.sort((a, b) => {
        // CEO always at the top
        if (a.email === CEO_EMAIL && b.email !== CEO_EMAIL) return -1;
        if (a.email !== CEO_EMAIL && b.email === CEO_EMAIL) return 1;
        
        // Then sort by role priority
        const priorityA = rolePriority(a.role);
        const priorityB = rolePriority(b.role);

        if (priorityA !== priorityB) {
          return priorityA - priorityB;
        }

        // If priorities are the same (e.g., both Developers or both Not Assigned), sort by name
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

  const handleRoleChange = async (userId: string, newRoleValue: string) => {
    const newRole = newRoleValue === "undefined" ? undefined : newRoleValue as User['role'];
    
    if (userId === currentUser?.id && currentUser?.email === CEO_EMAIL) {
      toast({ title: "Action Not Allowed", description: "CEO role cannot be changed.", variant: "destructive"});
      return;
    }
    setUpdatingRoleId(userId);
    try {
      const updatedUser = await updateUserRole(userId, newRole); 
      if (updatedUser) {
        // Refetch users to apply sorting after role change
        fetchUsers(); 
        toast({ title: "Role Updated", description: `${updatedUser.name}'s role updated to ${updatedUser.role || 'Not Assigned'}.` });
      } else {
         toast({ title: "Update Failed", description: "Could not update role.", variant: "destructive" });
      }
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to update role.", variant: "destructive" });
      fetchUsers(); 
    } finally {
      setUpdatingRoleId(null);
    }
  };

  const handleOpenEditDialog = (user: User) => {
    setUserToEdit(user);
    setIsEditUserDialogOpen(true);
  };

  const handleUserUpdated = (updatedUser: User) => {
    // Refetch users to apply sorting after name change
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
      // Refetch users to update list and apply sorting
      fetchUsers();
      toast({ 
        title: "User Data Removed", 
        description: `${userToDelete.name}'s data has been removed from the application database. Their authentication account may still exist. If re-registration with the same email is needed, the Firebase Auth record might require manual deletion from the Firebase Console.`,
        variant: "default",
        duration: 9000, 
      });
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to delete user.", variant: "destructive" });
    } finally {
      setIsDeleting(false);
      setIsDeleteConfirmOpen(false);
      setUserToDelete(null);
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
                <TableHead>Current Role</TableHead>
                <TableHead>Assign Role</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((user) => (
                <TableRow key={user.id}>
                  <TableCell>
                    <div className="flex items-center space-x-3">
                      <Avatar className="h-9 w-9">
                        <AvatarImage src={user.avatarUrl} alt={user.name} data-ai-hint={user.dataAiHint as string}/>
                        <AvatarFallback>{user.name?.charAt(0).toUpperCase()}</AvatarFallback>
                      </Avatar>
                      <span className="font-medium">{user.name}</span>
                      {user.email === CEO_EMAIL && <ShieldCheck className="h-5 w-5 text-primary" title="CEO Account"/>}
                    </div>
                  </TableCell>
                  <TableCell>{user.email}</TableCell>
                  <TableCell>{user.role || "Not Assigned"}</TableCell>
                  <TableCell>
                    {user.email !== CEO_EMAIL ? (
                      <Select
                        value={user.role || "undefined"} 
                        onValueChange={(newRoleValue) => handleRoleChange(user.id, newRoleValue)}
                        disabled={updatingRoleId === user.id}
                      >
                        <SelectTrigger className="w-[180px]">
                           {updatingRoleId === user.id ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                          <SelectValue placeholder="Select role" />
                        </SelectTrigger>
                        <SelectContent>
                          {ROLES.map((role) => (
                            <SelectItem key={role} value={role}>
                              {role}
                            </SelectItem>
                          ))}
                           <SelectItem value="undefined">Not Assigned</SelectItem> 
                        </SelectContent>
                      </Select>
                    ) : (
                      <span className="text-sm text-muted-foreground italic">CEO</span>
                    )}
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
                       <span className="text-sm text-muted-foreground italic">-</span>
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
