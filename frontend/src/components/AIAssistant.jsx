import { useEffect, useMemo, useState } from 'react';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  AIServiceError,
  requestDailySchedule,
  requestGoalBreakdown,
  requestPriorityAnalysis,
  sendChatMessage,
} from '../services/aiService';

const formatErrorState = (err) => {
  if (err instanceof AIServiceError) {
    return {
      code: err.code,
      message: err.message,
      isQuota: err.code === 'AI_QUOTA_EXCEEDED' || err.code === 'RATE_LIMITED',
      isUnavailable:
        err.code === 'API_UNAVAILABLE' ||
        err.code === 'AI_NOT_CONFIGURED' ||
        err.code === 'AI_NETWORK_ERROR' ||
        err.code === 'AI_UPSTREAM_UNAVAILABLE',
    };
  }
  return {
    code: 'AI_ERROR',
    message: err?.message || 'Unable to process AI request. Please try again.',
    isQuota: false,
    isUnavailable: false,
  };
};

const AIAssistant = ({ onAddMultipleTasks, onAddTask }) => {
  const {
    activeWorkspaceId,
    activeWorkspace,
    tasks,
    projects: workspaceProjects,
    hiddenProjectNames = [],
    updateTask,
  } = useWorkspace();

  const [activeFeature, setActiveFeature] = useState('chat'); // 'chat' | 'breakdown' | 'priority' | 'planner'

  // 1. Conversational Chat State
  const [chatInput, setChatInput] = useState('');
  const [chatHistory, setChatHistory] = useState([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState(null);
  const [lastChatPrompt, setLastChatPrompt] = useState('');

  // 2. Goal Breakdown State (editable before user confirmation)
  const [goalPrompt, setGoalPrompt] = useState('');
  const [breakdownLoading, setBreakdownLoading] = useState(false);
  const [breakdownError, setBreakdownError] = useState(null);
  const [breakdownSummary, setBreakdownSummary] = useState('');
  const [generatedTasks, setGeneratedTasks] = useState([]);
  const [savingBreakdown, setSavingBreakdown] = useState(false);
  const [savedBreakdownMsg, setSavedBreakdownMsg] = useState('');

  // 3. Priority & Urgency Analysis State
  const [selectedExistingTaskId, setSelectedExistingTaskId] = useState('');
  const [priorityTitle, setPriorityTitle] = useState('');
  const [priorityDesc, setPriorityDesc] = useState('');
  const [priorityDueDate, setPriorityDueDate] = useState('');
  const [priorityImpact, setPriorityImpact] = useState('');
  const [priorityDependencies, setPriorityDependencies] = useState('');
  const [priorityLoading, setPriorityLoading] = useState(false);
  const [priorityError, setPriorityError] = useState(null);
  const [priorityResult, setPriorityResult] = useState(null);
  const [priorityAppliedMsg, setPriorityAppliedMsg] = useState('');

  // 4. Intelligent Daily Planner State
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('17:00');
  const [availableHours, setAvailableHours] = useState('6');
  const [focusPreferences, setFocusPreferences] = useState('');
  const [plannerLoading, setPlannerLoading] = useState(false);
  const [plannerError, setPlannerError] = useState(null);
  const [plannerInfoPrompt, setPlannerInfoPrompt] = useState('');
  const [plannerSummary, setPlannerSummary] = useState('');
  const [plannerSchedule, setPlannerSchedule] = useState([]);
  const [plannerNote, setPlannerNote] = useState('');

  const openTasks = useMemo(
    () => tasks.filter((t) => t.status !== 'Completed' && t.deleted !== true && t.archived !== true),
    [tasks]
  );

  const projectOptions = useMemo(() => {
    const defaults = ['General', 'Website Redesign', 'Mobile App', 'API Platform'].filter(
      (n) => !hiddenProjectNames.includes(n)
    );
    return Array.from(
      new Set([...defaults, ...workspaceProjects.map((p) => p?.name).filter(Boolean)])
    );
  }, [workspaceProjects, hiddenProjectNames]);

  // Reset AI workspace-scoped state cleanly whenever user switches workspaces
  useEffect(() => {
    setChatHistory([]);
    setChatError(null);
    setBreakdownError(null);
    setBreakdownSummary('');
    setGeneratedTasks([]);
    setSavedBreakdownMsg('');
    setSelectedExistingTaskId('');
    setPriorityError(null);
    setPriorityResult(null);
    setPriorityAppliedMsg('');
    setPlannerError(null);
    setPlannerInfoPrompt('');
    setPlannerSummary('');
    setPlannerSchedule([]);
    setPlannerNote('');
  }, [activeWorkspaceId]);

  const activeWorkspaceLabel = activeWorkspace
    ? activeWorkspace.type === 'personal'
      ? 'Personal Workspace (Private)'
      : `Shared Workspace: ${activeWorkspace.name}`
    : 'Workspace';

  // --- Chat Handler ---
  const handleSendChat = async (overrideMessage) => {
    const text = (overrideMessage ?? chatInput).trim();
    if (!text) {
      setChatError({ message: 'Please enter a question or request first.' });
      return;
    }

    setChatError(null);
    setLastChatPrompt(text);
    const nextHistory = [...chatHistory, { role: 'user', text }];
    setChatHistory(nextHistory);
    if (!overrideMessage) setChatInput('');
    setChatLoading(true);

    try {
      const localPersonalFallback =
        activeWorkspace?.type === 'personal'
          ? tasks.slice(0, 60).map((t) => ({
              _id: t._id,
              title: t.title,
              description: (t.description || '').slice(0, 300),
              status: t.status,
              priority: t.priority,
              dueDate: t.dueDate,
              project: t.project,
              tags: t.tags,
              estimatedTime: t.estimatedTime,
            }))
          : undefined;
      const data = await sendChatMessage({
        message: text,
        history: chatHistory,
        workspaceId: activeWorkspaceId,
        fallbackTasks: localPersonalFallback,
      });

      if (!data?.reply) {
        setChatError({ message: 'TaskFlow AI returned an empty response. Please retry.' });
        return;
      }

      setChatHistory([...nextHistory, { role: 'model', text: data.reply }]);
    } catch (err) {
      setChatError(formatErrorState(err));
    } finally {
      setChatLoading(false);
    }
  };

  // --- Breakdown Handler ---
  const handleBreakdown = async (e) => {
    if (e?.preventDefault) e.preventDefault();
    const cleanGoal = goalPrompt.trim();
    if (cleanGoal.length < 3) {
      setBreakdownError({ message: 'Please enter a goal of at least 3 characters.' });
      return;
    }

    setBreakdownLoading(true);
    setBreakdownError(null);
    setSavedBreakdownMsg('');
    setBreakdownSummary('');

    try {
      const data = await requestGoalBreakdown({
        goal: cleanGoal,
        workspaceId: activeWorkspaceId,
      });

      const list = Array.isArray(data?.tasks) ? data.tasks : [];
      if (list.length === 0) {
        setGeneratedTasks([]);
        setBreakdownError({ message: 'No tasks were generated for that goal. Try adding more detail.' });
        return;
      }

      setBreakdownSummary(data.summary || '');
      setGeneratedTasks(list.map((t) => ({ ...t, selected: true })));
    } catch (err) {
      setBreakdownError(formatErrorState(err));
    } finally {
      setBreakdownLoading(false);
    }
  };

  const updateGeneratedTaskField = (idx, field, value) => {
    setGeneratedTasks((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item))
    );
  };

  const removeGeneratedTask = (idx) => {
    setGeneratedTasks((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleConfirmSaveTasks = async () => {
    const selected = generatedTasks
      .filter((t) => t.selected && t.title.trim())
      .map(({ selected: _sel, order: _ord, ...rest }) => ({
        title: rest.title.trim(),
        description: rest.description || '',
        priority: rest.priority || 'Medium',
        status: 'Pending',
        dueDate: rest.dueDate || '',
        project: rest.project || 'General',
        estimatedTime: rest.estimatedTime || '',
        tags: Array.isArray(rest.tags) ? rest.tags : [],
      }));

    if (selected.length === 0 || !onAddMultipleTasks) return;

    setSavingBreakdown(true);
    setBreakdownError(null);
    try {
      await onAddMultipleTasks(selected);
      setSavedBreakdownMsg(`Saved ${selected.length} reviewed task${selected.length > 1 ? 's' : ''} to ${activeWorkspaceLabel}.`);
      setGeneratedTasks([]);
      setBreakdownSummary('');
    } catch (err) {
      setBreakdownError({ message: err?.message || 'Failed to save generated tasks.' });
    } finally {
      setSavingBreakdown(false);
    }
  };

  // --- Priority Analysis Handlers ---
  const handleSelectExistingTaskForPriority = (taskId) => {
    setSelectedExistingTaskId(taskId);
    setPriorityResult(null);
    setPriorityError(null);
    setPriorityAppliedMsg('');

    const matched = tasks.find((t) => t._id === taskId);
    if (matched) {
      setPriorityTitle(matched.title || '');
      setPriorityDesc(matched.description || '');
      setPriorityDueDate(matched.dueDate ? String(matched.dueDate).split('T')[0] : '');
    }
  };

  const handleAnalyzePriority = async (e) => {
    if (e?.preventDefault) e.preventDefault();
    if (priorityTitle.trim().length < 2) {
      setPriorityError({ message: 'Please enter a task title (at least 2 characters).' });
      return;
    }

    setPriorityLoading(true);
    setPriorityError(null);
    setPriorityAppliedMsg('');

    try {
      const data = await requestPriorityAnalysis({
        title: priorityTitle.trim(),
        description: priorityDesc.trim(),
        dueDate: priorityDueDate,
        impact: priorityImpact.trim(),
        dependencies: priorityDependencies.trim(),
        workspaceId: activeWorkspaceId,
      });
      setPriorityResult(data);
    } catch (err) {
      setPriorityError(formatErrorState(err));
    } finally {
      setPriorityLoading(false);
    }
  };

  const handleApplyPriorityRecommendation = async () => {
    if (!priorityResult) return;
    setPriorityError(null);

    try {
      if (selectedExistingTaskId) {
        const prevTask = tasks.find((t) => t._id === selectedExistingTaskId) || null;
        const mergedTags = Array.from(
          new Set([...(prevTask?.tags || []), ...(priorityResult.suggestedTags || [])])
        );
        await updateTask(
          selectedExistingTaskId,
          { priority: priorityResult.priority, tags: mergedTags },
          prevTask
        );
        setPriorityAppliedMsg(`Updated existing task priority to ${priorityResult.priority}.`);
      } else if (onAddTask) {
        await onAddTask({
          title: priorityTitle.trim(),
          description: priorityDesc.trim() || priorityResult.explanation,
          priority: priorityResult.priority,
          status: 'Pending',
          dueDate: priorityDueDate || '',
          tags: priorityResult.suggestedTags || [],
          project: projectOptions.includes('General') ? 'General' : projectOptions[0] || 'General',
        });
        setPriorityAppliedMsg('Created new task with recommended priority.');
      }
    } catch (err) {
      setPriorityError({ message: err?.message || 'Failed to apply recommendation.' });
    }
  };

  // --- Daily Planner Handlers ---
  const handleGeneratePlanner = async (e) => {
    if (e?.preventDefault) e.preventDefault();
    const hoursNum = Number(availableHours);
    if (!startTime || !endTime || !Number.isFinite(hoursNum) || hoursNum <= 0 || hoursNum > 24) {
      setPlannerError({
        message: 'Please provide valid start time, end time, and available hours (between 0.5 and 24).',
      });
      return;
    }

    setPlannerLoading(true);
    setPlannerError(null);
    setPlannerInfoPrompt('');

    try {
      const localPersonalFallback =
        activeWorkspace?.type === 'personal'
          ? tasks.slice(0, 60).map((t) => ({
              _id: t._id,
              title: t.title,
              description: (t.description || '').slice(0, 300),
              status: t.status,
              priority: t.priority,
              dueDate: t.dueDate,
              project: t.project,
              tags: t.tags,
              estimatedTime: t.estimatedTime,
            }))
          : undefined;
      const data = await requestDailySchedule({
        workspaceId: activeWorkspaceId,
        startTime,
        endTime,
        availableHours: hoursNum,
        focusPreferences: focusPreferences.trim(),
        fallbackTasks: localPersonalFallback,
      });

      if (data?.needsMoreInfo) {
        setPlannerSchedule([]);
        setPlannerSummary('');
        setPlannerInfoPrompt(data.message || 'Additional scheduling details are required.');
        return;
      }

      const blocks = Array.isArray(data?.schedule) ? data.schedule : [];
      if (blocks.length === 0) {
        setPlannerSchedule([]);
        setPlannerError({ message: 'AI returned an empty schedule. Try widening your available hours.' });
        return;
      }

      setPlannerSummary(data.summary || '');
      setPlannerNote(data.unscheduledNote || '');
      setPlannerSchedule(blocks);
    } catch (err) {
      setPlannerError(formatErrorState(err));
    } finally {
      setPlannerLoading(false);
    }
  };

  const updateScheduleBlock = (idx, field, value) => {
    setPlannerSchedule((prev) =>
      prev.map((block, i) => (i === idx ? { ...block, [field]: value } : block))
    );
  };

  const removeScheduleBlock = (idx) => {
    setPlannerSchedule((prev) => prev.filter((_, i) => i !== idx));
  };

  const renderErrorBanner = (errObj, onRetry) => {
    if (!errObj) return null;
    const toneClass = errObj.isQuota
      ? 'bg-amber-50 border-amber-300 text-amber-900'
      : 'bg-rose-50 border-rose-200 text-rose-800';

    return (
      <div className={`p-3.5 rounded-xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${toneClass}`}>
        <div className="space-y-0.5">
          <div className="font-bold">
            {errObj.isQuota
              ? 'Rate Limit / Quota Reached'
              : errObj.isUnavailable
                ? 'AI Service Unavailable'
                : 'AI Request Notice'}
          </div>
          <div>{errObj.message}</div>
        </div>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="px-3 py-1.5 rounded-lg bg-white border border-current/20 font-bold hover:opacity-85 transition self-start sm:self-center shrink-0"
          >
            Retry
          </button>
        )}
      </div>
    );
  };

  const chatStarterPrompts = [
    'What should I work on today?',
    'Which tasks are overdue?',
    'Which task should I complete first?',
    'How can I manage my current workload better?',
  ];

  const selectedCount = generatedTasks.filter((t) => t.selected && t.title.trim()).length;

  const featureTabs = [
    { id: 'chat', icon: '💬', label: 'AI Chat', desc: 'Ask questions about your workspace' },
    { id: 'breakdown', icon: '💡', label: 'Goal Breakdown', desc: 'Split goals into editable tasks' },
    { id: 'priority', icon: '🎯', label: 'Priority Analysis', desc: 'Assess urgency and next steps' },
    { id: 'planner', icon: '📅', label: 'Daily Planner', desc: 'Time-block open deliverables' },
  ];

  return (
    <div className="space-y-5">
      {/* Unified AI Workspace Header */}
      <div className="rounded-2xl bg-gradient-to-r from-[#792821] via-[#42100C] to-stone-950 text-white shadow-lg overflow-hidden">
        <div className="p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center space-x-1.5 bg-[#E44332]/25 border border-[#E44332]/40 px-3 py-1 rounded-full text-[11px] font-bold text-red-100">
                <span>✨</span>
                <span>TaskFlow AI Assistant</span>
              </span>
              <span className="inline-flex items-center bg-white/10 border border-white/15 px-3 py-1 rounded-full text-[11px] font-semibold text-red-100">
                {activeWorkspaceLabel}
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Intelligent Workspace Assistant
            </h2>
            <p className="text-xs sm:text-sm text-red-100/80 leading-relaxed">
              Ask about tasks and deadlines, turn any goal into structured steps, analyze urgency, and plan your daily schedule from real open work.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 shrink-0 sm:w-auto">
            <div className="bg-white/10 border border-white/15 rounded-xl px-4 py-3 text-center">
              <div className="text-xl font-extrabold tabular-nums">{openTasks.length}</div>
              <div className="text-[11px] text-red-100/80 font-medium">Open Tasks</div>
            </div>
            <div className="bg-white/10 border border-white/15 rounded-xl px-4 py-3 text-center">
              <div className="text-xl font-extrabold tabular-nums">{tasks.length}</div>
              <div className="text-[11px] text-red-100/80 font-medium">Total Scoped</div>
            </div>
          </div>
        </div>

        {/* Clean Segmented Navigation Strip */}
        <div className="px-4 sm:px-6 pb-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 bg-black/20 p-1.5 rounded-xl border border-white/10">
            {featureTabs.map((tab) => {
              const isActive = activeFeature === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveFeature(tab.id)}
                  className={`px-3.5 py-2.5 rounded-lg text-left transition flex items-center space-x-2.5 ${
                    isActive
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-white/90 hover:bg-white/10'
                  }`}
                >
                  <span className="text-base shrink-0">{tab.icon}</span>
                  <div className="min-w-0">
                    <div className={`text-xs font-bold truncate ${isActive ? 'text-[#E44332]' : 'text-white'}`}>
                      {tab.label}
                    </div>
                    <div className={`text-[10px] truncate hidden sm:block ${isActive ? 'text-slate-500' : 'text-red-100/70'}`}>
                      {tab.desc}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 1. AI CHAT ASSISTANT */}
      {activeFeature === 'chat' && (
        <div className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden">
          {/* Card Header */}
          <div className="px-6 py-4 border-b border-stone-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#FFFDF9]">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Workspace AI Chat
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Scoped to {activeWorkspaceLabel} ({openTasks.length} open of {tasks.length} tasks) · Read-only guidance
              </p>
            </div>
            {chatHistory.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setChatHistory([]);
                  setChatError(null);
                }}
                className="text-xs font-semibold text-slate-500 hover:text-[#E44332] px-3 py-1.5 rounded-lg hover:bg-stone-100 transition self-start sm:self-center"
              >
                Clear Conversation
              </button>
            )}
          </div>

          <div className="p-6 space-y-4">
            {renderErrorBanner(
              chatError,
              lastChatPrompt ? () => handleSendChat(lastChatPrompt) : null
            )}

            {/* Chat Conversation Feed */}
            <div className="min-h-[280px] max-h-[440px] overflow-y-auto rounded-2xl bg-slate-50 border border-stone-200/90 p-4 sm:p-5 space-y-4">
              {chatHistory.length === 0 ? (
                <div className="h-56 flex flex-col items-center justify-center text-center space-y-4 px-2">
                  <div className="w-11 h-11 rounded-2xl bg-[#FFF0ED] border border-[#E44332]/20 flex items-center justify-center text-xl">
                    💬
                  </div>
                  <div className="space-y-1 max-w-md">
                    <h4 className="text-sm font-bold text-slate-800">
                      Ask anything about your workspace
                    </h4>
                    <p className="text-xs text-slate-500 leading-relaxed">
                      Get help prioritizing open tasks, spotting overdue deadlines, organizing a study plan, or balancing workload in <strong>{activeWorkspace?.name || 'this workspace'}</strong>.
                    </p>
                  </div>
                  <div className="flex flex-wrap justify-center gap-2 max-w-xl">
                    {chatStarterPrompts.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        disabled={chatLoading}
                        onClick={() => handleSendChat(prompt)}
                        className="text-xs bg-white hover:bg-[#FFF0ED] text-slate-700 hover:text-[#E44332] px-3.5 py-2 rounded-xl border border-stone-200 hover:border-[#E44332]/30 transition font-medium shadow-2xs"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <>
                  {chatHistory.map((msg, idx) => {
                    const isUser = msg.role === 'user';
                    return (
                      <div
                        key={idx}
                        className={`flex items-start gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}
                      >
                        {!isUser && (
                          <div className="w-7 h-7 rounded-lg bg-[#FFF0ED] border border-[#E44332]/25 text-[#E44332] flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
                            AI
                          </div>
                        )}
                        <div
                          className={`max-w-[82%] rounded-2xl px-4 py-3 text-xs sm:text-sm leading-relaxed whitespace-pre-wrap ${
                            isUser
                              ? 'bg-[#E44332] text-white font-medium rounded-br-sm shadow-xs'
                              : 'bg-white border border-stone-200 text-slate-800 shadow-xs rounded-bl-sm'
                          }`}
                        >
                          {msg.text}
                        </div>
                      </div>
                    );
                  })}
                  {chatLoading && (
                    <div className="flex items-start gap-2.5 justify-start">
                      <div className="w-7 h-7 rounded-lg bg-[#FFF0ED] border border-[#E44332]/25 text-[#E44332] flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
                        AI
                      </div>
                      <div className="bg-white border border-stone-200 text-slate-500 rounded-2xl rounded-bl-sm px-4 py-3 text-xs font-medium flex items-center space-x-2">
                        <span className="w-3.5 h-3.5 border-2 border-[#E44332] border-t-transparent rounded-full animate-spin" />
                        <span>Analyzing your workspace...</span>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Integrated Chat Input Composer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendChat();
              }}
              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 p-2 rounded-2xl bg-slate-50 border border-stone-200 focus-within:ring-2 focus-within:ring-[#E44332]/30 focus-within:border-[#E44332] transition"
            >
              <input
                type="text"
                placeholder="Ask TaskFlow AI about your tasks, deadlines, or study/project plan..."
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                className="flex-1 px-3 py-2 text-sm bg-transparent text-slate-900 placeholder-slate-400 focus:outline-none"
              />
              <button
                type="submit"
                disabled={chatLoading || !chatInput.trim()}
                className="px-6 py-2.5 bg-[#E44332] hover:bg-[#D33E31] disabled:opacity-50 text-white text-sm font-semibold rounded-xl transition shadow-sm shrink-0"
              >
                {chatLoading ? 'Thinking...' : 'Ask'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 2. GOAL TASK BREAKDOWN */}
      {activeFeature === 'breakdown' && (
        <div className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-stone-100 bg-[#FFFDF9]">
            <h3 className="text-base font-bold text-slate-900">
              Goal Task Breakdown Generator
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Describe any technical, academic, event, or personal goal to generate ordered deliverables you can review and edit before saving.
            </p>
          </div>

          <div className="p-6 space-y-5">
            {renderErrorBanner(breakdownError, () => handleBreakdown())}

            {savedBreakdownMsg && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-bold">
                ✓ {savedBreakdownMsg}
              </div>
            )}

            <form
              onSubmit={handleBreakdown}
              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 p-2 rounded-2xl bg-slate-50 border border-stone-200 focus-within:ring-2 focus-within:ring-[#E44332]/30 focus-within:border-[#E44332] transition"
            >
              <input
                type="text"
                placeholder="e.g. Prepare for a Java examination, Organize a college tech fest, Launch a SaaS..."
                value={goalPrompt}
                onChange={(e) => setGoalPrompt(e.target.value)}
                className="flex-1 px-3 py-2 text-sm bg-transparent text-slate-900 placeholder-slate-400 focus:outline-none"
              />
              <button
                type="submit"
                disabled={breakdownLoading || !goalPrompt.trim()}
                className="px-6 py-2.5 bg-[#E44332] hover:bg-[#D33E31] disabled:opacity-50 text-white text-sm font-semibold rounded-xl transition shadow-sm shrink-0"
              >
                {breakdownLoading ? 'Generating...' : 'Generate Breakdown'}
              </button>
            </form>

            {generatedTasks.length > 0 && (
              <div className="pt-4 border-t border-stone-100 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#FFFDF9] p-4 rounded-xl border border-stone-200">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">
                      Review & Edit Tasks ({selectedCount} of {generatedTasks.length} selected)
                    </h4>
                    {breakdownSummary && (
                      <p className="text-xs text-slate-500 mt-0.5">{breakdownSummary}</p>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={savingBreakdown || selectedCount === 0}
                    onClick={handleConfirmSaveTasks}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-sm transition shrink-0 self-start sm:self-center"
                  >
                    {savingBreakdown ? 'Saving...' : `✓ Confirm & Save ${selectedCount} Task${selectedCount === 1 ? '' : 's'}`}
                  </button>
                </div>

                <div className="space-y-3">
                  {generatedTasks.map((t, idx) => (
                    <div
                      key={idx}
                      className={`p-4 rounded-xl border transition space-y-3 ${
                        t.selected ? 'bg-stone-50/80 border-stone-200' : 'bg-slate-50/40 border-stone-200/50 opacity-60'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center space-x-2.5 flex-1">
                          <input
                            type="checkbox"
                            checked={Boolean(t.selected)}
                            onChange={(e) => updateGeneratedTaskField(idx, 'selected', e.target.checked)}
                            className="rounded border-slate-300 text-[#E44332] focus:ring-[#E44332]"
                          />
                          <span className="text-[11px] font-extrabold text-[#E44332] bg-[#FFF0ED] px-2 py-0.5 rounded-md">
                            Step {t.order || idx + 1}
                          </span>
                          <input
                            type="text"
                            value={t.title}
                            onChange={(e) => updateGeneratedTaskField(idx, 'title', e.target.value)}
                            className="flex-1 px-3 py-1.5 text-sm font-bold bg-white border border-stone-200 rounded-lg text-slate-900"
                          />
                        </div>

                        <button
                          type="button"
                          onClick={() => removeGeneratedTask(idx)}
                          className="text-xs text-slate-400 hover:text-rose-600 px-2 py-1 rounded"
                          title="Discard task"
                        >
                          ✕
                        </button>
                      </div>

                      <textarea
                        rows={2}
                        value={t.description}
                        onChange={(e) => updateGeneratedTaskField(idx, 'description', e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-white border border-stone-200 rounded-lg text-slate-700"
                      />

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        <div>
                          <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Priority</label>
                          <select
                            value={t.priority}
                            onChange={(e) => updateGeneratedTaskField(idx, 'priority', e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs bg-white border border-stone-200 rounded-lg"
                          >
                            <option value="High">High</option>
                            <option value="Medium">Medium</option>
                            <option value="Low">Low</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Project</label>
                          <select
                            value={t.project}
                            onChange={(e) => updateGeneratedTaskField(idx, 'project', e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs bg-white border border-stone-200 rounded-lg"
                          >
                            {Array.from(new Set([...projectOptions, t.project].filter(Boolean))).map((p) => (
                              <option key={p} value={p}>{p}</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Est. Duration</label>
                          <input
                            type="text"
                            value={t.estimatedTime}
                            onChange={(e) => updateGeneratedTaskField(idx, 'estimatedTime', e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs bg-white border border-stone-200 rounded-lg"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Suggested Due</label>
                          <input
                            type="date"
                            value={t.dueDate || ''}
                            onChange={(e) => updateGeneratedTaskField(idx, 'dueDate', e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs bg-white border border-stone-200 rounded-lg"
                          />
                        </div>
                      </div>

                      {Array.isArray(t.tags) && t.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          {t.tags.map((tag, tagIdx) => (
                            <span key={tagIdx} className="text-[11px] text-[#E44332] bg-[#FFF0ED] px-2 py-0.5 rounded-md font-medium">
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. PRIORITY & URGENCY ANALYSIS */}
      {activeFeature === 'priority' && (
        <div className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-stone-100 bg-[#FFFDF9]">
            <h3 className="text-base font-bold text-slate-900">
              Priority & Urgency Analysis
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Evaluate urgency, deadline pressure, impact, and blockers. Recommendations never modify existing tasks without your explicit approval.
            </p>
          </div>

          <div className="p-6 space-y-5">
            {renderErrorBanner(priorityError, () => handleAnalyzePriority())}

            {priorityAppliedMsg && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-bold">
                ✓ {priorityAppliedMsg}
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Form */}
              <form onSubmit={handleAnalyzePriority} className="lg:col-span-7 space-y-3.5">
                {openTasks.length > 0 && (
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Load Existing Workspace Task (Optional)
                    </label>
                    <select
                      value={selectedExistingTaskId}
                      onChange={(e) => handleSelectExistingTaskForPriority(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-stone-200 rounded-xl text-slate-800"
                    >
                      <option value="">— Analyze a new / custom task —</option>
                      {openTasks.map((t) => (
                        <option key={t._id} value={t._id}>
                          {t.title} ({t.priority} • {t.status})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Task Title *
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Fix checkout webhook signature failure before release"
                      value={priorityTitle}
                      onChange={(e) => setPriorityTitle(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-stone-200 rounded-xl text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Due Date
                    </label>
                    <input
                      type="date"
                      value={priorityDueDate}
                      onChange={(e) => setPriorityDueDate(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-stone-200 rounded-xl text-slate-900"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Task Description
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Context, scope, or symptoms..."
                    value={priorityDesc}
                    onChange={(e) => setPriorityDesc(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-stone-200 rounded-xl text-slate-900"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Business / Academic Impact
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Blocks 40% of final grade / affects checkouts"
                      value={priorityImpact}
                      onChange={(e) => setPriorityImpact(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-stone-200 rounded-xl text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Dependencies / Blockers
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Required before frontend QA testing"
                      value={priorityDependencies}
                      onChange={(e) => setPriorityDependencies(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-stone-200 rounded-xl text-slate-900"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={priorityLoading || !priorityTitle.trim()}
                  className="px-6 py-2.5 bg-[#E44332] hover:bg-[#D33E31] disabled:opacity-50 text-white text-sm font-semibold rounded-xl transition shadow-sm"
                >
                  {priorityLoading ? 'Analyzing...' : 'Analyze Priority & Urgency'}
                </button>
              </form>

              {/* Right Result Card */}
              <div className="lg:col-span-5">
                {priorityResult ? (
                  <div className="p-5 rounded-2xl bg-stone-50 border border-stone-200 space-y-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-slate-500 uppercase font-bold tracking-wider">
                        AI Recommendation
                      </span>
                      <span
                        className={`text-xs font-extrabold px-3 py-1 rounded-full ${
                          priorityResult.priority === 'High'
                            ? 'bg-rose-600 text-white'
                            : priorityResult.priority === 'Medium'
                              ? 'bg-amber-500 text-white'
                              : 'bg-emerald-600 text-white'
                        }`}
                      >
                        Recommended: {priorityResult.priority}
                      </span>
                    </div>

                    <div className="p-3.5 bg-white rounded-xl border border-stone-200/80 text-xs space-y-1">
                      <strong className="text-slate-900 block">Explanation</strong>
                      <p className="text-slate-600 leading-relaxed">{priorityResult.explanation}</p>
                    </div>

                    <div className="p-3.5 bg-white rounded-xl border border-stone-200/80 text-xs space-y-1">
                      <strong className="text-slate-900 block">Urgency Assessment</strong>
                      <p className="text-slate-600 leading-relaxed">{priorityResult.urgencyAssessment}</p>
                    </div>

                    <div className="p-3.5 bg-white rounded-xl border border-stone-200/80 text-xs text-slate-700">
                      <strong className="text-slate-900 block mb-0.5">Recommended Next Action</strong>
                      {priorityResult.recommendedNextAction}
                    </div>

                    {Array.isArray(priorityResult.suggestedTags) && priorityResult.suggestedTags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {priorityResult.suggestedTags.map((tag, idx) => (
                          <span key={idx} className="text-[11px] bg-stone-200 text-slate-700 px-2.5 py-0.5 rounded-md font-medium">
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={handleApplyPriorityRecommendation}
                      className="w-full px-4 py-2.5 bg-[#E44332] hover:bg-[#D33E31] text-white text-xs font-bold rounded-xl transition"
                    >
                      {selectedExistingTaskId ? 'Approve & Update Task' : '+ Confirm & Create Task'}
                    </button>
                  </div>
                ) : (
                  <div className="p-6 rounded-2xl bg-slate-50 border border-dashed border-stone-200 text-center space-y-2">
                    <span className="text-2xl block">🎯</span>
                    <div className="text-xs font-bold text-slate-700">Priority Recommendation Preview</div>
                    <p className="text-xs text-slate-500 leading-relaxed">
                      Fill in task details on the left and run analysis to view urgency reasoning, suggested tags, and recommended next actions.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. INTELLIGENT DAILY PLANNER */}
      {activeFeature === 'planner' && (
        <div className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-stone-100 bg-[#FFFDF9]">
            <h3 className="text-base font-bold text-slate-900">
              AI Daily Schedule & Time Planner
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Creates a non-overlapping schedule exclusively from your {openTasks.length} open task{openTasks.length === 1 ? '' : 's'} in <strong>{activeWorkspace?.name || 'this workspace'}</strong> (completed tasks excluded).
            </p>
          </div>

          <div className="p-6 space-y-5">
            {renderErrorBanner(plannerError, () => handleGeneratePlanner())}

            {plannerInfoPrompt && (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-medium">
                {plannerInfoPrompt}
              </div>
            )}

            <form
              onSubmit={handleGeneratePlanner}
              className="p-4 rounded-2xl bg-slate-50 border border-stone-200 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
            >
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Start Time *
                </label>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  required
                  className="w-full px-3 py-2 text-xs bg-white border border-stone-200 rounded-xl text-slate-900"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  End Time *
                </label>
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  required
                  className="w-full px-3 py-2 text-xs bg-white border border-stone-200 rounded-xl text-slate-900"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Available Hours *
                </label>
                <input
                  type="number"
                  min="0.5"
                  max="24"
                  step="0.5"
                  value={availableHours}
                  onChange={(e) => setAvailableHours(e.target.value)}
                  required
                  className="w-full px-3 py-2 text-xs bg-white border border-stone-200 rounded-xl text-slate-900"
                />
              </div>
              <button
                type="submit"
                disabled={plannerLoading}
                className="px-4 py-2.5 bg-[#E44332] hover:bg-[#D33E31] disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-sm transition"
              >
                {plannerLoading ? 'Planning...' : '⚡ Generate Schedule'}
              </button>

              <div className="sm:col-span-4">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Focus Preferences / Constraints (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Deep focus in morning, lunch break 12:30–13:15, lighter tasks after 4 PM"
                  value={focusPreferences}
                  onChange={(e) => setFocusPreferences(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs bg-white border border-stone-200 rounded-xl text-slate-900"
                />
              </div>
            </form>

            {plannerSchedule.length > 0 && (
              <div className="pt-2 space-y-3">
                {plannerSummary && (
                  <p className="text-xs text-slate-600 bg-[#FFFDF9] px-4 py-3 rounded-xl border border-stone-200">
                    {plannerSummary}
                  </p>
                )}

                <div className="space-y-2.5">
                  {plannerSchedule.map((item, idx) => (
                    <div
                      key={idx}
                      className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        item.type === 'break'
                          ? 'bg-emerald-50/40 border-emerald-200/70'
                          : 'bg-stone-50/80 border-stone-200'
                      }`}
                    >
                      <div className="space-y-1.5 flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="time"
                            value={item.startTime}
                            onChange={(e) => updateScheduleBlock(idx, 'startTime', e.target.value)}
                            className="text-xs font-bold text-[#E44332] bg-white px-2.5 py-1 rounded-lg border border-[#E44332]/30"
                          />
                          <span className="text-xs text-slate-400">–</span>
                          <input
                            type="time"
                            value={item.endTime}
                            onChange={(e) => updateScheduleBlock(idx, 'endTime', e.target.value)}
                            className="text-xs font-bold text-[#E44332] bg-white px-2.5 py-1 rounded-lg border border-[#E44332]/30"
                          />
                          <span
                            className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase ${
                              item.type === 'break'
                                ? 'bg-emerald-100 text-emerald-700'
                                : item.priority === 'High'
                                  ? 'bg-rose-100 text-rose-700'
                                  : 'bg-stone-200 text-slate-700'
                            }`}
                          >
                            {item.type === 'break' ? 'Break' : item.priority}
                          </span>
                          <span className="text-[11px] text-slate-500 font-medium">
                            {item.durationMinutes} min
                          </span>
                        </div>

                        <input
                          type="text"
                          value={item.title}
                          onChange={(e) => updateScheduleBlock(idx, 'title', e.target.value)}
                          className="w-full px-3 py-1.5 text-sm font-semibold bg-white border border-stone-200/80 rounded-lg text-slate-900"
                        />
                        <p className="text-xs text-slate-500">{item.reason}</p>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeScheduleBlock(idx)}
                        className="text-xs text-slate-400 hover:text-rose-600 px-2 py-1 rounded self-end sm:self-center"
                        title="Remove block"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>

                {plannerNote && (
                  <p className="text-[11px] text-slate-500">{plannerNote}</p>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default AIAssistant;
