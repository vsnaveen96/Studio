
"use client";

import { useEditor, EditorContent, type Content } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import { Button } from "@/components/ui/button";
import { Bold, Italic, List, ListOrdered, ListChecks } from "lucide-react";
import { cn } from "@/lib/utils";

interface RichTextEditorProps {
  content: Content;
  onChange: (richText: string) => void;
  editable?: boolean;
  className?: string;
}

const EditorToolbar = ({ editor }: { editor: any | null }) => {
  if (!editor) {
    return null;
  }

  return (
    <div className="flex flex-wrap gap-1 border border-input rounded-t-md p-2 bg-muted">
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
    </div>
  );
};

export function RichTextEditor({ content, onChange, editable = true, className }: RichTextEditorProps) {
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
    onUpdate: ({ editor }) => {
      onChange(editor.getHTML());
    },
    editorProps: {
      attributes: {
        class: cn(
          "prose prose-sm sm:prose-base max-w-none focus:outline-none",
          "min-h-[150px] p-2 border-x border-b border-input rounded-b-md bg-background text-sm",
          !editable && "ProseMirror-readonly",
          className
        ),
      },
    },
  });

  // Update editor content if the `content` prop changes externally
  // (e.g., when switching which document to edit/view)
  // Check if new content is different from current editor content before setting,
  // to avoid unnecessary re-renders and cursor jumps.
  if (editor && content !== editor.getHTML()) {
    editor.commands.setContent(content, false); // false to not emit update
  }


  return (
    <div>
      {editable && <EditorToolbar editor={editor} />}
      <EditorContent editor={editor} />
    </div>
  );
}
