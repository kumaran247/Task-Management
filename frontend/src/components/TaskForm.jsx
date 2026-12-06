import { useState, useEffect } from 'react';

const TaskForm = ({
  onSubmit,
  initialData,
  onCancel,
  defaultStatus,
  defaultDate,
  defaultProject,
  workspaceProjects = [],
  hiddenProjectNames = [],
  isSharedWorkspace = false,
  workspaceMembers = [],
}) => {
  const quickTags = ['#frontend', '#backend', '#database', '#bug', '#urgent', '#documentation', '#ui', '#security'];
  const baseProjectOptions = ['General', 'Website Redesign', 'Mobile App', 'API Platform', 'Marketing Q3'].filter(
    (name) => !hiddenProjectNames.includes(name)
  );
  const projectOptions = Array.from(
    new Set([
      ...baseProjectOptions,
      ...workspaceProjects.map((p) => p?.name).filter(Boolean),
      ...(initialData?.project ? [initialData.project] : []),
      ...(defaultProject && !hiddenProjectNames.includes(defaultProject) ? [defaultProject] : []),
    ])
  );

  const assignableMembers = Array.isArray(workspaceMembers)
    ? workspaceMembers.filter((m) => m && m.uid && m.status !== 'deactivated')
    : [];

  const resolvedDefaultProject =
    (defaultProject && !hiddenProjectNames.includes(defaultProject) ? defaultProject : '') ||
    (projectOptions.includes('General') ? 'General' : projectOptions[0] || '');

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    project: resolvedDefaultProject,
    priority: 'Medium',
    status: defaultStatus || 'Pending',
    dueDate: defaultDate || '',
    estimatedTime: '',
    assignedToUid: '',
    assignedToName: '',
    assignedToEmail: '',
    tags: [],
  });

  const [tagInput, setTagInput] = useState('');

  useEffect(() => {
    if (initialData) {
      setFormData({
        title: initialData.title || '',
        description: initialData.description || '',
        project: initialData.project || defaultProject || 'General',
        priority: initialData.priority || 'Medium',
        status: initialData.status || defaultStatus || 'Pending',
        dueDate: initialData.dueDate ? initialData.dueDate.split('T')[0] : defaultDate || '',
        estimatedTime: initialData.estimatedTime || '',
        assignedToUid: initialData.assignedToUid || '',
        assignedToName: initialData.assignedToName || '',
        assignedToEmail: initialData.assignedToEmail || '',
        tags: initialData.tags || [],
      });
    } else {
      if (defaultStatus) setFormData((prev) => ({ ...prev, status: defaultStatus }));
      if (defaultDate) setFormData((prev) => ({ ...prev, dueDate: defaultDate }));
      if (defaultProject) setFormData((prev) => ({ ...prev, project: defaultProject }));
    }
  }, [initialData, defaultStatus, defaultDate, defaultProject]);

  const handleAssigneeChange = (e) => {
    const selectedUid = e.target.value;
    if (!selectedUid) {
      setFormData((prev) => ({
        ...prev,
        assignedToUid: '',
        assignedToName: '',
        assignedToEmail: '',
      }));
      return;
    }
    const member = assignableMembers.find((m) => m.uid === selectedUid);
    setFormData((prev) => ({
      ...prev,
      assignedToUid: selectedUid,
      assignedToName: member?.displayName || member?.email || 'Member',
      assignedToEmail: member?.email || '',
    }));
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleAddTag = (tagToAdd) => {
    const rawTag = tagToAdd || tagInput;
    if (!rawTag.trim()) return;
    const formattedTag = rawTag.trim().startsWith('#') ? rawTag.trim() : `#${rawTag.trim()}`;
    if (!formData.tags.includes(formattedTag)) {
      setFormData((prev) => ({ ...prev, tags: [...prev.tags, formattedTag] }));
    }
    setTagInput('');
  };

  const handleRemoveTag = (tagToRemove) => {
    setFormData((prev) => ({
      ...prev,
      tags: prev.tags.filter((t) => t !== tagToRemove),
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(formData);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Title */}
      <div>
        <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
          Task Title *
        </label>
        <input
          type="text"
          name="title"
          placeholder="e.g. Build authentication API with JWT"
          value={formData.title}
          onChange={handleChange}
          className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#E44332]/40 focus:border-[#E44332] transition"
          required
        />
      </div>

      {/* Description */}
      <div>
        <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
          Description
        </label>
        <textarea
          name="description"
          placeholder="Add details, acceptance criteria, or relevant links..."
          value={formData.description}
          onChange={handleChange}
          rows="3"
          className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#E44332]/40 focus:border-[#E44332] transition resize-none"
        />
      </div>

      {/* Project & Estimated Time */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
            Project
          </label>
          <select
            name="project"
            value={formData.project}
            onChange={handleChange}
            className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#E44332]/40 focus:border-[#E44332] transition"
          >
            {projectOptions.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
            Estimated Time
          </label>
          <input
            type="text"
            name="estimatedTime"
            placeholder="e.g. 2 hours, 1 day"
            value={formData.estimatedTime}
            onChange={handleChange}
            className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#E44332]/40 focus:border-[#E44332] transition"
          />
        </div>
      </div>

      {/* Priority Selector Pills */}
      <div>
        <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
          Priority
        </label>
        <div className="grid grid-cols-3 gap-2">
          {['Low', 'Medium', 'High'].map((p) => {
            const isSelected = formData.priority === p;
            return (
              <button
                key={p}
                type="button"
                onClick={() => setFormData({ ...formData, priority: p })}
                className={`py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center space-x-1.5 border ${
                  isSelected
                    ? p === 'High'
                      ? 'bg-rose-500 text-white border-rose-500 shadow-md shadow-rose-500/25'
                      : p === 'Medium'
                      ? 'bg-amber-500 text-white border-amber-500 shadow-md shadow-amber-500/25'
                      : 'bg-emerald-500 text-white border-emerald-500 shadow-md shadow-emerald-500/25'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <span>{p === 'High' ? '🔴' : p === 'Medium' ? '🟡' : '🟢'}</span>
                <span>{p}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Status & Due Date */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
            Status
          </label>
          <select
            name="status"
            value={formData.status}
            onChange={handleChange}
            className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#E44332]/40 focus:border-[#E44332] transition"
          >
            <option value="Pending">📝 To Do / Pending</option>
            <option value="In Progress">⚡ In Progress</option>
            <option value="Completed">✅ Completed</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
            Due Date
          </label>
          <input
            type="date"
            name="dueDate"
            value={formData.dueDate}
            onChange={handleChange}
            className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#E44332]/40 focus:border-[#E44332] transition"
          />
        </div>
      </div>

      {/* Assign To Member (Shared Workspaces - both Members and Admin) */}
      {isSharedWorkspace && (
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
            Assign To Member
          </label>
          <select
            aria-label="Assign To Member"
            name="assignedToUid"
            value={formData.assignedToUid}
            onChange={handleAssigneeChange}
            className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#E44332]/40 focus:border-[#E44332] transition"
          >
            <option value="">Unassigned</option>
            {assignableMembers.map((m) => (
              <option key={m.uid} value={m.uid}>
                {m.displayName || m.email} ({m.role === 'owner' ? 'Admin' : 'Member'})
              </option>
            ))}
            {formData.assignedToUid &&
              !assignableMembers.some((m) => m.uid === formData.assignedToUid) && (
                <option value={formData.assignedToUid}>
                  {formData.assignedToName || formData.assignedToEmail || formData.assignedToUid}
                </option>
              )}
          </select>
        </div>
      )}

      {/* Tags Section */}
      <div>
        <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
          Tags & Categories
        </label>
        
        {/* Selected Tags */}
        {formData.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-2">
            {formData.tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#FFF0ED] text-[#E44332] border border-[#E44332]/30"
              >
                <span>{tag}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveTag(tag)}
                  className="text-[#E44332] hover:text-[#C53123] ml-1"
                >
                  ✕
                </button>
              </span>
            ))}
          </div>
        )}

        {/* Tag Input Field */}
        <div className="flex space-x-2">
          <input
            type="text"
            placeholder="Add tag (e.g. #frontend)..."
            value={tagInput}
            onChange={(e) => setTagInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddTag();
              }
            }}
            className="flex-1 px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#E44332]"
          />
          <button
            type="button"
            onClick={() => handleAddTag()}
            className="px-3 py-1.5 bg-slate-200 text-slate-700 text-xs font-bold rounded-xl hover:bg-slate-300 transition"
          >
            + Add
          </button>
        </div>

        {/* Quick Clickable Tags */}
        <div className="flex flex-wrap gap-1.5 pt-2">
          {quickTags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => handleAddTag(tag)}
              className="text-[11px] bg-slate-100 hover:bg-[#FFF0ED] text-slate-600 hover:text-[#E44332] px-2 py-0.5 rounded-md transition"
            >
              {tag} +
            </button>
          ))}
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex space-x-3 pt-3 border-t border-slate-100">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 py-2.5 px-4 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          className="flex-1 py-2.5 px-4 bg-[#E44332] hover:bg-[#D33E31] text-white text-xs font-bold rounded-xl shadow-md shadow-[#E44332]/25 transition duration-150"
        >
          {initialData ? 'Update Task' : 'Create Task'}
        </button>
      </div>
    </form>
  );
};

export default TaskForm;
