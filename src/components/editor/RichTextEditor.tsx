
"use client";

import { useEditor, EditorContent, type Content } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import { Button } from "@/components/ui/button";
import { Bold, Italic, List, ListOrdered, ListChecks, Maximize, Minimize } from "lucide-react"; // Added Maximize, Minimize
import { cn } from "@/lib/utils";
import React, { useEffect } from "react";

interface RichTextEditorProps {
  content: Content;
  onChange: (richText: string) => void;
  editable?: boolean;
  className?: string;
  isFullScreen?: boolean;
  onToggleFullScreen?: () => void;
}

const EditorToolbar = ({ editor, isFullScreen, onToggleFullScreen, editable }: { editor: any | null, isFullScreen?: boolean, onToggleFullScreen?: () => void, editable?: boolean }) => {
  if (!editor || !editable) { // Only show toolbar if editable
    return null;
  }

  return (
    <div className={cn(
      "flex flex-wrap gap-1 border-b border-input p-2 bg-muted",
      isFullScreen ? "rounded-none" : "rounded-t-md" // No top rounding in fullscreen for editor content border
    )}>
      <Button
        type="button"
        onClick={() => editor.chain().focus().toggleBold().run()}
        variant={editor.isActive("bold") ? "default" : "outline"}
        size="sm"
        title="Bold"
      >
        <Bold className="h-4 w-4" />
      </Button>
      <Button
        type="button"
        onClick={() => editor.chain().focus().toggleItalic().run()}
        variant={editor.isActive("italic") ? "default" : "outline"}
        size="sm"
        title="Italic"
      >
        <Italic className="h-4 w-4" />
      </Button>
      <Button
        type="button"
        onClick={() => editor.chain().focus().toggleBulletList().run()}
        variant={editor.isActive("bulletList") ? "default" : "outline"}
        size="sm"
        title="Bullet List"
      >
        <List className="h-4 w-4" />
      </Button>
      <Button
        type="button"
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
        variant={editor.isActive("orderedList") ? "default" : "outline"}
        size="sm"
        title="Ordered List"
      >
        <ListOrdered className="h-4 w-4" />
      </Button>
      <Button
        type="button"
        onClick={() => editor.chain().focus().toggleTaskList().run()}
        variant={editor.isActive("taskList") ? "default" : "outline"}
        size="sm"
        title="Task List"
      >
        <ListChecks className="h-4 w-4" />
      </Button>
      {onToggleFullScreen && ( // Only show if handler is provided
        <Button
          type="button"
          onClick={onToggleFullScreen}
          variant="outline"
          size="sm"
          title={isFullScreen ? "Exit Full Screen" : "Full Screen"}
          className="ml-auto"
        >
          {isFullScreen ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
        </Button>
      )}
    </div>
  );
};

export function RichTextEditor({
  content,
  onChange,
  editable = true,
  className,
  isFullScreen = false,
  onToggleFullScreen
}: RichTextEditorProps) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: {
          levels: [1, 2, 3],
        },
      }),
      TaskList,
      TaskItem.configure({
        nested: true,
      }),
    ],
    content: content,
    editable: editable,
    onUpdate: ({ editor: currentEditor }) => {
      onChange(currentEditor.getHTML());
    },
    editorProps: {
      attributes: {
        class: cn(
          "prose prose-sm sm:prose-base max-w-none focus:outline-none",
          "bg-background text-sm",
          !editable && "ProseMirror-readonly p-2", // Add padding if readonly and no toolbar
           // Dynamic classes based on editable and fullscreen
          editable && (isFullScreen ? "flex-1 p-2 overflow-y-auto min-h-0" : "min-h-[150px] p-2 border-x border-b border-input rounded-b-md"),
          className
        ),
      },
    },
  });

  useEffect(() => {
    if (!editor) return;
    if (content !== editor.getHTML()) {
      editor.commands.setContent(content, false);
    }
  }, [content, editor]);

  useEffect(() => {
    if (!editor) return;
    if (editor.isEditable !== editable) {
      editor.setEditable(editable);
    }
  }, [editable, editor]);

  return (
    <div className={cn(
      "flex flex-col",
      isFullScreen && editable && "h-full" // Ensure container takes full height in fullscreen editable mode
    )}>
      <EditorToolbar editor={editor} isFullScreen={isFullScreen} onToggleFullScreen={onToggleFullScreen} editable={editable} />
      <EditorContent editor={editor} />
    </div>
  );
}

    