
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import type { User } from "@/types";
import { getUsers, updateUserRole } from "@/lib/mock-data";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Users as UsersIcon, ShieldCheck } from "lucide-react";

const CEO_EMAIL = "ceo@saraswate.com";
const ROLES: User['role'][] = ['CGO', 'CTO', 'Developer'];

export default function UserManagementPage() {
  const { currentUser, loading: authLoading } = useAuth();
  const router = useRouter();
  const { toast } = useToast();

  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [updatingRoleId, setUpdatingRoleId] = useState<string | null>(null);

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
      const allUsers = await getUsers();
      setUsers(allUsers);
    } catch (error) {
      toast({ title: "Error", description: "Failed to fetch users.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  const handleRoleChange = async (userId: string, newRole: User['role']) => {
    if (userId === currentUser?.id && currentUser?.email === CEO_EMAIL) {
      toast({ title: "Action Not Allowed", description: "CEO role cannot be changed.", variant: "destructive"});
      return;
    }
    setUpdatingRoleId(userId);
    try {
      const updatedUser = await updateUserRole(userId, newRole);
      if (updatedUser) {
        setUsers(prevUsers => prevUsers.map(u => u.id === userId ? updatedUser : u));
        toast({ title: "Role Updated", description: `${updatedUser.name}'s role updated to ${newRole}.` });
      } else {
         toast({ title: "Update Failed", description: "Could not update role.", variant: "destructive" });
      }
    } catch (error) {
      toast({ title: "Error", description: "Failed to update role.", variant: "destructive" });
    } finally {
      setUpdatingRoleId(null);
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
     // This case should ideally be caught by useEffect redirection, but as a safeguard
    return null;
  }

  return (
    <div className="container mx-auto py-8">
       <div className="flex items-center space-x-3 mb-6">
          <UsersIcon className="h-8 w-8 text-primary" />
          <h1 className="text-3xl font-bold tracking-tight">User Management</h1>
        </div>
      <Card>
        <CardHeader>
          <CardTitle>Registered Users</CardTitle>
          <CardDescription>Manage roles for users in Saraswate TaskFlow.</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>User</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Current Role</TableHead>
                <TableHead className="text-right">Assign Role</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((user) => (
                <TableRow key={user.id}>
                  <TableCell>
                    <div className="flex items-center space-x-3">
                      <Avatar className="h-9 w-9">
                        <AvatarImage src={user.avatarUrl} alt={user.name} data-ai-hint={user.dataAiHint as string}/>
                        <AvatarFallback>{user.name.charAt(0).toUpperCase()}</AvatarFallback>
                      </Avatar>
                      <span className="font-medium">{user.name}</span>
                      {user.email === CEO_EMAIL && <ShieldCheck className="h-5 w-5 text-primary" titleAccess="CEO Account"/>}
                    </div>
                  </TableCell>
                  <TableCell>{user.email}</TableCell>
                  <TableCell>{user.role || "Not Assigned"}</TableCell>
                  <TableCell className="text-right">
                    {user.email !== CEO_EMAIL ? (
                      <Select
                        value={user.role}
                        onValueChange={(newRole) => handleRoleChange(user.id, newRole as User['role'])}
                        disabled={updatingRoleId === user.id}
                      >
                        <SelectTrigger className="w-[180px]">
                           {updatingRoleId === user.id ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                          <SelectValue placeholder="Select role" />
                        </SelectTrigger>
                        <SelectContent>
                          {ROLES.map((role) => (
                            <SelectItem key={role} value={role!}>
                              {role}
                            </SelectItem>
                          ))}
                           <SelectItem value="undefined">Not Assigned</SelectItem> 
                        </SelectContent>
                      </Select>
                    ) : (
                      <span className="text-sm text-muted-foreground italic">CEO (Cannot Change)</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

