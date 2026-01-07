'use client';

import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { Project } from '@/types/project';
import {
  Task,
  TaskSection,
  TeamMember,
  ProjectTasks,
  createTask,
  createSection,
  parseNaturalDate,
  parseAssignee,
  formatDueDate,
} from '@/types/task';
import { getTasksForProject, PROJECT_TEAM, getTeamMember } from '@/data/mockTasks';
import {
  DndContext,
  DragOverlay,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragStartEvent,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

interface TasksViewProps {
  project: Project;
}

// Undo Toast Component
function UndoToast({
  message,
  onUndo,
  onClose,
}: {
  message: string;
  onUndo: () => void;
  onClose: () => void;
}) {
  useEffect(() => {
    const timer = setTimeout(onClose, 5000);
    return () => clearTimeout(timer);
  }, [onClose]);

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-gray-900 text-white px-4 py-3 rounded-lg shadow-xl flex items-center gap-4 animate-slide-up z-50">
      <span className="text-sm">{message}</span>
      <button
        onClick={onUndo}
        className="text-sm font-medium px-3 py-1 rounded bg-white/20 hover:bg-white/30 transition-colors"
      >
        Undo
      </button>
    </div>
  );
}

// Team Member Avatar
function Avatar({
  member,
  size = 'sm',
  onClick,
  isSelected,
}: {
  member: TeamMember;
  size?: 'sm' | 'md';
  onClick?: () => void;
  isSelected?: boolean;
}) {
  const sizeClasses = size === 'sm' ? 'w-6 h-6 text-xs' : 'w-8 h-8 text-sm';

  return (
    <button
      onClick={onClick}
      className={`${sizeClasses} rounded-full flex items-center justify-center font-medium text-white transition-all ${
        onClick ? 'hover:ring-2 hover:ring-offset-1 hover:ring-gray-300 cursor-pointer' : ''
      } ${isSelected ? 'ring-2 ring-offset-1 ring-green-500' : ''}`}
      style={{ backgroundColor: member.color }}
      title={`${member.name} (${member.role})`}
    >
      {member.initials}
    </button>
  );
}

// Assignee Dropdown
function AssigneeDropdown({
  onSelect,
  onClose,
  currentAssignee,
}: {
  onSelect: (memberId: string | undefined) => void;
  onClose: () => void;
  currentAssignee?: string;
}) {
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [onClose]);

  return (
    <div
      ref={dropdownRef}
      className="absolute top-full left-0 mt-1 bg-white rounded-lg shadow-xl border border-gray-200 py-1 z-50 min-w-[180px]"
    >
      {currentAssignee && (
        <button
          onClick={() => onSelect(undefined)}
          className="w-full px-3 py-2 text-left text-sm text-gray-500 hover:bg-gray-50 flex items-center gap-2"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
          </svg>
          Unassign
        </button>
      )}
      {PROJECT_TEAM.map((member) => (
        <button
          key={member.id}
          onClick={() => onSelect(member.id)}
          className={`w-full px-3 py-2 text-left text-sm hover:bg-gray-50 flex items-center gap-2 ${
            currentAssignee === member.id ? 'bg-gray-50' : ''
          }`}
        >
          <Avatar member={member} size="sm" />
          <span>{member.name}</span>
          <span className="text-gray-400 text-xs">({member.role})</span>
        </button>
      ))}
    </div>
  );
}

