import { useState } from 'react';

const AIAssistant = ({ onAddMultipleTasks, onAddTask }) => {
  const [activeFeature, setActiveFeature] = useState('breakdown'); // 'breakdown', 'priority', 'planner'
  const [goalPrompt, setGoalPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedTasks, setGeneratedTasks] = useState([]);
  const [addedSuccess, setAddedSuccess] = useState(false);

  // Priority analyzer state
  const [priorityTaskInput, setPriorityTaskInput] = useState('');
  const [priorityResult, setPriorityResult] = useState(null);

  // Daily planner state
  const [plannerResult, setPlannerResult] = useState(null);

  // Sample templates for quick demo
  const sampleGoals = [
    'Build a full-stack E-commerce web app',
    'Launch mobile app to Google Play and App Store',
    'Design and deploy modern SaaS landing page',
    'Setup CI/CD pipeline and automated testing',
  ];

  const handleBreakdown = (promptToUse) => {
    const query = promptToUse || goalPrompt;
    if (!query) return;

    setIsGenerating(true);
    setAddedSuccess(false);

    setTimeout(() => {
      let tasks = [];
      const lower = query.toLowerCase();

      if (lower.includes('commerce') || lower.includes('store') || lower.includes('shop')) {
        tasks = [
          { title: 'Design database schema & product catalog', description: 'Setup MongoDB collections for products, orders, and users.', priority: 'High', project: 'Website Redesign', tags: ['#database', '#backend'], estimatedTime: '3 hours' },
          { title: 'Implement user authentication & JWT', description: 'Create register, login, and secure token middleware.', priority: 'High', project: 'Website Redesign', tags: ['#backend', '#security'], estimatedTime: '2.5 hours' },
          { title: 'Build product listing & search filter UI', description: 'Develop responsive grid with category filters and instant search.', priority: 'Medium', project: 'Website Redesign', tags: ['#frontend', '#ui'], estimatedTime: '4 hours' },
          { title: 'Develop shopping cart & checkout flow', description: 'State management for cart items, quantities, and price calculations.', priority: 'High', project: 'Website Redesign', tags: ['#frontend', '#react'], estimatedTime: '3.5 hours' },
          { title: 'Integrate payment gateway API', description: 'Connect Stripe / Razorpay webhooks and payment confirmation.', priority: 'High', project: 'Website Redesign', tags: ['#api', '#payments'], estimatedTime: '3 hours' },
          { title: 'End-to-end testing & production deployment', description: 'Execute integration tests and deploy frontend & backend.', priority: 'Medium', project: 'Website Redesign', tags: ['#devops', '#testing'], estimatedTime: '2 hours' },
        ];
      } else if (lower.includes('mobile') || lower.includes('app')) {
        tasks = [
          { title: 'Design mobile UI wireframes & user journey', description: 'Create Figma prototypes for onboarding, dashboard, and settings.', priority: 'High', project: 'Mobile App', tags: ['#ui', '#design'], estimatedTime: '4 hours' },
          { title: 'Setup React Native / Flutter workspace', description: 'Configure project structure, navigation, and theme system.', priority: 'High', project: 'Mobile App', tags: ['#mobile', '#setup'], estimatedTime: '3 hours' },
          { title: 'Connect REST API & offline caching', description: 'Integrate Axios with local storage caching for offline mode.', priority: 'Medium', project: 'Mobile App', tags: ['#api', '#offline'], estimatedTime: '3.5 hours' },
          { title: 'Build push notification services', description: 'Configure Firebase Cloud Messaging for timely user updates.', priority: 'Medium', project: 'Mobile App', tags: ['#notifications'], estimatedTime: '2.5 hours' },
          { title: 'Prepare App Store assets & submission', description: 'Generate app icons, screenshots, and submit build for review.', priority: 'High', project: 'Mobile App', tags: ['#release', '#deployment'], estimatedTime: '3 hours' },
        ];
      } else {
        tasks = [
          { title: `Research requirements for: ${query}`, description: 'Define scope, deliverables, and technical architecture.', priority: 'High', project: 'General', tags: ['#planning', '#research'], estimatedTime: '2 hours' },
          { title: 'Design core architecture & wireframes', description: 'Draft user flows, component hierarchy, and database schemas.', priority: 'High', project: 'General', tags: ['#design', '#architecture'], estimatedTime: '3.5 hours' },
          { title: 'Develop core API endpoints & logic', description: 'Implement backend handlers, data validation, and business logic.', priority: 'Medium', project: 'General', tags: ['#backend', '#api'], estimatedTime: '4 hours' },
          { title: 'Build interactive frontend interface', description: 'Create responsive, accessible UI components with rich styling.', priority: 'Medium', project: 'General', tags: ['#frontend', '#ui'], estimatedTime: '4 hours' },
          { title: 'Write tests & review quality checklist', description: 'Unit testing, regression testing, and peer review.', priority: 'Low', project: 'General', tags: ['#testing', '#qa'], estimatedTime: '2 hours' },
          { title: 'Deploy to staging & launch', description: 'Final production build, environment configuration, and verification.', priority: 'High', project: 'General', tags: ['#devops', '#launch'], estimatedTime: '1.5 hours' },
        ];
      }

      setGeneratedTasks(tasks);
      setIsGenerating(false);
    }, 600);
  };

  const handleAddAll = async () => {
    if (onAddMultipleTasks && generatedTasks.length > 0) {
      await onAddMultipleTasks(generatedTasks);
      setAddedSuccess(true);
      setTimeout(() => setAddedSuccess(false), 4000);
    }
  };

  const handleAnalyzePriority = () => {
    if (!priorityTaskInput) return;
    setIsGenerating(true);

    setTimeout(() => {
      const lower = priorityTaskInput.toLowerCase();
      let priority = 'Medium';
      let reason = 'Important task that contributes to the project schedule.';

      if (lower.includes('crash') || lower.includes('payment') || lower.includes('security') || lower.includes('auth') || lower.includes('bug') || lower.includes('down')) {
        priority = 'High';
        reason = 'Critical dependency that impacts user access, revenue, or application stability.';
      } else if (lower.includes('color') || lower.includes('typo') || lower.includes('font') || lower.includes('icon') || lower.includes('minor')) {
        priority = 'Low';
        reason = 'Visual refinement or non-blocking cosmetic improvement.';
      }

      setPriorityResult({
        task: priorityTaskInput,
        priority,
        reason,
        suggestedTags: lower.includes('bug') ? ['#bug', '#urgent'] : ['#feature', '#enhancement']
      });
      setIsGenerating(false);
    }, 500);
  };

  const handleGeneratePlanner = () => {
    setIsGenerating(true);
    setTimeout(() => {
      setPlannerResult([
        { time: '09:00 AM', title: 'Deep Work: Core API & Architecture', priority: 'High', duration: '90 mins' },
        { time: '10:45 AM', title: 'Task Review & Team Standup Sync', priority: 'Medium', duration: '30 mins' },
        { time: '11:30 AM', title: 'Database Optimization & Indexing', priority: 'High', duration: '60 mins' },
        { time: '12:30 PM', title: '☕ Lunch & Recharge Break', priority: 'Low', duration: '60 mins' },
        { time: '01:30 PM', title: 'Frontend UI Implementation', priority: 'Medium', duration: '120 mins' },
        { time: '03:45 PM', title: 'Bug Triage & PR Code Reviews', priority: 'Medium', duration: '45 mins' },
        { time: '04:45 PM', title: 'Daily Wrap-up & Tomorrow Planning', priority: 'Low', duration: '30 mins' },
      ]);
      setIsGenerating(false);
    }, 500);
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl p-6 sm:p-8 bg-gradient-to-r from-[#792821] via-[#42100C] to-stone-950 text-white shadow-xl relative overflow-hidden">
        <div className="relative z-10 max-w-2xl">
          <div className="inline-flex items-center space-x-2 bg-[#E44332]/20 border border-[#E44332]/40 px-3 py-1 rounded-full text-xs font-bold text-red-200 mb-3">
            <span>✨</span>
            <span>TaskFlow AI Productivity Suite</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Accelerate your workflow with AI
          </h2>
          <p className="text-sm text-red-100/80 mt-2 leading-relaxed">
            Break down complex goals into executable tasks, analyze priorities with intelligent recommendations, and optimize your daily schedule in seconds.
          </p>
        </div>

        {/* Feature Tabs */}
        <div className="flex flex-wrap gap-2 mt-6 relative z-10">
          <button
            onClick={() => setActiveFeature('breakdown')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center space-x-2 ${
              activeFeature === 'breakdown'
                ? 'bg-white text-[#E44332] shadow-md font-extrabold'
                : 'bg-white/10 hover:bg-white/20 text-white'
            }`}
          >
            <span>💡</span>
            <span>Goal Task Breakdown</span>
          </button>

          <button
            onClick={() => setActiveFeature('priority')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center space-x-2 ${
              activeFeature === 'priority'
                ? 'bg-white text-[#E44332] shadow-md font-extrabold'
                : 'bg-white/10 hover:bg-white/20 text-white'
            }`}
          >
            <span>🎯</span>
            <span>Priority Recommendation</span>
          </button>

          <button
            onClick={() => setActiveFeature('planner')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center space-x-2 ${
              activeFeature === 'planner'
                ? 'bg-white text-[#E44332] shadow-md font-extrabold'
                : 'bg-white/10 hover:bg-white/20 text-white'
            }`}
          >
            <span>📅</span>
            <span>AI Daily Planner</span>
          </button>
        </div>
      </div>

      {/* Feature Content */}

      {/* 1. Goal Task Breakdown */}
      {activeFeature === 'breakdown' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
          <div>
            <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">
              AI Task Breakdown Generator
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Enter any high-level objective and TaskFlow AI will generate organized tasks ready to add to your workspace.
            </p>
          </div>

          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                placeholder="e.g. Build an e-commerce website with payment integration..."
                value={goalPrompt}
                onChange={(e) => setGoalPrompt(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleBreakdown()}
                className="flex-1 px-4 py-2.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#E44332]"
              />
              <button
                onClick={() => handleBreakdown()}
                disabled={isGenerating || !goalPrompt.trim()}
                className="px-6 py-2.5 bg-[#E44332] hover:bg-[#D33E31] disabled:opacity-50 text-white text-sm font-semibold rounded-xl transition flex items-center justify-center space-x-2 shadow-md shadow-[#E44332]/25 shrink-0"
              >
                <span>{isGenerating ? '⚡ Generating...' : '✨ Generate Tasks'}</span>
              </button>
            </div>

            {/* Quick Suggestions */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-xs text-slate-400 font-medium">Try example:</span>
              {sampleGoals.map((sample, idx) => (
                <button
                  key={idx}
                  onClick={() => {
                    setGoalPrompt(sample);
                    handleBreakdown(sample);
                  }}
                  className="text-[11px] bg-stone-100 dark:bg-slate-800 hover:bg-[#FFF0ED] dark:hover:bg-[#42100C]/40 text-slate-600 dark:text-slate-300 hover:text-[#E44332] dark:hover:text-[#F87171] px-2.5 py-1 rounded-lg border border-stone-200 dark:border-slate-700/60 transition"
                >
                  {sample}
                </button>
              ))}
            </div>
          </div>

          {/* Generated Task List */}
          {generatedTasks.length > 0 && (
            <div className="pt-4 border-t border-stone-100 dark:border-slate-800 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                    Generated Tasks ({generatedTasks.length})
                  </h4>
                  <span className="text-xs text-slate-400">
                    Review tasks and import them directly into your database.
                  </span>
                </div>

                <button
                  onClick={handleAddAll}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-md shadow-emerald-600/20 transition flex items-center space-x-1.5"
                >
                  <span>✓</span>
                  <span>Add All to Workspace</span>
                </button>
              </div>

              {addedSuccess && (
                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center space-x-2">
                  <span>🎉</span>
                  <span>All tasks successfully imported into your TaskFlow workspace!</span>
                </div>
              )}

              <div className="space-y-2.5">
                {generatedTasks.map((t, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 bg-stone-50 dark:bg-slate-800/60 rounded-xl border border-stone-200 dark:border-slate-700/60 flex items-start justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center space-x-2">
                        <span className="text-sm font-bold text-slate-800 dark:text-slate-100">
                          {t.title}
                        </span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          t.priority === 'High' ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300' : 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                        }`}>
                          {t.priority}
                        </span>
                        <span className="text-[10px] text-slate-400 bg-white dark:bg-slate-700 px-2 py-0.5 rounded border border-stone-200 dark:border-slate-600">
                          ⏱ {t.estimatedTime}
                        </span>
                      </div>

                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {t.description}
                      </p>

                      <div className="flex flex-wrap gap-1 pt-1">
                        {t.tags.map((tag, tagIdx) => (
                          <span key={tagIdx} className="text-[10px] text-[#E44332] dark:text-[#F87171] bg-[#FFF0ED] dark:bg-[#42100C]/50 px-1.5 py-0.5 rounded">
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>

                    <button
                      onClick={() => onAddTask(t)}
                      className="text-xs text-[#E44332] dark:text-[#F87171] hover:bg-[#FFF0ED] dark:hover:bg-[#42100C]/50 px-3 py-1.5 rounded-lg border border-[#E44332]/30 font-semibold transition shrink-0"
                    >
                      + Add
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 2. AI Priority Suggestion */}
      {activeFeature === 'priority' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-stone-200 dark:border-slate-800 shadow-sm space-y-6">
          <div>
            <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">
              AI Priority & Urgency Recommendation
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Describe a problem or task and let TaskFlow AI determine the priority level based on business impact.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              placeholder="e.g. Payment gateway returning error 500 during checkout..."
              value={priorityTaskInput}
              onChange={(e) => setPriorityTaskInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAnalyzePriority()}
              className="flex-1 px-4 py-2.5 text-sm bg-slate-50 dark:bg-slate-800 border border-stone-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#E44332]"
            />
            <button
              onClick={handleAnalyzePriority}
              disabled={isGenerating || !priorityTaskInput.trim()}
              className="px-6 py-2.5 bg-[#E44332] hover:bg-[#D33E31] text-white text-sm font-semibold rounded-xl transition shadow-md shadow-[#E44332]/25 shrink-0"
            >
              Analyze
            </button>
          </div>

          {priorityResult && (
            <div className="p-5 rounded-xl bg-stone-50 dark:bg-slate-800/60 border border-stone-200 dark:border-slate-700 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400 uppercase font-semibold tracking-wider">
                  AI Recommendation
                </span>
                <span className={`text-xs font-extrabold px-3 py-1 rounded-full ${
                  priorityResult.priority === 'High'
                    ? 'bg-rose-500 text-white'
                    : priorityResult.priority === 'Medium'
                    ? 'bg-amber-500 text-white'
                    : 'bg-emerald-500 text-white'
                }`}>
                  Priority: {priorityResult.priority.toUpperCase()}
                </span>
              </div>

              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                "{priorityResult.task}"
              </p>

              <div className="p-3 bg-white dark:bg-slate-900 rounded-lg text-xs text-slate-600 dark:text-slate-400 border border-stone-100 dark:border-slate-800">
                <strong>Reason:</strong> {priorityResult.reason}
              </div>

              <div className="flex items-center justify-between pt-2">
                <div className="flex space-x-1">
                  {priorityResult.suggestedTags.map((tag, idx) => (
                    <span key={idx} className="text-[11px] bg-stone-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 px-2 py-0.5 rounded">
                      {tag}
                    </span>
                  ))}
                </div>

                <button
                  onClick={() => onAddTask({
                    title: priorityResult.task,
                    description: priorityResult.reason,
                    priority: priorityResult.priority,
                    tags: priorityResult.suggestedTags,
                    project: 'General'
                  })}
                  className="px-4 py-1.5 bg-[#E44332] text-white text-xs font-bold rounded-lg hover:bg-[#D33E31] transition"
                >
                  + Add to Tasks
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 3. AI Daily Planner */}
      {activeFeature === 'planner' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-stone-200 dark:border-slate-800 shadow-sm space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">
                AI Daily Schedule & Time Planner
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Optimized daily focus blocks tailored for maximum cognitive productivity and deep work.
              </p>
            </div>

            <button
              onClick={handleGeneratePlanner}
              disabled={isGenerating}
              className="px-4 py-2 bg-[#E44332] hover:bg-[#D33E31] text-white text-xs font-bold rounded-xl shadow-md shadow-[#E44332]/25 transition"
            >
              {isGenerating ? 'Generating...' : '⚡ Generate Schedule'}
            </button>
          </div>

          {plannerResult && (
            <div className="space-y-2.5 pt-2">
              {plannerResult.map((item, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl bg-stone-50 dark:bg-slate-800/50 border border-stone-200 dark:border-slate-700/60 flex items-center justify-between"
                >
                  <div className="flex items-center space-x-3">
                    <span className="text-xs font-extrabold text-[#E44332] dark:text-[#F87171] bg-[#FFF0ED] dark:bg-[#42100C]/50 px-2.5 py-1 rounded-lg border border-[#E44332]/30">
                      {item.time}
                    </span>
                    <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                      {item.title}
                    </span>
                  </div>

                  <div className="flex items-center space-x-2">
                    <span className="text-xs text-slate-400 font-medium">
                      ⏱ {item.duration}
                    </span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      item.priority === 'High' ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300' : 'bg-stone-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300'
                    }`}>
                      {item.priority}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default AIAssistant;
