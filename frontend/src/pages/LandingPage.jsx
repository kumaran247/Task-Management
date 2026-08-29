import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTheme } from '../context/ThemeContext';
import Logo from '../components/Logo';
import PieChart from '../components/PieChart';

const LandingPage = () => {
  const { isDark, toggleTheme } = useTheme();
  const [activeMockupTab, setActiveMockupTab] = useState('dashboard');

  const scrollToSection = (id) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const capabilities = [
    {
      title: 'Actionable Priority Matrix',
      desc: 'Categorize your workload into High, Medium, and Low priorities with intelligent deadline indicators and visual status badges.',
      icon: '🔥',
      badge: 'Prioritization',
      bullets: ['High, Medium & Low badges', 'Overdue warning countdowns', 'Filter by project & tag'],
    },
    {
      title: 'Interactive Kanban Board',
      desc: 'Visualize workflows with dynamic drag-and-drop columns from To Do to Completed with instant status updates and sound cues.',
      icon: '📋',
      badge: 'Visual Workflow',
      bullets: ['3-Column Kanban flow', '1-Click quick status shift', 'Real-time sync across devices'],
    },
    {
      title: 'AI Goal & Project Breakdown',
      desc: 'Provide high-level project goals and let our integrated Gemini AI assistant parse them into actionable subtasks with durations and priorities.',
      icon: '✨',
      badge: 'Smart Intelligence',
      bullets: ['Instant task generation', 'Suggested subtasks & tags', 'Automated deep-work scheduling'],
    },
    {
      title: 'Calendar & Monthly Planner',
      desc: 'View all deliverables across interactive month and day grids to prevent bottlenecking and ensure balanced sprint pacing.',
      icon: '📅',
      badge: 'Time Management',
      bullets: ['Interactive calendar grid', 'Deadline clustering indicators', 'Quick date assignment'],
    },
    {
      title: 'Live Velocity Analytics',
      desc: 'Track productivity with clean donut charts, completion velocity percentages, and active workload distribution meters.',
      icon: '📈',
      badge: 'Metrics & Data',
      bullets: ['Completion rate meters', 'Donut distribution charts', 'Project velocity summaries'],
    },
    {
      title: 'Enterprise Security & Speed',
      desc: 'Engineered with JWT token authentication, Bcrypt password hashing, full MongoDB persistence, and dark/light mode themes.',
      icon: '🛡️',
      badge: 'Cloud Architecture',
      bullets: ['Secure JWT auth headers', 'Optimistic UI rendering', 'Sub-100ms response latency'],
    },
  ];

  const workflowSteps = [
    {
      step: '01',
      title: 'Capture & Organize Tasks',
      desc: 'Quickly log tasks with rich details: projects, tags, priority matrices, and target completion deadlines.',
      icon: '📝',
    },
    {
      step: '02',
      title: 'Prioritize & Visualize',
      desc: 'Use Kanban boards and monthly calendar schedules to organize what needs your immediate deep-work attention.',
      icon: '⚡',
    },
    {
      step: '03',
      title: 'AI Assistance & Completion',
      desc: 'Leverage AI task breakdown suggestions, mark milestones as done, and watch your velocity analytics skyrocket.',
      icon: '🚀',
    },
  ];

  return (
    <div className="min-h-screen bg-[#FFFDF9] dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-200">
      {/* 1. Navbar */}
      <nav className="sticky top-0 z-50 bg-[#FFFDF9]/90 dark:bg-slate-900/85 backdrop-blur-md border-b border-stone-200/80 dark:border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* Logo */}
          <button
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex items-center space-x-3 text-left focus:outline-none"
          >
            <Logo size="md" />
            <span className="text-xl font-extrabold tracking-tight bg-gradient-to-r from-[#E44332] via-[#D33E31] to-[#991B1B] dark:from-[#F87171] dark:via-[#EF4444] dark:to-[#FCA5A5] bg-clip-text text-transparent">
              TaskFlow
            </span>
          </button>

          {/* Nav Links */}
          <div className="hidden md:flex items-center space-x-8 text-sm font-semibold text-slate-600 dark:text-slate-300">
            <button
              onClick={() => scrollToSection('features')}
              className="hover:text-[#E44332] dark:hover:text-[#F87171] transition"
            >
              Features
            </button>
            <button
              onClick={() => scrollToSection('how-it-works')}
              className="hover:text-[#E44332] dark:hover:text-[#F87171] transition"
            >
              How It Works
            </button>
            <button
              onClick={() => scrollToSection('workspace')}
              className="hover:text-[#E44332] dark:hover:text-[#F87171] transition"
            >
              Workspace
            </button>
            <button
              onClick={() => scrollToSection('about')}
              className="hover:text-[#E44332] dark:hover:text-[#F87171] transition"
            >
              About
            </button>
          </div>

          {/* Right Action Buttons */}
          <div className="flex items-center space-x-3">
            <button
              onClick={toggleTheme}
              className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-slate-800 transition"
              title="Toggle theme"
            >
              {isDark ? '☀️' : '🌙'}
            </button>

            <Link
              to="/login"
              className="text-sm font-bold text-slate-700 dark:text-slate-200 hover:text-[#E44332] dark:hover:text-[#F87171] px-3 py-2 transition"
            >
              Login
            </Link>

            <Link
              to="/register"
              className="bg-gradient-to-r from-[#E44332] via-[#DC2626] to-[#C53123] hover:from-[#D33E31] hover:to-[#B91C1C] text-white text-xs sm:text-sm font-bold px-4 py-2 rounded-xl shadow-md shadow-[#E44332]/25 transition duration-150 flex items-center space-x-1"
            >
              <span>Get Started</span>
              <span>→</span>
            </Link>
          </div>
        </div>
      </nav>

      {/* 2. Hero Section */}
      <section className="relative min-h-[calc(100vh-4rem)] flex flex-col justify-center items-center py-12 px-4 sm:px-6 lg:px-8 overflow-hidden text-center">
        {/* Ambient Glows */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[350px] bg-gradient-to-tr from-[#E44332]/15 via-amber-500/15 to-orange-500/15 blur-[150px] pointer-events-none rounded-full" />

        <div className="max-w-4xl mx-auto relative z-10 space-y-6">
          {/* Main Headline */}
          <h1 className="text-4xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.1]">
            Turn your tasks into{' '}
            <span className="bg-gradient-to-r from-[#E44332] via-[#DC2626] to-[#C53123] bg-clip-text text-transparent">
              progress.
            </span>
          </h1>

          {/* Subtitle */}
          <p className="text-base sm:text-lg lg:text-xl text-slate-600 dark:text-slate-300 max-w-2xl mx-auto leading-relaxed">
            Organize projects, prioritize critical deliverables, and stay ahead of every deadline with an AI-assisted productivity workspace.
          </p>

          {/* Action Buttons */}
          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              to="/register"
              className="w-full sm:w-auto px-8 py-3.5 bg-gradient-to-r from-[#E44332] via-[#DC2626] to-[#C53123] hover:from-[#D33E31] hover:to-[#B91C1C] active:scale-95 text-white font-bold text-sm rounded-xl shadow-lg shadow-[#E44332]/30 transition flex items-center justify-center space-x-2"
            >
              <span>Get Started Free</span>
              <span>→</span>
            </Link>

            <button
              onClick={() => scrollToSection('workspace')}
              className="w-full sm:w-auto px-8 py-3.5 bg-white dark:bg-slate-800 hover:bg-stone-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 border border-stone-200 dark:border-slate-700 font-bold text-sm rounded-xl shadow-sm transition flex items-center justify-center space-x-2"
            >
              <span>Explore Demo Workspace</span>
            </button>
          </div>

          {/* Trust Highlights */}
          <div className="pt-4 flex flex-wrap items-center justify-center gap-6 text-xs text-slate-500 dark:text-slate-400 font-semibold">
            <span className="flex items-center space-x-1.5">
              <span>⚡</span>
              <span>10x Faster Workflow</span>
            </span>
            <span>•</span>
            <span className="flex items-center space-x-1.5">
              <span>🤖</span>
              <span>AI Goal Breakdown</span>
            </span>
            <span>•</span>
            <span className="flex items-center space-x-1.5">
              <span>🔒</span>
              <span>JWT & Bcrypt Security</span>
            </span>
          </div>

          {/* Scroll Down Trigger */}
          <div className="pt-4">
            <button
              onClick={() => scrollToSection('what-is-taskflow')}
              className="text-slate-400 hover:text-[#E44332] dark:hover:text-[#F87171] text-xs font-semibold flex items-center space-x-1 mx-auto transition"
            >
              <span>Explore TaskFlow capabilities</span>
              <span>↓</span>
            </button>
          </div>
        </div>
      </section>

      {/* 3. Section: What is TaskFlow & What Can It Do? */}
      <section id="what-is-taskflow" className="py-20 sm:py-28 bg-white dark:bg-slate-900 border-y border-stone-200 dark:border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-16 space-y-3">
            <span className="text-xs font-bold uppercase tracking-wider text-[#E44332] dark:text-[#F87171]">
              Complete Productivity Suite
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white">
              What is TaskFlow & What Can It Do?
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
              TaskFlow transforms chaotic to-do lists into a unified, actionable execution engine designed for high-performing developers, students, and agile teams.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Pillar 1 */}
            <div className="bg-[#FFFDF9] dark:bg-slate-800/40 rounded-2xl p-7 border border-stone-200 dark:border-slate-800 hover:border-[#E44332]/50 transition space-y-4">
              <div className="w-12 h-12 rounded-xl bg-[#E44332]/10 text-2xl flex items-center justify-center">
                🎯
              </div>
              <h3 className="text-xl font-bold text-slate-800 dark:text-slate-100">
                1. Intelligent Task Architecture
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Beyond basic checkboxes. Every task in TaskFlow carries rich structured metadata: Priority matrices (High/Med/Low), custom project grouping, overdue deadline warnings, estimated time durations, and custom categorization tags.
              </p>
              <div className="pt-2 text-xs font-semibold text-[#E44332] dark:text-[#F87171] flex items-center space-x-1">
                <span>✓ Structured metadata & tags</span>
              </div>
            </div>

            {/* Pillar 2 */}
            <div className="bg-[#FFFDF9] dark:bg-slate-800/40 rounded-2xl p-7 border border-stone-200 dark:border-slate-800 hover:border-amber-500/50 transition space-y-4">
              <div className="w-12 h-12 rounded-xl bg-amber-500/10 text-2xl flex items-center justify-center">
                🤖
              </div>
              <h3 className="text-xl font-bold text-slate-800 dark:text-slate-100">
                2. AI-Powered Execution Engine
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Never get stuck with a blank board. The built-in TaskFlow AI Studio analyzes your project goals, generates actionable step-by-step deliverables, recommends optimal priorities, and constructs daily deep-work schedules in seconds.
              </p>
              <div className="pt-2 text-xs font-semibold text-amber-600 dark:text-amber-400 flex items-center space-x-1">
                <span>✓ 1-Click Goal Breakdown</span>
              </div>
            </div>

            {/* Pillar 3 */}
            <div className="bg-[#FFFDF9] dark:bg-slate-800/40 rounded-2xl p-7 border border-stone-200 dark:border-slate-800 hover:border-emerald-500/50 transition space-y-4">
              <div className="w-12 h-12 rounded-xl bg-emerald-500/10 text-2xl flex items-center justify-center">
                📊
              </div>
              <h3 className="text-xl font-bold text-slate-800 dark:text-slate-100">
                3. Multi-Perspective Views
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                View your work the way your brain thinks. Seamlessly switch between the Interactive Kanban Board, Month-at-a-glance Calendar Grid, Project Progress Percentage Meters, and Deep Velocity Analytics dashboards.
              </p>
              <div className="pt-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center space-x-1">
                <span>✓ Kanban, Calendar & Analytics</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Section: How It Works */}
      <section id="how-it-works" className="py-20 sm:py-28 bg-[#FFFDF9] dark:bg-slate-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-16 space-y-3">
            <span className="text-xs font-bold uppercase tracking-wider text-[#E44332] dark:text-[#F87171]">
              Simple 3-Step Process
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white">
              How TaskFlow Accelerates Your Work
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
              From raw project ideas to 100% completed deliverables in a structured, frictionless flow.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 relative">
            {workflowSteps.map((ws, idx) => (
              <div
                key={idx}
                className="bg-white dark:bg-slate-900 rounded-2xl p-8 border border-stone-200 dark:border-slate-800 shadow-sm relative space-y-4"
              >
                <div className="flex items-center justify-between">
                  <span className="text-2xl">{ws.icon}</span>
                  <span className="text-3xl font-extrabold text-[#E44332]/20 dark:text-[#F87171]/20 font-mono">
                    {ws.step}
                  </span>
                </div>
                <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100">
                  {ws.title}
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                  {ws.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Dedicated Workspace Preview Showcase Section */}
      <section id="workspace" className="py-20 sm:py-24 bg-stone-100/60 dark:bg-slate-900/60 border-t border-stone-200 dark:border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="max-w-3xl mx-auto mb-12 space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#E44332] dark:text-[#F87171]">
              Interactive Workspace
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white">
              Designed for focus, speed, and clarity
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              A comprehensive productivity suite with live counters, task lists, and intelligent categorization.
            </p>
          </div>

          {/* Interactive Mockup Container */}
          <div className="relative mx-auto max-w-5xl rounded-2xl p-2 sm:p-3 bg-gradient-to-b from-stone-200/80 to-stone-300/40 dark:from-slate-800/80 dark:to-slate-900/40 border border-stone-300/60 dark:border-slate-700/60 shadow-2xl shadow-red-950/5">
            <div className="rounded-xl overflow-hidden bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 text-left shadow-inner">
              {/* Header Bar */}
              <div className="h-10 px-4 bg-stone-100 dark:bg-slate-800/80 border-b border-stone-200 dark:border-slate-700/80 flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <div className="w-3 h-3 rounded-full bg-rose-400" />
                  <div className="w-3 h-3 rounded-full bg-amber-400" />
                  <div className="w-3 h-3 rounded-full bg-emerald-400" />
                  <span className="text-[11px] text-slate-400 font-mono ml-2">taskflow.app/workspace</span>
                </div>
                <div className="flex items-center space-x-3 text-xs text-slate-400">
                  <span>🔔 2 Notifications</span>
                  <span>👤 Demo User</span>
                </div>
              </div>

              {/* Body */}
              <div className="grid grid-cols-1 md:grid-cols-4 min-h-[380px]">
                {/* Mockup Sidebar */}
                <div className="hidden md:block p-4 border-r border-stone-200 dark:border-slate-800 bg-[#FFFDF9]/60 dark:bg-slate-900/50 space-y-3 text-xs">
                  <div className="font-extrabold text-[#E44332] flex items-center space-x-2">
                    <Logo size="xs" />
                    <span>TaskFlow</span>
                  </div>
                  <div className="space-y-1 pt-2">
                    <button
                      onClick={() => setActiveMockupTab('dashboard')}
                      className={`w-full text-left px-2.5 py-1.5 rounded-lg font-bold transition ${
                        activeMockupTab === 'dashboard' ? 'bg-[#E44332] text-white shadow-sm' : 'text-slate-600 dark:text-slate-400 hover:bg-stone-200 dark:hover:bg-slate-800'
                      }`}
                    >
                      🏠 Dashboard
                    </button>
                    <button
                      onClick={() => setActiveMockupTab('kanban')}
                      className={`w-full text-left px-2.5 py-1.5 rounded-lg font-bold transition ${
                        activeMockupTab === 'kanban' ? 'bg-[#E44332] text-white shadow-sm' : 'text-slate-600 dark:text-slate-400 hover:bg-stone-200 dark:hover:bg-slate-800'
                      }`}
                    >
                      📌 Kanban Board
                    </button>
                    <button
                      onClick={() => setActiveMockupTab('projects')}
                      className={`w-full text-left px-2.5 py-1.5 rounded-lg font-bold transition ${
                        activeMockupTab === 'projects' ? 'bg-[#E44332] text-white shadow-sm' : 'text-slate-600 dark:text-slate-400 hover:bg-stone-200 dark:hover:bg-slate-800'
                      }`}
                    >
                      📁 Projects (4)
                    </button>
                    <button
                      onClick={() => setActiveMockupTab('analytics')}
                      className={`w-full text-left px-2.5 py-1.5 rounded-lg font-bold transition ${
                        activeMockupTab === 'analytics' ? 'bg-[#E44332] text-white shadow-sm' : 'text-slate-600 dark:text-slate-400 hover:bg-stone-200 dark:hover:bg-slate-800'
                      }`}
                    >
                      📊 Analytics
                    </button>
                  </div>
                </div>

                {/* Mockup Main Panel */}
                <div className="col-span-3 p-5 sm:p-6 space-y-4">
                  {activeMockupTab === 'dashboard' && (
                    <div className="space-y-4 animate-in fade-in duration-150">
                      <div>
                        <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100">
                          Good morning, Alex 👋
                        </h3>
                        <p className="text-xs text-slate-400">Here is what is happening across your workspace today.</p>
                      </div>

                      <div className="grid grid-cols-4 gap-2 sm:gap-3">
                        <div className="p-3 bg-stone-50 dark:bg-slate-800 rounded-xl border border-stone-200 dark:border-slate-700">
                          <span className="text-[10px] text-slate-400 uppercase font-semibold">Total</span>
                          <div className="text-lg font-extrabold text-slate-800 dark:text-slate-100">24</div>
                        </div>
                        <div className="p-3 bg-stone-50 dark:bg-slate-800 rounded-xl border border-stone-200 dark:border-slate-700">
                          <span className="text-[10px] text-slate-400 uppercase font-semibold">Pending</span>
                          <div className="text-lg font-extrabold text-amber-500">8</div>
                        </div>
                        <div className="p-3 bg-stone-50 dark:bg-slate-800 rounded-xl border border-stone-200 dark:border-slate-700">
                          <span className="text-[10px] text-slate-400 uppercase font-semibold">In Progress</span>
                          <div className="text-lg font-extrabold text-[#E44332]">4</div>
                        </div>
                        <div className="p-3 bg-stone-50 dark:bg-slate-800 rounded-xl border border-stone-200 dark:border-slate-700">
                          <span className="text-[10px] text-slate-400 uppercase font-semibold">Done</span>
                          <div className="text-lg font-extrabold text-emerald-500">12</div>
                        </div>
                      </div>

                      <div className="space-y-2 pt-1">
                        <div className="p-3 rounded-xl bg-stone-50 dark:bg-slate-800/80 border border-stone-200 dark:border-slate-700 flex items-center justify-between text-xs">
                          <div className="flex items-center space-x-2">
                            <span className="text-emerald-500 font-bold">✓</span>
                            <span className="font-semibold text-slate-800 dark:text-slate-200">Complete project documentation</span>
                          </div>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300">High Priority</span>
                        </div>
                        <div className="p-3 rounded-xl bg-stone-50 dark:bg-slate-800/80 border border-stone-200 dark:border-slate-700 flex items-center justify-between text-xs">
                          <div className="flex items-center space-x-2">
                            <span className="text-[#E44332] font-bold">⚡</span>
                            <span className="font-semibold text-slate-800 dark:text-slate-200">Interactive Kanban drag-and-drop</span>
                          </div>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300">Medium</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {activeMockupTab === 'kanban' && (
                    <div className="space-y-3 animate-in fade-in duration-150">
                      <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">Kanban Board Preview</h4>
                      <div className="grid grid-cols-3 gap-3 text-xs">
                        <div className="p-3 bg-amber-500/5 border border-amber-500/20 rounded-xl space-y-2">
                          <span className="font-bold text-amber-600 block">⏳ To Do (2)</span>
                          <div className="p-2 bg-white dark:bg-slate-800 rounded-lg shadow-sm">Setup MongoDB indexes</div>
                        </div>
                        <div className="p-3 bg-[#E44332]/5 border border-[#E44332]/20 rounded-xl space-y-2">
                          <span className="font-bold text-[#E44332] block">⚡ In Progress (1)</span>
                          <div className="p-2 bg-white dark:bg-slate-800 rounded-lg shadow-sm">Landing Page Redesign</div>
                        </div>
                        <div className="p-3 bg-emerald-500/5 border border-emerald-500/20 rounded-xl space-y-2">
                          <span className="font-bold text-emerald-600 block">✅ Completed (3)</span>
                          <div className="p-2 bg-white dark:bg-slate-800 rounded-lg shadow-sm">JWT Authentication</div>
                        </div>
                      </div>
                    </div>
                  )}

                  {activeMockupTab === 'projects' && (
                    <div className="space-y-3 animate-in fade-in duration-150">
                      <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">Active Projects & Velocity</h4>
                      <div className="space-y-2 text-xs">
                        <div className="p-3 bg-stone-50 dark:bg-slate-800 rounded-xl space-y-1.5">
                          <div className="flex justify-between font-bold">
                            <span>🚀 Website Redesign</span>
                            <span className="text-[#E44332]">80% Done</span>
                          </div>
                          <div className="w-full bg-stone-200 dark:bg-slate-700 h-2 rounded-full overflow-hidden">
                            <div className="bg-[#E44332] h-full rounded-full" style={{ width: '80%' }}></div>
                          </div>
                        </div>
                        <div className="p-3 bg-stone-50 dark:bg-slate-800 rounded-xl space-y-1.5">
                          <div className="flex justify-between font-bold">
                            <span>📱 Mobile App API</span>
                            <span className="text-emerald-600">65% Done</span>
                          </div>
                          <div className="w-full bg-stone-200 dark:bg-slate-700 h-2 rounded-full overflow-hidden">
                            <div className="bg-emerald-500 h-full rounded-full" style={{ width: '65%' }}></div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {activeMockupTab === 'analytics' && (
                    <div className="space-y-3 animate-in fade-in duration-150">
                      <div className="flex items-center justify-between">
                        <div>
                          <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">Task Allocation & Velocity</h4>
                          <p className="text-[11px] text-slate-400">Interactive live pie & donut distribution</p>
                        </div>
                        <span className="text-[10px] font-extrabold px-2.5 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300">
                          92% Peak Velocity
                        </span>
                      </div>

                      <div className="bg-stone-50 dark:bg-slate-800/50 p-4 rounded-xl border border-stone-200/60 dark:border-slate-700/50">
                        <PieChart
                          data={[
                            { label: 'Completed', value: 12, color: '#10B981', gradient: ['#34D399', '#059669'] },
                            { label: 'In Progress', value: 4, color: '#E44332', gradient: ['#F87168', '#DC2626'] },
                            { label: 'Pending', value: 8, color: '#F59E0B', gradient: ['#FBBF24', '#D97706'] },
                          ]}
                          size={145}
                          donut={true}
                          innerRadiusRatio={0.60}
                          centerLabel="24 Total"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Section: Features Grid */}
      <section id="features" className="py-20 sm:py-28 bg-white dark:bg-slate-900 border-y border-stone-200 dark:border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-16 space-y-3">
            <span className="text-xs font-bold uppercase tracking-wider text-[#E44332] dark:text-[#F87171]">
              Powerful Capabilities
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white">
              Everything you need to execute with speed
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
              Crafted specifically to eliminate cognitive overload and keep your attention on what delivers results.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {capabilities.map((cap, idx) => (
              <div
                key={idx}
                className="bg-[#FFFDF9] dark:bg-slate-800/50 rounded-2xl p-7 border border-stone-200/80 dark:border-slate-700/60 hover:border-[#E44332]/50 dark:hover:border-[#E44332]/50 transition duration-200 space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="w-12 h-12 rounded-xl bg-[#E44332]/10 text-2xl flex items-center justify-center">
                      {cap.icon}
                    </div>
                    <span className="text-[10px] font-extrabold uppercase px-2.5 py-1 rounded-full bg-red-100 dark:bg-red-950/60 text-[#E44332] dark:text-red-300">
                      {cap.badge}
                    </span>
                  </div>

                  <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100">
                    {cap.title}
                  </h3>

                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                    {cap.desc}
                  </p>
                </div>

                <div className="pt-3 border-t border-stone-200/60 dark:border-slate-700/50 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                  {cap.bullets.map((b, bIdx) => (
                    <div key={bIdx} className="flex items-center space-x-2">
                      <span className="text-emerald-500 font-bold text-xs">✓</span>
                      <span>{b}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. Section: About TaskFlow */}
      <section id="about" className="py-20 sm:py-28 bg-[#FFFDF9] dark:bg-slate-950">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="text-center max-w-3xl mx-auto space-y-3">
            <span className="text-xs font-bold uppercase tracking-wider text-[#E44332] dark:text-[#F87171]">
              Behind TaskFlow
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white">
              About TaskFlow & Our Engineering Philosophy
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
              Built to replace bloated, sluggish project trackers with a lightweight, state-of-the-art developer platform.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-stretch">
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-8 border border-stone-200 dark:border-slate-800 space-y-4">
              <h3 className="text-xl font-bold text-slate-800 dark:text-slate-100 flex items-center space-x-2">
                <span>🎯</span>
                <span>Our Core Mission</span>
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Most task management platforms are either too simple to be useful or so bloated with complex corporate enterprise features that they slow you down. TaskFlow hits the sweet spot: instantaneous performance, intuitive visual navigation, and intelligent AI assistance that works for you without getting in the way.
              </p>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Whether you are managing personal software sprints, freelance contracts, or university projects, TaskFlow keeps your objectives organized and front-and-center.
              </p>
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-2xl p-8 border border-stone-200 dark:border-slate-800 space-y-4">
              <h3 className="text-xl font-bold text-slate-800 dark:text-slate-100 flex items-center space-x-2">
                <span>⚙️</span>
                <span>Modern Technology Stack</span>
              </h3>
              <div className="space-y-3 text-xs sm:text-sm">
                <div className="flex items-start space-x-3">
                  <span className="font-bold text-[#E44332] text-sm">⚛️</span>
                  <div>
                    <strong className="text-slate-800 dark:text-slate-200">React & Tailwind CSS:</strong>
                    <span className="text-slate-500 dark:text-slate-400 ml-1">Responsive, componentized interface with instant Dark and Light mode toggling.</span>
                  </div>
                </div>

                <div className="flex items-start space-x-3">
                  <span className="font-bold text-emerald-600 text-sm">🟢</span>
                  <div>
                    <strong className="text-slate-800 dark:text-slate-200">Node.js & Express API:</strong>
                    <span className="text-slate-500 dark:text-slate-400 ml-1">High-throughput REST API with JWT security and real-time activity auditing.</span>
                  </div>
                </div>

                <div className="flex items-start space-x-3">
                  <span className="font-bold text-amber-600 text-sm">🍃</span>
                  <div>
                    <strong className="text-slate-800 dark:text-slate-200">MongoDB Database:</strong>
                    <span className="text-slate-500 dark:text-slate-400 ml-1">Scalable NoSQL schema with fast indexing for project grouping, tags, and comment threads.</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 8. Bottom CTA Banner - Warm Crimson to Midnight */}
      <section className="py-16 bg-gradient-to-r from-[#792821] via-[#42100C] to-stone-950 text-white relative overflow-hidden">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6 relative z-10">
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            Ready to supercharge your workflow?
          </h2>
          <p className="text-sm sm:text-base text-red-100/80 max-w-xl mx-auto">
            Experience TaskFlow today and take full control over your projects, milestones, and daily deadlines.
          </p>
          <div className="pt-2">
            <Link
              to="/register"
              className="inline-block px-8 py-3.5 bg-[#E44332] hover:bg-[#D33E31] active:scale-95 text-white font-bold text-sm rounded-xl shadow-lg shadow-[#E44332]/30 transition"
            >
              Start for Free →
            </Link>
          </div>
        </div>
      </section>

      {/* 9. Footer */}
      <footer className="py-12 bg-white dark:bg-slate-950 border-t border-stone-200 dark:border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col items-center justify-center text-center space-y-6">
          {/* Row 1: Brand & Logo */}
          <div className="flex flex-col items-center space-y-2">
            <div className="flex items-center space-x-2.5">
              <Logo size="sm" />
              <span className="font-extrabold text-slate-800 dark:text-slate-200 text-lg tracking-tight">TaskFlow</span>
            </div>
            <p className="text-xs text-slate-400">Plan. Prioritize. Progress.</p>
          </div>

          {/* Row 2: Navigation Links */}
          <div className="flex flex-wrap items-center justify-center gap-6 text-xs text-slate-500 dark:text-slate-400 font-medium">
            <button onClick={() => scrollToSection('features')} className="hover:text-[#E44332] dark:hover:text-[#F87171] hover:underline transition">Features</button>
            <button onClick={() => scrollToSection('how-it-works')} className="hover:text-[#E44332] dark:hover:text-[#F87171] hover:underline transition">How It Works</button>
            <button onClick={() => scrollToSection('workspace')} className="hover:text-[#E44332] dark:hover:text-[#F87171] hover:underline transition">Workspace</button>
            <button onClick={() => scrollToSection('about')} className="hover:text-[#E44332] dark:hover:text-[#F87171] hover:underline transition">About</button>
            <Link to="/login" className="hover:text-[#E44332] dark:hover:text-[#F87171] hover:underline transition">Login</Link>
            <Link to="/register" className="hover:text-[#E44332] dark:hover:text-[#F87171] hover:underline transition">Register</Link>
          </div>

          {/* Row 3: Copyright */}
          <div className="text-xs text-slate-400">
            © 2026 TaskFlow. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