// Date Picker (simplified)
function DatePicker({
  onSelect,
  onClose,
  currentDate,
}: {
  onSelect: (date: string | undefined) => void;
  onClose: () => void;
  currentDate?: string;
}) {
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [inputValue, setInputValue] = useState(
    currentDate ? new Date(currentDate).toISOString().split('T')[0] : ''
  );

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [onClose]);

  const quickDates = [
    { label: 'Today', days: 0 },
    { label: 'Tomorrow', days: 1 },
    { label: 'Next Week', days: 7 },
  ];

  const handleQuickDate = (days: number) => {
    const date = new Date();
    date.setDate(date.getDate() + days);
    date.setHours(0, 0, 0, 0);
    onSelect(date.toISOString());
    onClose();
  };

  return (
    <div
      ref={dropdownRef}
      className="absolute top-full left-0 mt-1 bg-white rounded-lg shadow-xl border border-gray-200 py-2 z-50 min-w-[200px]"
    >
      {currentDate && (
        <button
          onClick={() => {
            onSelect(undefined);
            onClose();
          }}
          className="w-full px-3 py-2 text-left text-sm text-gray-500 hover:bg-gray-50 flex items-center gap-2"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
          </svg>
          Remove date
        </button>
      )}
      {quickDates.map(({ label, days }) => (
        <button
          key={label}
          onClick={() => handleQuickDate(days)}
          className="w-full px-3 py-2 text-left text-sm hover:bg-gray-50"
        >
          {label}
        </button>
      ))}
      <div className="border-t border-gray-100 mt-2 pt-2 px-3">
        <input
          type="date"
          value={inputValue}
          onChange={(e) => {
            setInputValue(e.target.value);
            if (e.target.value) {
              const date = new Date(e.target.value);
              date.setHours(0, 0, 0, 0);
              onSelect(date.toISOString());
              onClose();
            }
          }}
          className="w-full px-2 py-1.5 text-sm border border-gray-200 rounded focus:outline-none focus:ring-1 focus:ring-green-500"
        />
      </div>
    </div>
  );
}

// Sortable Task Item Component
function SortableTaskItem({
  task,
  onToggle,
  onUpdate,
  onDelete,
}: {
  task: Task;
  onToggle: () => void;
  onUpdate: (updates: Partial<Task>) => void;
  onDelete: () => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: task.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div ref={setNodeRef} style={style} {...attributes}>
      <TaskItem
        task={task}
        onToggle={onToggle}
        onUpdate={onUpdate}
        onDelete={onDelete}
        dragListeners={listeners}
      />
    </div>
  );
}

