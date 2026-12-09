import { FileText, KanbanSquare, Workflow } from "lucide-react";

export const SURFACES = [
  {
    icon: Workflow,
    title: "Canvas",
    description: "Sketch a flowchart, map a system, or add database tables with typed columns and key markers.",
  },
  {
    icon: FileText,
    title: "Document",
    description: "Write and revise a spec alongside the diagram. Use the agent to draft requirements or revise a section.",
  },
  {
    icon: KanbanSquare,
    title: "Workspace board",
    description: "Track workspace status from Planning to Done. Drag a card or use its Move to menu.",
  },
];

export const STEPS = [
  { title: "Describe the workflow", body: "Start with a prompt or open a blank workspace." },
  { title: "Review the draft", body: "Inspect the canvas and document together. Ask for a change where you need one." },
  { title: "Refine and track", body: "Edit the workspace and update its status as the work moves forward." },
];
