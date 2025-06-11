
"use client";

import type { Group, Project, User, GroupMemberAccess } from "@/types";
import { useEffect, useState, useCallback } from "react";
import * as React from "react"; // Import React for memo
import { getGroups, getAllProjects, deleteGroup as deleteGroupData, deleteProject as deleteProjectData, getGroupById } from "@/lib/mock-data";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { CreateGroupDialog } from "@/components/groups/CreateGroupDialog";
import { CreateProjectDialog } from "@/components/projects/CreateProjectDialog";
import { EditGroupDialog } from "@/components/groups/EditGroupDialog";
import { EditProjectDialog } from "@/components/projects/EditProjectDialog";
import { FolderKanban, Users, Edit3, Trash2, PlusCircle, Loader2, AlertTriangle, CalendarDays, Clock } from "lucide-react"; // Added CalendarDays, Clock
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { format, parseISO } from "date-fns"; // Added format, parseISO

const CEO_EMAIL = "ceo@saraswate.com";
const SARASWATE_PROJECTS_GROUP_NAME = "Saraswate Projects";

interface GroupWithProjects extends Group {
  projects: Project[];
}

interface ProjectItemProps {
  project: Project;
  currentUser: User | null;
  onEditProject: (project: Project) => void;
  onDeleteProject: (projectId: string) => void;
  canManage: boolean;
}

const ProjectItemComponent: React.FC<ProjectItemProps> = ({ project, currentUser, onEditProject, onDeleteProject, canManage }) => {
  return (
    <div className="block p-3 rounded-md border transition-colors hover:bg-muted/50">
      <div className="flex items-center justify-between">
        <Link href={`/projects/${project.id}`} className="flex-grow">
            <h4 className="font-semibold text-primary hover:underline">{project.name}</h4>
        </Link>
        <div className="flex items-center space-x-1 ml-2">
          {canManage && (
            <>
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => onEditProject(project)}>
                <Edit3 className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => onDeleteProject(project.id)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </>
          )}
           <FolderKanban className="h-4 w-4 text-muted-foreground" />
        </div>
      </div>
      {project.description && <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{project.description}</p>}
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {project.createdAt && (
          <div className="flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" />
            Created: {format(new Date(project.createdAt), "PP")}
          </div>
        )}
        {project.dueDate && (
           <div className="flex items-center gap-1">
            <CalendarDays className="h-3.5 w-3.5" />
            Due: {format(parseISO(project.dueDate), "PP")}
          </div>
        )}
      </div>
    </div>
  );
}
const ProjectItem = React.memo(ProjectItemComponent);