// Task Item Component
function TaskItem({
  task,
  onToggle,
  onUpdate,
  onDelete,
  dragListeners,
}: {
  task: Task;
  onToggle: () => void;
  onUpdate: (updates: Partial<Task>) => void;
  onDelete: () => void;
  dragListeners?: ReturnType<typeof useSortable>['listeners'];
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [editText, setEditText] = useState(task.text);
  const [isHovered, setIsHovered] = useState(false);
  const [showAssignee, setShowAssignee] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [isCompleting, setIsCompleting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const assignee = task.assigneeId ? getTeamMember(task.assigneeId) : null;
  const dueInfo = task.dueDate ? formatDueDate(task.dueDate) : null;

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  const handleSave = () => {
    if (editText.trim() && editText !== task.text) {
      onUpdate({ text: editText.trim() });
    }
    setIsEditing(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSave();
    } else if (e.key === 'Escape') {
      setEditText(task.text);
      setIsEditing(false);
    }
  };

  const handleToggle = () => {
    if (!task.completed) {
      setIsCompleting(true);
      setTimeout(() => {
        onToggle();
        setIsCompleting(false);
      }, 300);
    } else {
      onToggle();
    }
  };

  return (
    <div
      className={`group flex items-start gap-2 py-3 px-2 -mx-2 rounded-lg transition-all ${
        isHovered ? 'bg-gray-50' : ''
      } ${task.completed ? 'opacity-60' : ''} ${isCompleting ? 'animate-complete' : ''}`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Drag Handle */}
      {dragListeners && !task.completed && (
        <button
          {...dragListeners}
          className="mt-1 p-0.5 text-gray-300 hover:text-gray-400 cursor-grab active:cursor-grabbing opacity-0 group-hover:opacity-100 transition-opacity"
          aria-label="Drag to reorder"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
            <path d="M7 2a2 2 0 1 0 .001 4.001A2 2 0 0 0 7 2zm0 6a2 2 0 1 0 .001 4.001A2 2 0 0 0 7 8zm0 6a2 2 0 1 0 .001 4.001A2 2 0 0 0 7 14zm6-8a2 2 0 1 0-.001-4.001A2 2 0 0 0 13 6zm0 2a2 2 0 1 0 .001 4.001A2 2 0 0 0 13 8zm0 6a2 2 0 1 0 .001 4.001A2 2 0 0 0 13 14z"/>
          </svg>
        </button>
      )}
      {/* Checkbox */}
      <button
        onClick={handleToggle}
        className={`mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all flex-shrink-0 ${
          task.completed
            ? 'bg-green-500 border-green-500'
            : 'border-gray-300 hover:border-gray-400'
        }`}
        style={task.completed ? { backgroundColor: '#285742', borderColor: '#285742' } : undefined}
      >
        {task.completed && (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-3 w-3 text-white"
            viewBox="0 0 20 20"
            fill="currentColor"
          >
            <path
              fillRule="evenodd"
              d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
              clipRule="evenodd"
            />
          </svg>
        )}
      </button>

      {/* Task Content */}
      <div className="flex-1 min-w-0">
        {isEditing ? (
          <input
            ref={inputRef}
            type="text"
            value={editText}
            onChange={(e) => setEditText(e.target.value)}
            onBlur={handleSave}
            onKeyDown={handleKeyDown}
            className="w-full text-base bg-transparent border-none outline-none focus:ring-0 p-0"
          />
        ) : (
          <div
            onClick={() => !task.completed && setIsEditing(true)}
            className={`text-base cursor-text ${
              task.completed ? 'line-through text-gray-400' : 'text-gray-800'
            }`}
          >
            {task.text}
          </div>
        )}

        {/* Metadata row */}
        {(dueInfo || assignee) && !task.completed && (
          <div className="flex items-center gap-3 mt-1 text-xs text-gray-400">
            {dueInfo && (
              <span
                className={`flex items-center gap-1 ${
                  dueInfo.isOverdue ? 'text-red-500' : dueInfo.isSoon ? 'text-amber-500' : ''
                }`}
              >
                <span>·</span>
                Due: {dueInfo.text}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Right side: Assignee + Actions */}
      <div className="flex items-center gap-2 flex-shrink-0">
        {/* Assignee avatar (always visible if assigned) */}
        {assignee && !task.completed && (
          <div className="relative">
            <Avatar member={assignee} size="sm" onClick={() => setShowAssignee(true)} />
            {showAssignee && (
              <AssigneeDropdown
                currentAssignee={task.assigneeId}
                onSelect={(id) => {
                  onUpdate({ assigneeId: id });
                  setShowAssignee(false);
                }}
                onClose={() => setShowAssignee(false)}
              />
            )}
          </div>
        )}

        {/* Hover actions */}
        {isHovered && !task.completed && (
          <div className="flex items-center gap-1">
            {/* Assign */}
            {!assignee && (
              <div className="relative">
                <button
                  onClick={() => setShowAssignee(true)}
                  className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded transition-colors"
                  title="Assign"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd" />
                  </svg>
                </button>
                {showAssignee && (
                  <AssigneeDropdown
                    currentAssignee={task.assigneeId}
                    onSelect={(id) => {
                      onUpdate({ assigneeId: id });
                      setShowAssignee(false);
                    }}
                    onClose={() => setShowAssignee(false)}
                  />
                )}
              </div>
            )}

            {/* Due date */}
            <div className="relative">
              <button
                onClick={() => setShowDatePicker(true)}
                className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded transition-colors"
                title="Set due date"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M6 2a1 1 0 00-1 1v1H4a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-1V3a1 1 0 10-2 0v1H7V3a1 1 0 00-1-1zm0 5a1 1 0 000 2h8a1 1 0 100-2H6z" clipRule="evenodd" />
                </svg>
              </button>
              {showDatePicker && (
                <DatePicker
                  currentDate={task.dueDate}
                  onSelect={(date) => {
                    onUpdate({ dueDate: date });
                    setShowDatePicker(false);
                  }}
                  onClose={() => setShowDatePicker(false)}
                />
              )}
            </div>

            {/* Delete */}
            <button
              onClick={onDelete}
              className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded transition-colors"
              title="Delete"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// Section Component
function Section({
  section,
  tasks,
  onToggleCollapse,
  onTaskToggle,
  onTaskUpdate,
  onTaskDelete,
  onRename,
  onDeleteSection,
}: {
  section: TaskSection;
  tasks: Task[];
  onToggleCollapse: () => void;
  onTaskToggle: (taskId: string) => void;
  onTaskUpdate: (taskId: string, updates: Partial<Task>) => void;
  onTaskDelete: (taskId: string) => void;
  onRename: (name: string) => void;
  onDeleteSection: () => void;
}) {
  const isCompleted = section.id === 'completed';
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(section.name);
  const [isHovered, setIsHovered] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  const handleSave = () => {
    if (editName.trim() && editName !== section.name) {
      onRename(editName.trim());
    } else {
      setEditName(section.name);
    }
    setIsEditing(false);
  };

  return (
    <div
      className="mb-8"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Section Header */}
      <div className="flex items-center gap-2 mb-2 group">
        <button onClick={onToggleCollapse} className="p-0.5">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className={`h-4 w-4 text-gray-400 transition-transform ${
              section.isCollapsed ? '' : 'rotate-90'
            }`}
            viewBox="0 0 20 20"
            fill="currentColor"
          >
            <path
              fillRule="evenodd"
              d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z"
              clipRule="evenodd"
            />
          </svg>
        </button>
        {isEditing && !section.isDefault ? (
          <input
            ref={inputRef}
            type="text"
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
            onBlur={handleSave}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSave();
              if (e.key === 'Escape') {
                setEditName(section.name);
                setIsEditing(false);
              }
            }}
            className="text-sm font-medium bg-transparent border-b border-gray-300 outline-none focus:border-green-500 px-0"
          />
        ) : (
          <span
            className={`text-sm font-medium ${isCompleted ? 'text-gray-400' : 'text-gray-600'} ${!section.isDefault ? 'cursor-pointer hover:text-gray-800' : ''}`}
            onClick={() => !section.isDefault && setIsEditing(true)}
          >
            {section.name}
          </span>
        )}
        <span className="text-xs text-gray-400">({tasks.length})</span>
        {/* Delete button for custom sections */}
        {!section.isDefault && isHovered && tasks.length === 0 && (
          <button
            onClick={onDeleteSection}
            className="p-1 text-gray-400 hover:text-red-500 rounded transition-colors ml-auto"
            title="Delete section"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          </button>
        )}
      </div>

      {/* Tasks */}
      {!section.isCollapsed && (
        <div className="pl-6">
          <SortableContext items={tasks.map(t => t.id)} strategy={verticalListSortingStrategy}>
            {tasks.length === 0 ? (
              <p className="text-sm text-gray-400 py-2">No tasks</p>
            ) : (
              tasks.map((task) => (
                <SortableTaskItem
                  key={task.id}
                  task={task}
                  onToggle={() => onTaskToggle(task.id)}
                  onUpdate={(updates) => onTaskUpdate(task.id, updates)}
                  onDelete={() => onTaskDelete(task.id)}
                />
              ))
            )}
          </SortableContext>
        </div>
      )}
    </div>
  );
}

// Filter type
type FilterType = 'all' | 'my' | 'overdue';

// Main Component
export function TasksView({ project }: TasksViewProps) {
  const [projectTasks, setProjectTasks] = useState<ProjectTasks>(() =>
    getTasksForProject(project.id)
  );
  const [newTaskText, setNewTaskText] = useState('');
  const [filter, setFilter] = useState<FilterType>('all');
  const [assigneeFilter, setAssigneeFilter] = useState<string | null>(null);
  const [showCompleted, setShowCompleted] = useState(true);
  const [undoState, setUndoState] = useState<{ task: Task; message: string } | null>(null);
  const [activeTask, setActiveTask] = useState<Task | null>(null);
  const [showNewSectionInput, setShowNewSectionInput] = useState(false);
  const [newSectionName, setNewSectionName] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const sectionInputRef = useRef<HTMLInputElement>(null);

  // DnD sensors
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // Focus input on mount
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Focus section input when shown
  useEffect(() => {
    if (showNewSectionInput && sectionInputRef.current) {
      sectionInputRef.current.focus();
    }
  }, [showNewSectionInput]);

  // Get incomplete count
  const incompleteCount = useMemo(
    () => projectTasks.tasks.filter((t) => !t.completed).length,
    [projectTasks.tasks]
  );

  // Add new task
  const handleAddTask = useCallback(() => {
    if (!newTaskText.trim()) return;

    let text = newTaskText.trim();
    let assigneeId: string | undefined;
    let dueDate: Date | undefined;

    // Parse @mentions
    const assigneeResult = parseAssignee(text, PROJECT_TEAM);
    text = assigneeResult.cleanText;
    assigneeId = assigneeResult.assigneeId || undefined;

    // Parse natural language dates
    const dateResult = parseNaturalDate(text);
    text = dateResult.cleanText;
    dueDate = dateResult.date || undefined;

    if (!text) return;

    const todoSection = projectTasks.sections.find((s) => s.id === 'todo');
    if (!todoSection) return;

    const todoTasks = projectTasks.tasks.filter((t) => t.sectionId === 'todo');
    const newTask = createTask(
      text,
      'todo',
      todoTasks.length,
      assigneeId,
      dueDate
    );

    setProjectTasks((prev) => ({
      ...prev,
      tasks: [...prev.tasks, newTask],
    }));

    setNewTaskText('');
  }, [newTaskText, projectTasks.sections, projectTasks.tasks]);

  // Toggle task completion
  const handleToggleTask = useCallback((taskId: string) => {
    setProjectTasks((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => {
        if (t.id === taskId) {
          const completed = !t.completed;
          return {
            ...t,
            completed,
            sectionId: completed ? 'completed' : 'todo',
            completedAt: completed ? new Date().toISOString() : undefined,
          };
        }
        return t;
      }),
    }));
  }, []);

  // Update task
  const handleUpdateTask = useCallback((taskId: string, updates: Partial<Task>) => {
    setProjectTasks((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === taskId ? { ...t, ...updates } : t)),
    }));
  }, []);

  // Delete task
  const handleDeleteTask = useCallback((taskId: string) => {
    const task = projectTasks.tasks.find((t) => t.id === taskId);
    if (!task) return;

    setProjectTasks((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== taskId),
    }));

    setUndoState({ task, message: 'Task deleted' });
  }, [projectTasks.tasks]);

  // Undo delete
  const handleUndo = useCallback(() => {
    if (!undoState) return;
    setProjectTasks((prev) => ({
      ...prev,
      tasks: [...prev.tasks, undoState.task],
    }));
    setUndoState(null);
  }, [undoState]);

  // Toggle section collapse
  const handleToggleSection = useCallback((sectionId: string) => {
    setProjectTasks((prev) => ({
      ...prev,
      sections: prev.sections.map((s) =>
        s.id === sectionId ? { ...s, isCollapsed: !s.isCollapsed } : s
      ),
    }));
  }, []);

  // Add new section
  const handleAddSection = useCallback(() => {
    if (!newSectionName.trim()) {
      setShowNewSectionInput(false);
      return;
    }

    const maxOrder = Math.max(
      ...projectTasks.sections.filter(s => s.id !== 'completed').map(s => s.order),
      0
    );
    const newSection = createSection(newSectionName.trim(), maxOrder + 1);

    setProjectTasks((prev) => ({
      ...prev,
      sections: [...prev.sections, newSection],
    }));
    setNewSectionName('');
    setShowNewSectionInput(false);
  }, [newSectionName, projectTasks.sections]);

  // Rename section
  const handleRenameSection = useCallback((sectionId: string, name: string) => {
    setProjectTasks((prev) => ({
      ...prev,
      sections: prev.sections.map((s) =>
        s.id === sectionId ? { ...s, name } : s
      ),
    }));
  }, []);

  // Delete section
  const handleDeleteSection = useCallback((sectionId: string) => {
    setProjectTasks((prev) => ({
      ...prev,
      sections: prev.sections.filter((s) => s.id !== sectionId),
    }));
  }, []);

  // Drag start handler
  const handleDragStart = useCallback((event: DragStartEvent) => {
    const { active } = event;
    const task = projectTasks.tasks.find((t) => t.id === active.id);
    if (task) {
      setActiveTask(task);
    }
  }, [projectTasks.tasks]);

  // Drag end handler - move task to new section or reorder
  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event;
    setActiveTask(null);

    if (!over || active.id === over.id) return;

    const activeTask = projectTasks.tasks.find((t) => t.id === active.id);
    const overTask = projectTasks.tasks.find((t) => t.id === over.id);

    if (!activeTask) return;

    setProjectTasks((prev) => {
      const tasks = [...prev.tasks];
      const activeIndex = tasks.findIndex((t) => t.id === active.id);

      if (overTask) {
        // Moving to another task's position
        const overIndex = tasks.findIndex((t) => t.id === over.id);

        // Update section if different
        if (activeTask.sectionId !== overTask.sectionId) {
          tasks[activeIndex] = { ...tasks[activeIndex], sectionId: overTask.sectionId };
        }

        // Reorder
        const [removed] = tasks.splice(activeIndex, 1);
        tasks.splice(overIndex, 0, removed);

        // Update order values
        return {
          ...prev,
          tasks: tasks.map((t, i) => ({ ...t, order: i })),
        };
      }

      return prev;
    });
  }, [projectTasks.tasks]);

  // Filter tasks
  const filteredTasks = useMemo(() => {
    let tasks = projectTasks.tasks;

    // Apply filter
    if (filter === 'my') {
      // For demo, filter to first team member
      tasks = tasks.filter((t) => t.assigneeId === 'sarah');
    } else if (filter === 'overdue') {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      tasks = tasks.filter((t) => {
        if (!t.dueDate || t.completed) return false;
        return new Date(t.dueDate) < today;
      });
    }

    // Apply assignee filter
    if (assigneeFilter) {
      tasks = tasks.filter((t) => t.assigneeId === assigneeFilter);
    }

    // Filter completed
    if (!showCompleted) {
      tasks = tasks.filter((t) => !t.completed);
    }

    return tasks;
  }, [projectTasks.tasks, filter, assigneeFilter, showCompleted]);

  // Group tasks by section
  const tasksBySection = useMemo(() => {
    const grouped: Record<string, Task[]> = {};
    for (const section of projectTasks.sections) {
      grouped[section.id] = filteredTasks
        .filter((t) => t.sectionId === section.id)
        .sort((a, b) => a.order - b.order);
    }
    return grouped;
  }, [filteredTasks, projectTasks.sections]);

  // Visible sections (hide completed if empty or toggled off)
  const visibleSections = useMemo(() => {
    return projectTasks.sections
      .filter((s) => {
        if (s.id === 'completed') {
          return showCompleted && (tasksBySection[s.id]?.length || 0) > 0;
        }
        return true;
      })
      .sort((a, b) => a.order - b.order);
  }, [projectTasks.sections, tasksBySection, showCompleted]);

  return (
    <div className="max-w-2xl">
      {/* Header with team */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-bold text-gray-800">Tasks</h2>
          {incompleteCount > 0 && (
            <p className="text-sm text-gray-500 mt-0.5">
              {incompleteCount} task{incompleteCount !== 1 ? 's' : ''} remaining
            </p>
          )}
        </div>

        {/* Team avatars */}
        <div className="flex items-center gap-1">
          {PROJECT_TEAM.map((member) => (
            <Avatar
              key={member.id}
              member={member}
              size="md"
              onClick={() =>
                setAssigneeFilter(assigneeFilter === member.id ? null : member.id)
              }
              isSelected={assigneeFilter === member.id}
            />
          ))}
        </div>
      </div>

      {/* Main Input */}
      <div className="mb-8">
        <input
          ref={inputRef}
          type="text"
          value={newTaskText}
          onChange={(e) => setNewTaskText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              handleAddTask();
            }
          }}
          placeholder="Add a task... (try @Sarah tomorrow)"
          className="w-full px-4 py-3 text-base bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-500 transition-all placeholder:text-gray-400"
        />
        <p className="text-xs text-gray-400 mt-2 ml-1">
          Press Enter to add · Use @name to assign · Type &quot;tomorrow&quot; or &quot;friday&quot; for due dates
        </p>
      </div>

      {/* Filters */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-1">
          {(['all', 'my', 'overdue'] as FilterType[]).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 text-sm rounded-lg transition-colors ${
                filter === f
                  ? 'bg-gray-100 text-gray-800 font-medium'
                  : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
              }`}
            >
              {f === 'all' ? 'All' : f === 'my' ? 'My Tasks' : 'Overdue'}
            </button>
          ))}
        </div>

        <button
          onClick={() => setShowCompleted(!showCompleted)}
          className={`text-sm px-3 py-1.5 rounded-lg transition-colors ${
            showCompleted
              ? 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
              : 'bg-gray-100 text-gray-700'
          }`}
        >
          {showCompleted ? 'Hide Completed' : 'Show Completed'}
        </button>
      </div>

      {/* Task Sections */}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        {visibleSections.map((section) => (
          <Section
            key={section.id}
            section={section}
            tasks={tasksBySection[section.id] || []}
            onToggleCollapse={() => handleToggleSection(section.id)}
            onTaskToggle={handleToggleTask}
            onTaskUpdate={handleUpdateTask}
            onTaskDelete={handleDeleteTask}
            onRename={(name) => handleRenameSection(section.id, name)}
            onDeleteSection={() => handleDeleteSection(section.id)}
          />
        ))}

        {/* Drag Overlay */}
        <DragOverlay>
          {activeTask ? (
            <div className="bg-white shadow-lg rounded-lg p-3 border border-gray-200 opacity-90">
              <span className="text-gray-800">{activeTask.text}</span>
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      {/* Add Section Button */}
      <div className="mb-8">
        {showNewSectionInput ? (
          <div className="flex items-center gap-2">
            <input
              ref={sectionInputRef}
              type="text"
              value={newSectionName}
              onChange={(e) => setNewSectionName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleAddSection();
                if (e.key === 'Escape') {
                  setShowNewSectionInput(false);
                  setNewSectionName('');
                }
              }}
              onBlur={() => {
                if (!newSectionName.trim()) {
                  setShowNewSectionInput(false);
                }
              }}
              placeholder="Section name..."
              className="flex-1 px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-500"
            />
            <button
              onClick={handleAddSection}
              className="px-3 py-2 text-sm font-medium text-white rounded-lg transition-colors"
              style={{ backgroundColor: '#285742' }}
            >
              Add
            </button>
            <button
              onClick={() => {
                setShowNewSectionInput(false);
                setNewSectionName('');
              }}
              className="px-3 py-2 text-sm text-gray-500 hover:text-gray-700 rounded-lg"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            onClick={() => setShowNewSectionInput(true)}
            className="flex items-center gap-2 text-sm text-gray-500 hover:text-gray-700 transition-colors"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" />
            </svg>
            Add Section
          </button>
        )}
      </div>

      {/* Empty State */}
      {projectTasks.tasks.filter((t) => !t.completed).length === 0 && (
        <div className="text-center py-12">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-12 w-12 mx-auto text-gray-300 mb-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          <p className="text-gray-500 font-medium">All caught up!</p>
          <p className="text-gray-400 text-sm mt-1">Add a task above to get started</p>
        </div>
      )}

      {/* Undo Toast */}
      {undoState && (
        <UndoToast
          message={undoState.message}
          onUndo={handleUndo}
          onClose={() => setUndoState(null)}
        />
      )}

      {/* Keyboard Shortcuts Hint */}
      <div className="mt-8 pt-4 border-t border-gray-100">
        <p className="text-xs text-gray-400">
          <span className="font-medium">Shortcuts:</span> Enter to add · Click task to edit · Escape to cancel
        </p>
      </div>

      {/* CSS for animations */}
      <style jsx global>{`
        @keyframes complete {
          0% {
            transform: scale(1);
            opacity: 1;
          }
          50% {
            transform: scale(1.02);
          }
          100% {
            transform: scale(1);
            opacity: 0.6;
          }
        }

        @keyframes slide-up {
          from {
            transform: translate(-50%, 20px);
            opacity: 0;
          }
          to {
            transform: translate(-50%, 0);
            opacity: 1;
          }
        }

        .animate-complete {
          animation: complete 0.3s ease-out;
        }

        .animate-slide-up {
          animation: slide-up 0.2s ease-out;
        }
      `}</style>
    </div>
  );
}

// Export incomplete count helper for tab label
export { getIncompleteTaskCount } from '@/data/mockTasks';
