
"use client";

import type { Group, Project } from "@/types";
import { useEffect, useState, useCallback } from "react";
import { getGroups, getProjectsByGroupId, getAllProjects } from "@/lib/mock-data";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { CreateGroupDialog } from "@/components/groups/CreateGroupDialog";
import { CreateProjectDialog } from "@/components/projects/CreateProjectDialog";
import { FolderKanban, Users, Edit3, Trash2, PlusCircle } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

interface GroupWithProjects extends Group {
  projects: Project[];
}

function ProjectItem({ project }: { project: Project }) {
  return (
    <Link href={`/projects/${project.id}`} className="block hover:bg-muted/50 p-3 rounded-md transition-colors border">
      <div className="flex items-center justify-between">
        <h4 className="font-semibold text-primary">{project.name}</h4>
        <FolderKanban className="h-4 w-4 text-muted-foreground" />
      </div>
      {project.description && <p className="text-sm text-muted-foreground mt-1 truncate">{project.description}</p>}
    </Link>
  );
}

export default function GroupsPage() {
  const [groupsWithProjects, setGroupsWithProjects] = useState<GroupWithProjects[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchAllData = useCallback(async () => {
    setIsLoading(true);
    const groups = await getGroups();
    const allProjects = await getAllProjects(); // Fetch all projects once

    const populatedGroups = groups.map(group => {
      const projectsForGroup = allProjects.filter(p => p.groupId === group.id);
      return { ...group, projects: projectsForGroup };
    });

    setGroupsWithProjects(populatedGroups);
    setIsLoading(false);
  }, []);


  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  const handleGroupCreated = (newGroup: Group) => {
    // Add new group optimistically or refetch
    setGroupsWithProjects(prev => [...prev, { ...newGroup, projects: [] }]);
    // Or better: fetchAllData(); 
  };

  const handleProjectCreated = (newProject: Project) => {
     // Update the specific group with the new project or refetch
    setGroupsWithProjects(prev => prev.map(g => 
      g.id === newProject.groupId 
        ? { ...g, projects: [...g.projects, newProject] } 
        : g
    ));
    // Or better: fetchAllData();
  };


  if (isLoading) {
    return (
      <div className="container mx-auto py-4">
        <div className="flex justify-between items-center mb-6">
          <div className="flex items-center space-x-3">
            <Users className="h-8 w-8 text-primary" />
            <h1 className="text-3xl font-bold tracking-tight">Groups & Projects</h1>
          </div>
          <Skeleton className="h-10 w-36" />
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
    <div className="container mx-auto py-4">
      <div className="flex justify-between items-center mb-8">
        <div className="flex items-center space-x-3">
           <Users className="h-8 w-8 text-primary" />
           <h1 className="text-3xl font-bold tracking-tight">Groups & Projects</h1>
        </div>
        <CreateGroupDialog onGroupCreated={handleGroupCreated} />
      </div>

      {groupsWithProjects.length === 0 ? (
         <Card className="text-center p-10">
          <CardTitle>No groups found.</CardTitle>
          <CardDescription className="mt-2">Create a group to get started.</CardDescription>
        </Card>
      ) : (
        <div className="grid gap-6 md:grid-cols-1 lg:grid-cols-2 xl:grid-cols-3">
          {groupsWithProjects.map((group) => (
            <Card key={group.id} className="flex flex-col">
              <CardHeader>
                <div className="flex justify-between items-start">
                  <CardTitle className="text-xl">{group.name}</CardTitle>
                  {/* Add Edit/Delete Group icons here if needed */}
                  {/* 
                  <div className="flex space-x-1">
                    <Button variant="ghost" size="icon" className="h-7 w-7"><Edit3 className="h-4 w-4"/></Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive"><Trash2 className="h-4 w-4"/></Button>
                  </div> 
                  */}
                </div>
                {group.description && <CardDescription className="pt-1">{group.description}</CardDescription>}
              </CardHeader>
              <CardContent className="flex-grow space-y-3">
                <h3 className="text-sm font-medium text-muted-foreground">Projects in this group:</h3>
                {group.projects.length > 0 ? (
                  <div className="space-y-2">
                    {group.projects.map((project) => (
                      <ProjectItem key={project.id} project={project} />
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground italic">No projects yet.</p>
                )}
              </CardContent>
              <CardFooter>
                <CreateProjectDialog group={group} onProjectCreated={handleProjectCreated} />
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