export default function GroupsPage() {
  const { currentUser } = useAuth();
  const { toast } = useToast();
  const [groupsWithProjects, setGroupsWithProjects] = useState<GroupWithProjects[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);

  const [groupToEdit, setGroupToEdit] = useState<Group | null>(null);
  const [isEditGroupDialogOpen, setIsEditGroupDialogOpen] = useState(false);
  const [groupToDelete, setGroupToDelete] = useState<Group | null>(null);
  const [isDeleteGroupConfirmOpen, setIsDeleteGroupConfirmOpen] = useState(false);
  const [groupNameToDeleteConfirm, setGroupNameToDeleteConfirm] = useState("");


  const [projectToEdit, setProjectToEdit] = useState<Project | null>(null);
  const [isEditProjectDialogOpen, setIsEditProjectDialogOpen] = useState(false);
  const [projectToDeleteId, setProjectToDeleteId] = useState<string | null>(null);
  const [isDeleteProjectConfirmOpen, setIsDeleteProjectConfirmOpen] = useState(false);

  const canCurrentUserCreateGroup = !!currentUser && currentUser.email === CEO_EMAIL;

  const fetchAllData = useCallback(async () => {
    if (!currentUser) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      const groups = await getGroups(currentUser);
      const allProjects = await getAllProjects();

      let populatedGroups = groups.map(group => {
        const projectsForGroup = allProjects.filter(p => p.groupId === group.id);
        return { ...group, projects: projectsForGroup };
      });

      populatedGroups = populatedGroups.map(group => {
        if (group.name === SARASWATE_PROJECTS_GROUP_NAME) {
          return {
            ...group,
            projects: [...group.projects].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
          };
        }
        return group;
      });


      setGroupsWithProjects(populatedGroups);
    } catch (error: any) {
        console.error("Error fetching groups/projects data:", error);
        toast({ title: "Error Loading Data", description: error.message || "Could not load groups and projects.", variant: "destructive" });
        setGroupsWithProjects([]);
    } finally {
        setIsLoading(false);
    }
  }, [toast, currentUser]);


  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  const handleGroupCreatedOrUpdated = useCallback(() => {
    fetchAllData();
  }, [fetchAllData]);

  const handleProjectCreatedOrUpdated = useCallback(() => {
    fetchAllData();
  }, [fetchAllData]);


  const canUserManageGroupItself = useCallback((group: Group): boolean => {
    if (!currentUser) return false;
    return currentUser.email === CEO_EMAIL; 
  }, [currentUser]);

  const canUserAddProjectToGroup = useCallback((group: Group): boolean => {
    if (!currentUser) return false;
    if (currentUser.email === CEO_EMAIL) return true;
    if (currentUser.roles?.includes('CTO') && group.name === SARASWATE_PROJECTS_GROUP_NAME) return true;
    return false;
  }, [currentUser]);

  const canUserManageThisProject = useCallback((project: Project, parentGroup: Group): boolean => {
    if (!currentUser) return false;
    if (currentUser.email === CEO_EMAIL) return true;
    if (currentUser.roles?.includes('CTO') && parentGroup.name === SARASWATE_PROJECTS_GROUP_NAME) return true;
    return false;
  }, [currentUser]);


  const handleOpenEditGroupDialog = useCallback((group: Group) => {
    if (!canUserManageGroupItself(group)) {
        toast({title: "Access Denied", description: "You don't have permission to edit this group.", variant: "destructive"});
        return;
    }
    setGroupToEdit(group);
    setIsEditGroupDialogOpen(true);
  }, [canUserManageGroupItself, toast]);


  const handleOpenDeleteGroupDialog = useCallback((group: Group) => {
     if (!canUserManageGroupItself(group)) {
        toast({title: "Access Denied", description: "You don't have permission to delete this group.", variant: "destructive"});
        return;
    }
    setGroupToDelete(group);
    setGroupNameToDeleteConfirm("");
    setIsDeleteGroupConfirmOpen(true);
  }, [canUserManageGroupItself, toast]);

  const handleConfirmDeleteGroup = useCallback(async () => {
    if (!groupToDelete || !currentUser || groupNameToDeleteConfirm !== groupToDelete.name) {
        toast({ title: "Confirmation Failed", description: "Group name does not match. Deletion cancelled.", variant: "destructive"});
        return;
    }
    if (!canUserManageGroupItself(groupToDelete)) {
        toast({title: "Access Denied", description: "You don't have permission to delete this group.", variant: "destructive"});
        return;
    }
    setIsProcessing(true);
    try {
      await deleteGroupData(currentUser, groupToDelete.id);
      toast({ title: "Group Deleted", description: `${groupToDelete.name} and its projects/tasks have been deleted.` });
      fetchAllData();
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to delete group.", variant: "destructive" });
    } finally {
      setIsProcessing(false);
      setIsDeleteGroupConfirmOpen(false);
      setGroupToDelete(null);
      setGroupNameToDeleteConfirm("");
    }
  }, [groupToDelete, currentUser, groupNameToDeleteConfirm, canUserManageGroupItself, fetchAllData, toast]);

  const handleOpenEditProjectDialog = useCallback((project: Project, parentGroup: Group) => {
    if (!canUserManageThisProject(project, parentGroup)) {
        toast({title: "Access Denied", description: "You don't have permission to edit this project.", variant: "destructive"});
        return;
    }
    setProjectToEdit(project);
    setIsEditProjectDialogOpen(true);
  }, [canUserManageThisProject, toast]);

  const handleOpenDeleteProjectDialog = useCallback((project: Project, parentGroup: Group) => {
     if (!canUserManageThisProject(project, parentGroup)) {
        toast({title: "Access Denied", description: "You don't have permission to delete this project.", variant: "destructive"});
        return;
    }
    setProjectToDeleteId(project.id);
    setIsDeleteProjectConfirmOpen(true);
  }, [canUserManageThisProject, toast]);

  const handleConfirmDeleteProject = useCallback(async () => {
    if (!projectToDeleteId || !currentUser) return;

    const projectBeingDeleted = groupsWithProjects.flatMap(g => g.projects).find(p => p.id === projectToDeleteId);
    const parentGroupOfProject = groupsWithProjects.find(g => g.projects.some(p => p.id === projectToDeleteId));

    if (!projectBeingDeleted || !parentGroupOfProject || !canUserManageThisProject(projectBeingDeleted, parentGroupOfProject)) {
        toast({title: "Access Denied", description: "You don't have permission to delete this project or project/group not found.", variant: "destructive"});
        setIsProcessing(false);
        setIsDeleteProjectConfirmOpen(false);
        setProjectToDeleteId(null);
        return;
    }

    setIsProcessing(true);
    try {
      await deleteProjectData(currentUser, projectToDeleteId);
      toast({ title: "Project Deleted", description: `The project and its tasks have been deleted.` });
      fetchAllData();
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Failed to delete project.", variant: "destructive" });
    } finally {
      setIsProcessing(false);
      setIsDeleteProjectConfirmOpen(false);
      setProjectToDeleteId(null);
    }
  }, [projectToDeleteId, currentUser, groupsWithProjects, canUserManageThisProject, fetchAllData, toast]);


  if (isLoading) {
    return (
      <div className="container mx-auto py-4">
        <div className="flex justify-between items-center mb-6">
          <div className="flex items-center space-x-3">
            <Users className="h-8 w-8 text-primary" />
            <h1 className="text-3xl font-bold tracking-tight">Groups & Projects</h1>
          </div>
          {currentUser?.email === CEO_EMAIL && <Skeleton className="h-10 w-36" />}
        </div>
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[1,2,3].map(i => (
            <Card key={i}>
              <CardHeader><Skeleton className="h-7 w-1/2" /></CardHeader>
              <CardContent className="space-y-2">
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </CardContent>
              <CardFooter><Skeleton className="h-9 w-28" /></CardFooter>
            </Card>
          ))}
        </div>
      </div>
    )
  }

  return (
    <>
    <div className="container mx-auto py-4">
      <div className="flex justify-between items-center mb-8">
        <div className="flex items-center space-x-3">
           <Users className="h-8 w-8 text-primary" />
           <h1 className="text-3xl font-bold tracking-tight">Groups & Projects</h1>
        </div>
        {canCurrentUserCreateGroup && currentUser && <CreateGroupDialog currentUser={currentUser} onGroupCreated={handleGroupCreatedOrUpdated} />}
      </div>

      {groupsWithProjects.length === 0 && !canCurrentUserCreateGroup ? (
         <Card className="text-center p-10">
          <CardTitle>No groups accessible.</CardTitle>
          <CardDescription className="mt-2">You may not have access to any groups or no groups have been created yet.</CardDescription>
        </Card>
      ) : groupsWithProjects.length === 0 && canCurrentUserCreateGroup ? (
        <Card className="text-center p-10">
          <CardTitle>No groups created yet.</CardTitle>
          <CardDescription className="mt-2">Create a group to get started.</CardDescription>
        </Card>
      ) : (
        <div className="grid gap-6 md:grid-cols-1 lg:grid-cols-2 xl:grid-cols-3">
          {groupsWithProjects.map((group) => (
            <Card key={group.id} className="flex flex-col">
              <CardHeader>
                <div className="flex justify-between items-start">
                  <CardTitle className="text-xl">{group.name}</CardTitle>
                  {canUserManageGroupItself(group) && (
                    <div className="flex space-x-1">
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleOpenEditGroupDialog(group)}>
                        <Edit3 className="h-4 w-4"/>
                      </Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => handleOpenDeleteGroupDialog(group)}>
                        <Trash2 className="h-4 w-4"/>
                      </Button>
                    </div>
                  )}
                </div>
                {group.description && <CardDescription className="pt-1">{group.description}</CardDescription>}
                 <p className="text-xs text-muted-foreground pt-1">
                  Access: {group.memberAccess === 'only_me' ? 'Only Me' : group.memberAccess === 'selected' ? 'Selected Users' : 'All Users'}
                </p>
              </CardHeader>
              <CardContent className="flex-grow space-y-3">
                <h3 className="text-sm font-medium text-muted-foreground">Projects in this group:</h3>
                {group.projects.length > 0 ? (
                  <div className="space-y-2">
                    {group.projects.map((project) => (
                      <ProjectItem
                        key={project.id}
                        project={project}
                        currentUser={currentUser}
                        onEditProject={() => handleOpenEditProjectDialog(project, group)}
                        onDeleteProject={() => handleOpenDeleteProjectDialog(project, group)}
                        canManage={canUserManageThisProject(project, group)}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground italic">No projects yet.</p>
                )}
              </CardContent>
              <CardFooter>
                {canUserAddProjectToGroup(group) && currentUser && <CreateProjectDialog group={group} currentUser={currentUser} onProjectCreated={handleProjectCreatedOrUpdated} />}
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </div>

    {groupToEdit && currentUser && (
      <EditGroupDialog
        group={groupToEdit}
        isOpen={isEditGroupDialogOpen}
        onClose={() => { setIsEditGroupDialogOpen(false); setGroupToEdit(null); }}
        onGroupUpdated={handleGroupCreatedOrUpdated}
        currentUser={currentUser}
      />
    )}

    {groupToDelete && (
      <AlertDialog open={isDeleteGroupConfirmOpen} onOpenChange={(open) => {
        setIsDeleteGroupConfirmOpen(open);
        if (!open) {
            setGroupToDelete(null);
            setGroupNameToDeleteConfirm("");
        }
      }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
              <div className="flex items-center space-x-2 text-destructive mt-2">
                <AlertTriangle className="h-5 w-5" />
                <span>This action is irreversible.</span>
              </div>
            <AlertDialogDescription>
              This will permanently delete the group <span className="font-semibold">{groupToDelete.name}</span> and all its associated projects and tasks.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="mt-4">
            <Label htmlFor="confirmGroupName" className="font-medium">
              To confirm, type "<span className="font-bold text-primary">{groupToDelete.name}</span>" in the box below:
            </Label>
            <Input
              id="confirmGroupName"
              value={groupNameToDeleteConfirm}
              onChange={(e) => setGroupNameToDeleteConfirm(e.target.value)}
              placeholder={groupToDelete.name}
              className="mt-1"
              disabled={isProcessing}
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => { setGroupToDelete(null); setGroupNameToDeleteConfirm(""); }} disabled={isProcessing}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDeleteGroup}
              disabled={isProcessing || groupNameToDeleteConfirm !== groupToDelete.name}
              className="bg-destructive hover:bg-destructive/90"
            >
              {isProcessing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Delete Group
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    )}

    {projectToEdit && currentUser && (
      <EditProjectDialog
        project={projectToEdit}
        isOpen={isEditProjectDialogOpen}
        onClose={() => { setIsEditProjectDialogOpen(false); setProjectToEdit(null); }}
        onProjectUpdated={handleProjectCreatedOrUpdated}
        currentUser={currentUser}
      />
    )}

    {projectToDeleteId && (
      <AlertDialog open={isDeleteProjectConfirmOpen} onOpenChange={setIsDeleteProjectConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure you want to delete this project?</AlertDialogTitle>
            <AlertDialogDescription>
              This action will delete the project and all its tasks. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setProjectToDeleteId(null)} disabled={isProcessing}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmDeleteProject} disabled={isProcessing} className="bg-destructive hover:bg-destructive/90">
              {isProcessing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Delete Project
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    )}
    </>
  );
}
