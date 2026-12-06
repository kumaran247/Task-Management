/**
 * Centralized, deterministic Productivity Analytics calculation engine.
 * All KPIs, charts, trends, project breakdowns, workload alerts, and insights
 * derive strictly from real task records inside the active workspace.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

export const DATE_RANGE_PRESETS = [
  { id: 'today', label: 'Today' },
  { id: '7d', label: 'Last 7 Days' },
  { id: '30d', label: 'Last 30 Days' },
  { id: '90d', label: 'Last 90 Days' },
  { id: 'this_month', label: 'This Month' },
  { id: 'last_month', label: 'Last Month' },
  { id: 'custom', label: 'Custom Range' },
  { id: 'all', label: 'All Time' },
];

export const round1 = (num) => {
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 10) / 10;
};

export const formatPercent = (num) => {
  const rounded = round1(num);
  return Number.isInteger(rounded) ? `${rounded}%` : `${rounded.toFixed(1)}%`;
};

export const formatDurationHours = (hours) => {
  if (hours === null || hours === undefined || !Number.isFinite(hours)) return '—';
  if (hours < 1) {
    const mins = Math.max(1, Math.round(hours * 60));
    return `${mins}m`;
  }
  if (hours < 24) {
    return `${round1(hours)}h`;
  }
  return `${round1(hours / 24)}d`;
};

export const parseTimestamp = (value) => {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value?.toDate === 'function') {
    const d = value.toDate();
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof value === 'number') {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      const [y, m, day] = trimmed.split('-').map(Number);
      return new Date(y, m - 1, day, 12, 0, 0, 0);
    }
    const d = new Date(trimmed);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
};

export const formatDateKeyFromDate = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const toLocalDateKey = (value) => {
  if (!value) return null;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      return trimmed;
    }
    if (/^\d{4}-\d{2}-\d{2}T00:00:00(?:\.000)?Z$/i.test(trimmed)) {
      return trimmed.slice(0, 10);
    }
  }
  const parsed = parseTimestamp(value);
  if (!parsed) return null;
  return formatDateKeyFromDate(parsed);
};

export const fromLocalDateKey = (key, endOfDay = false) => {
  if (!key || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return null;
  const [y, m, d] = key.split('-').map(Number);
  return endOfDay
    ? new Date(y, m - 1, d, 23, 59, 59, 999)
    : new Date(y, m - 1, d, 0, 0, 0, 0);
};

export const startOfLocalDay = (date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);

export const endOfLocalDay = (date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999);

export const addDays = (date, days) => {
  const copy = new Date(date.getTime());
  copy.setDate(copy.getDate() + days);
  return copy;
};

export const enumerateLocalDateKeys = (startDate, endDate) => {
  const keys = [];
  let cursor = startOfLocalDay(startDate);
  const limit = startOfLocalDay(endDate);
  let guard = 0;
  while (cursor.getTime() <= limit.getTime() && guard < 1500) {
    keys.push(formatDateKeyFromDate(cursor));
    cursor = addDays(cursor, 1);
    guard += 1;
  }
  return keys;
};

export const formatShortDate = (dateOrKey) => {
  const d = typeof dateOrKey === 'string' ? fromLocalDateKey(dateOrKey) : dateOrKey;
  if (!d) return '';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

/**
 * Filter out deleted/archived tasks and strictly enforce workspace isolation.
 */
export const filterEligibleTasks = (tasks = [], activeWorkspaceId = null) => {
  if (!Array.isArray(tasks)) return [];
  return tasks.filter((task) => {
    if (!task || typeof task !== 'object') return false;
    if (task.deleted === true || task.isDeleted === true || task.archived === true) return false;
    if (activeWorkspaceId && task.workspaceId && task.workspaceId !== activeWorkspaceId) {
      return false;
    }
    return true;
  });
};

export const normalizeStatus = (status) => {
  if (status === 'Completed' || status === 'In Progress' || status === 'Pending') {
    return status;
  }
  return 'Pending';
};

export const normalizePriority = (priority) => {
  if (priority === 'High' || priority === 'Medium' || priority === 'Low') {
    return priority;
  }
  return 'Medium';
};

/**
 * Resolve completion timestamp for a Completed task without confusing creation with completion.
 * Priority:
 *  1) Explicit task.completedAt
 *  2) Latest status-transition activity log to "Completed"
 *  3) Legacy fallback to task.updatedAt (tracked as fallback for transparency)
 */
export const resolveCompletedAt = (task) => {
  if (!task || normalizeStatus(task.status) !== 'Completed') {
    return { date: null, source: null };
  }

  const explicit = parseTimestamp(task.completedAt);
  if (explicit) {
    return { date: explicit, source: 'completedAt' };
  }

  if (Array.isArray(task.activities) && task.activities.length > 0) {
    for (let i = task.activities.length - 1; i >= 0; i -= 1) {
      const act = task.activities[i];
      const text = String(act?.text || '');
      if (/\bto\s+completed\b|\bcreated\s+as\s+completed\b/i.test(text)) {
        const actDate = parseTimestamp(act?.createdAt);
        if (actDate) {
          return { date: actDate, source: 'activity' };
        }
      }
    }
  }

  const fallback = parseTimestamp(task.updatedAt) || parseTimestamp(task.createdAt);
  if (fallback) {
    return { date: fallback, source: 'updatedAt_fallback' };
  }

  return { date: null, source: null };
};

/**
 * Resolve date boundaries for the active preset and its equivalent previous comparison window.
 */
export const getDateRangeBounds = (
  preset = '30d',
  customStartKey = '',
  customEndKey = '',
  eligibleTasks = [],
  now = new Date()
) => {
  const todayStart = startOfLocalDay(now);
  const todayEnd = endOfLocalDay(now);

  let start = addDays(todayStart, -29);
  let end = todayEnd;
  let label = 'Last 30 Days';
  let prevStart = null;
  let prevEnd = null;
  let hasComparisonWindow = true;

  if (preset === 'today') {
    start = todayStart;
    end = todayEnd;
    label = 'Today';
    prevStart = addDays(todayStart, -1);
    prevEnd = endOfLocalDay(prevStart);
  } else if (preset === '7d') {
    start = addDays(todayStart, -6);
    end = todayEnd;
    label = 'Last 7 Days';
    prevEnd = new Date(start.getTime() - 1);
    prevStart = startOfLocalDay(addDays(start, -7));
  } else if (preset === '30d') {
    start = addDays(todayStart, -29);
    end = todayEnd;
    label = 'Last 30 Days';
    prevEnd = new Date(start.getTime() - 1);
    prevStart = startOfLocalDay(addDays(start, -30));
  } else if (preset === '90d') {
    start = addDays(todayStart, -89);
    end = todayEnd;
    label = 'Last 90 Days';
    prevEnd = new Date(start.getTime() - 1);
    prevStart = startOfLocalDay(addDays(start, -90));
  } else if (preset === 'this_month') {
    start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    end = todayEnd;
    label = 'This Month';
    const prevMonthEndDate = new Date(now.getFullYear(), now.getMonth(), 0);
    prevStart = new Date(prevMonthEndDate.getFullYear(), prevMonthEndDate.getMonth(), 1, 0, 0, 0, 0);
    const sameDayLastMonth = Math.min(now.getDate(), prevMonthEndDate.getDate());
    prevEnd = new Date(
      prevMonthEndDate.getFullYear(),
      prevMonthEndDate.getMonth(),
      sameDayLastMonth,
      23,
      59,
      59,
      999
    );
  } else if (preset === 'last_month') {
    const prevMonthEndDate = new Date(now.getFullYear(), now.getMonth(), 0);
    start = new Date(prevMonthEndDate.getFullYear(), prevMonthEndDate.getMonth(), 1, 0, 0, 0, 0);
    end = endOfLocalDay(prevMonthEndDate);
    label = start.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    const twoMonthsAgoEnd = new Date(start.getFullYear(), start.getMonth(), 0);
    prevStart = new Date(twoMonthsAgoEnd.getFullYear(), twoMonthsAgoEnd.getMonth(), 1, 0, 0, 0, 0);
    prevEnd = endOfLocalDay(twoMonthsAgoEnd);
  } else if (preset === 'custom') {
    const parsedStart = fromLocalDateKey(customStartKey, false) || addDays(todayStart, -29);
    const parsedEnd = fromLocalDateKey(customEndKey, true) || todayEnd;
    if (parsedStart.getTime() <= parsedEnd.getTime()) {
      start = parsedStart;
      end = parsedEnd;
    } else {
      start = startOfLocalDay(parsedEnd);
      end = endOfLocalDay(parsedStart);
    }
    const spanDays = Math.max(
      1,
      Math.round((startOfLocalDay(end).getTime() - startOfLocalDay(start).getTime()) / DAY_MS) + 1
    );
    prevEnd = new Date(start.getTime() - 1);
    prevStart = startOfLocalDay(addDays(start, -spanDays));
    label = `${formatShortDate(start)} – ${formatShortDate(end)}`;
  } else if (preset === 'all') {
    hasComparisonWindow = false;
    label = 'All Time';
    let earliest = addDays(todayStart, -29);
    eligibleTasks.forEach((t) => {
      const c = parseTimestamp(t.createdAt);
      if (c && c.getTime() < earliest.getTime()) {
        earliest = startOfLocalDay(c);
      }
    });
    start = earliest;
    end = todayEnd;
  }

  const dayCount = Math.max(
    1,
    Math.round((startOfLocalDay(end).getTime() - startOfLocalDay(start).getTime()) / DAY_MS) + 1
  );

  const recommendedGroupBy = dayCount <= 21 ? 'daily' : dayCount <= 120 ? 'weekly' : 'monthly';

  return {
    preset,
    label,
    start,
    end,
    startKey: formatDateKeyFromDate(start),
    endKey: formatDateKeyFromDate(end),
    prevStart,
    prevEnd,
    prevStartKey: prevStart ? formatDateKeyFromDate(prevStart) : null,
    prevEndKey: prevEnd ? formatDateKeyFromDate(prevEnd) : null,
    hasComparisonWindow,
    dayCount,
    recommendedGroupBy,
  };
};

const inRange = (date, start, end) => {
  if (!date || !start || !end) return false;
  const ts = date.getTime();
  return ts >= start.getTime() && ts <= end.getTime();
};

const isTaskInCohort = (task, start, end, isAllTime = false) => {
  if (isAllTime) return true;
  const created = parseTimestamp(task.createdAt);
  if (inRange(created, start, end)) return true;
  const { date: completedDate } = resolveCompletedAt(task);
  if (inRange(completedDate, start, end)) return true;
  return false;
};

const computePeriodStats = (eligibleTasks, start, end, todayKey, isAllTime = false) => {
  const cohort = eligibleTasks.filter((t) => isTaskInCohort(t, start, end, isAllTime));
  const total = cohort.length;
  const completedTasks = cohort.filter((t) => normalizeStatus(t.status) === 'Completed');
  const completed = completedTasks.length;
  const inProgress = cohort.filter((t) => normalizeStatus(t.status) === 'In Progress').length;
  const pending = cohort.filter((t) => normalizeStatus(t.status) === 'Pending').length;
  const overdue = cohort.filter((t) => {
    if (normalizeStatus(t.status) === 'Completed') return false;
    const dueKey = toLocalDateKey(t.dueDate);
    return Boolean(dueKey && dueKey < todayKey);
  }).length;

  const completionRate = total > 0 ? round1((completed / total) * 100) : 0;

  // Completion durations only for tasks whose completion occurred in [start, end]
  let durationSumHours = 0;
  let durationCount = 0;
  let completedInPeriodCount = 0;
  let fallbackCompletionCount = 0;

  eligibleTasks.forEach((t) => {
    const { date: completedDate, source } = resolveCompletedAt(t);
    if (!completedDate) return;
    if (isAllTime || inRange(completedDate, start, end)) {
      completedInPeriodCount += 1;
      if (source === 'updatedAt_fallback') fallbackCompletionCount += 1;
      const created = parseTimestamp(t.createdAt);
      if (created && completedDate.getTime() >= created.getTime()) {
        durationSumHours += (completedDate.getTime() - created.getTime()) / (1000 * 60 * 60);
        durationCount += 1;
      }
    }
  });

  const avgCompletionHours = durationCount > 0 ? durationSumHours / durationCount : null;

  // Active days inside [start, end]
  const activeDaySet = new Set();
  const completionDaySet = new Set();
  eligibleTasks.forEach((t) => {
    const created = parseTimestamp(t.createdAt);
    if (inRange(created, start, end)) {
      activeDaySet.add(formatDateKeyFromDate(created));
    }
    const updated = parseTimestamp(t.updatedAt);
    if (inRange(updated, start, end)) {
      activeDaySet.add(formatDateKeyFromDate(updated));
    }
    const { date: comp } = resolveCompletedAt(t);
    if (inRange(comp, start, end)) {
      const k = formatDateKeyFromDate(comp);
      activeDaySet.add(k);
      completionDaySet.add(k);
    }
    if (Array.isArray(t.activities)) {
      t.activities.forEach((act) => {
        const ad = parseTimestamp(act?.createdAt);
        if (inRange(ad, start, end)) {
          activeDaySet.add(formatDateKeyFromDate(ad));
        }
      });
    }
  });

  return {
    cohort,
    total,
    completed,
    inProgress,
    pending,
    overdue,
    completionRate,
    avgCompletionHours,
    avgCompletionSampleCount: durationCount,
    completedInPeriodCount,
    fallbackCompletionCount,
    activeDays: activeDaySet.size,
    activeDaySet,
    completionDays: completionDaySet.size,
    completionDaySet,
  };
};

const computeDelta = (currentVal, prevVal, hasPriorData, options = {}) => {
  const { mode = 'percent', higherIsBetter = true, unit = '' } = options;
  if (!hasPriorData || currentVal === null || prevVal === null) {
    return { available: false, label: 'No prior data', direction: 'neutral', isPositiveOutcome: null };
  }

  const diff = currentVal - prevVal;
  if (Math.abs(diff) < 0.05) {
    return { available: true, label: 'No change', direction: 'flat', isPositiveOutcome: true, diff: 0 };
  }

  const sign = diff > 0 ? '+' : '';
  let label = '';
  if (mode === 'pp') {
    label = `${sign}${round1(diff)} pp`;
  } else if (mode === 'hours') {
    const absH = Math.abs(diff);
    const formatted = formatDurationHours(absH);
    label = `${diff > 0 ? '+' : '-'}${formatted}`;
  } else if (mode === 'count' || prevVal === 0) {
    label = `${sign}${Math.round(diff)}${unit}`;
  } else {
    const pct = round1((diff / prevVal) * 100);
    label = `${pct > 0 ? '+' : ''}${pct}%`;
  }

  const direction = diff > 0 ? 'up' : 'down';
  const isPositiveOutcome = higherIsBetter ? diff > 0 : diff < 0;

  return {
    available: true,
    label,
    direction,
    isPositiveOutcome,
    diff: round1(diff),
  };
};

const computeLongestStreak = (activeDaySet, startDate, endDate) => {
  const keys = enumerateLocalDateKeys(startDate, endDate);
  let longest = 0;
  let current = 0;
  keys.forEach((key) => {
    if (activeDaySet.has(key)) {
      current += 1;
      if (current > longest) longest = current;
    } else {
      current = 0;
    }
  });
  return longest;
};

const buildTrendBuckets = (eligibleTasks, start, end, groupBy) => {
  const buckets = [];
  const startDay = startOfLocalDay(start);
  const endDay = startOfLocalDay(end);

  if (groupBy === 'daily') {
    let cursor = new Date(startDay.getTime());
    let guard = 0;
    while (cursor.getTime() <= endDay.getTime() && guard < 180) {
      const bStart = startOfLocalDay(cursor);
      const bEnd = endOfLocalDay(cursor);
      buckets.push({
        key: formatDateKeyFromDate(cursor),
        label: cursor.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        shortLabel: cursor.toLocaleDateString('en-US', { month: 'numeric', day: 'numeric' }),
        start: bStart,
        end: bEnd,
      });
      cursor = addDays(cursor, 1);
      guard += 1;
    }
  } else if (groupBy === 'weekly') {
    let cursor = new Date(startDay.getTime());
    let guard = 0;
    while (cursor.getTime() <= endDay.getTime() && guard < 80) {
      const bStart = startOfLocalDay(cursor);
      const weekEndCandidate = addDays(cursor, 6);
      const bEnd = endOfLocalDay(
        weekEndCandidate.getTime() > endDay.getTime() ? endDay : weekEndCandidate
      );
      buckets.push({
        key: formatDateKeyFromDate(bStart),
        label: `${formatShortDate(bStart)} – ${formatShortDate(bEnd)}`,
        shortLabel: formatShortDate(bStart),
        start: bStart,
        end: bEnd,
      });
      cursor = addDays(cursor, 7);
      guard += 1;
    }
  } else {
    let year = startDay.getFullYear();
    let month = startDay.getMonth();
    let guard = 0;
    while ((year < endDay.getFullYear() || (year === endDay.getFullYear() && month <= endDay.getMonth())) && guard < 60) {
      const monthFirst = new Date(year, month, 1, 0, 0, 0, 0);
      const monthLast = endOfLocalDay(new Date(year, month + 1, 0));
      const bStart = monthFirst.getTime() < startDay.getTime() ? startDay : monthFirst;
      const bEnd = monthLast.getTime() > end.getTime() ? end : monthLast;
      buckets.push({
        key: `${year}-${String(month + 1).padStart(2, '0')}`,
        label: monthFirst.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
        shortLabel: monthFirst.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }),
        start: bStart,
        end: bEnd,
      });
      month += 1;
      if (month > 11) {
        month = 0;
        year += 1;
      }
      guard += 1;
    }
  }

  return buckets.map((bucket) => {
    let created = 0;
    let completed = 0;
    let totalExistingByBucketEnd = 0;
    let completedByBucketEnd = 0;

    eligibleTasks.forEach((t) => {
      const cDate = parseTimestamp(t.createdAt);
      const { date: compDate } = resolveCompletedAt(t);

      if (inRange(cDate, bucket.start, bucket.end)) {
        created += 1;
      }
      if (inRange(compDate, bucket.start, bucket.end)) {
        completed += 1;
      }
      if (!cDate || cDate.getTime() <= bucket.end.getTime()) {
        totalExistingByBucketEnd += 1;
        if (compDate && compDate.getTime() <= bucket.end.getTime()) {
          completedByBucketEnd += 1;
        }
      }
    });

    const completionRate =
      totalExistingByBucketEnd > 0
        ? round1((completedByBucketEnd / totalExistingByBucketEnd) * 100)
        : 0;

    return {
      ...bucket,
      created,
      completed,
      netChange: created - completed,
      completionRate,
      cumulativeCompleted: completedByBucketEnd,
      cumulativeTotal: totalExistingByBucketEnd,
    };
  });
};

/**
 * Compute full analytics snapshot for the active workspace, date range, and projects.
 */
export const computeWorkspaceAnalytics = ({
  tasks = [],
  activeWorkspace = null,
  workspaceProjects = [],
  hiddenProjectNames = [],
  datePreset = '30d',
  customStart = '',
  customEnd = '',
  trendGrouping = 'auto',
  projectSort = 'active',
  now = new Date(),
}) => {
  const todayKey = formatDateKeyFromDate(now);
  const tomorrowKey = formatDateKeyFromDate(addDays(now, 1));
  const next7EndKey = formatDateKeyFromDate(addDays(now, 7));

  const activeWorkspaceId = activeWorkspace?.id || null;
  const eligibleTasks = filterEligibleTasks(tasks, activeWorkspaceId);
  const range = getDateRangeBounds(datePreset, customStart, customEnd, eligibleTasks, now);
  const isAllTime = datePreset === 'all';

  const current = computePeriodStats(eligibleTasks, range.start, range.end, todayKey, isAllTime);
  const previous =
    range.hasComparisonWindow && range.prevStart && range.prevEnd
      ? computePeriodStats(eligibleTasks, range.prevStart, range.prevEnd, todayKey, false)
      : null;

  const hasPriorCohort = Boolean(previous && previous.total > 0);

  const kpis = {
    total: {
      value: current.total,
      delta: computeDelta(current.total, previous?.total ?? null, hasPriorCohort, {
        mode: 'percent',
        higherIsBetter: true,
      }),
      previousValue: previous?.total ?? null,
    },
    completed: {
      value: current.completed,
      delta: computeDelta(current.completed, previous?.completed ?? null, hasPriorCohort, {
        mode: 'percent',
        higherIsBetter: true,
      }),
      previousValue: previous?.completed ?? null,
    },
    inProgress: {
      value: current.inProgress,
      delta: computeDelta(current.inProgress, previous?.inProgress ?? null, hasPriorCohort, {
        mode: 'count',
        higherIsBetter: true,
      }),
      previousValue: previous?.inProgress ?? null,
    },
    pending: {
      value: current.pending,
      delta: computeDelta(current.pending, previous?.pending ?? null, hasPriorCohort, {
        mode: 'count',
        higherIsBetter: false,
      }),
      previousValue: previous?.pending ?? null,
    },
    overdue: {
      value: current.overdue,
      delta: computeDelta(current.overdue, previous?.overdue ?? null, hasPriorCohort, {
        mode: 'count',
        higherIsBetter: false,
      }),
      previousValue: previous?.overdue ?? null,
    },
    completionRate: {
      value: current.completionRate,
      formatted: formatPercent(current.completionRate),
      delta: computeDelta(current.completionRate, previous?.completionRate ?? null, hasPriorCohort, {
        mode: 'pp',
        higherIsBetter: true,
      }),
      previousValue: previous?.completionRate ?? null,
    },
    avgCompletionTime: {
      value: current.avgCompletionHours,
      formatted: formatDurationHours(current.avgCompletionHours),
      sampleCount: current.avgCompletionSampleCount,
      delta: computeDelta(
        current.avgCompletionHours,
        previous?.avgCompletionHours ?? null,
        Boolean(previous && previous.avgCompletionSampleCount > 0 && current.avgCompletionSampleCount > 0),
        { mode: 'hours', higherIsBetter: false }
      ),
      previousFormatted: formatDurationHours(previous?.avgCompletionHours ?? null),
    },
    activeDays: {
      value: current.activeDays,
      periodDays: range.dayCount,
      delta: computeDelta(
        current.activeDays,
        previous?.activeDays ?? null,
        Boolean(previous && (previous.total > 0 || previous.activeDays > 0)),
        { mode: 'count', higherIsBetter: true, unit: 'd' }
      ),
      previousValue: previous?.activeDays ?? null,
    },
  };

  // Mutually exclusive Status Distribution (never mixes Overdue into status slices)
  const statusDistribution = [
    {
      key: 'Completed',
      label: 'Completed',
      value: current.completed,
      percentage: current.total > 0 ? round1((current.completed / current.total) * 100) : 0,
      color: '#10B981',
      gradient: ['#34D399', '#059669'],
    },
    {
      key: 'In Progress',
      label: 'In Progress',
      value: current.inProgress,
      percentage: current.total > 0 ? round1((current.inProgress / current.total) * 100) : 0,
      color: '#E44332',
      gradient: ['#F87168', '#DC2626'],
    },
    {
      key: 'Pending',
      label: 'Pending',
      value: current.pending,
      percentage: current.total > 0 ? round1((current.pending / current.total) * 100) : 0,
      color: '#F59E0B',
      gradient: ['#FBBF24', '#D97706'],
    },
  ];

  // Priority Matrix Distribution (strictly by priority field)
  const highTasks = current.cohort.filter((t) => normalizePriority(t.priority) === 'High');
  const medTasks = current.cohort.filter((t) => normalizePriority(t.priority) === 'Medium');
  const lowTasks = current.cohort.filter((t) => normalizePriority(t.priority) === 'Low');
  const highIncomplete = highTasks.filter((t) => normalizeStatus(t.status) !== 'Completed').length;

  const priorityDistribution = [
    {
      key: 'High',
      label: 'High Priority',
      value: highTasks.length,
      percentage: current.total > 0 ? round1((highTasks.length / current.total) * 100) : 0,
      incompleteCount: highIncomplete,
      color: '#E44332',
      gradient: ['#F87168', '#DC2626'],
    },
    {
      key: 'Medium',
      label: 'Medium Priority',
      value: medTasks.length,
      percentage: current.total > 0 ? round1((medTasks.length / current.total) * 100) : 0,
      incompleteCount: medTasks.filter((t) => normalizeStatus(t.status) !== 'Completed').length,
      color: '#F59E0B',
      gradient: ['#FCD34D', '#D97706'],
    },
    {
      key: 'Low',
      label: 'Low Priority',
      value: lowTasks.length,
      percentage: current.total > 0 ? round1((lowTasks.length / current.total) * 100) : 0,
      incompleteCount: lowTasks.filter((t) => normalizeStatus(t.status) !== 'Completed').length,
      color: '#10B981',
      gradient: ['#6EE7B7', '#059669'],
    },
  ];

  let priorityInsight = '';
  if (current.total > 0) {
    const highPct = priorityDistribution[0].percentage;
    if (highTasks.length > 0) {
      priorityInsight = `High-priority tasks account for ${formatPercent(highPct)} of this period's workload${
        highIncomplete > 0
          ? `, and ${highIncomplete} high-priority task${highIncomplete > 1 ? 's remain' : ' remains'} incomplete.`
          : ', and all high-priority tasks are completed.'
      }`;
    } else {
      const sortedPri = [...priorityDistribution].sort((a, b) => b.value - a.value);
      priorityInsight = `${sortedPri[0].label} is the most common priority (${formatPercent(sortedPri[0].percentage)}), with 0 high-priority tasks in this range.`;
    }
  }

  // Weekly Velocity (7-day rolling window ending at range.end, capped at todayEnd when range ends today)
  const velocityEndDay = startOfLocalDay(range.end);
  const velocityStartDay = addDays(velocityEndDay, -6);
  const prevVelocityEnd = new Date(velocityStartDay.getTime() - 1);
  const prevVelocityStart = startOfLocalDay(addDays(velocityStartDay, -7));

  const weekKeys = enumerateLocalDateKeys(velocityStartDay, velocityEndDay);
  const dailyVelocity = weekKeys.map((dateKey) => {
    const d = fromLocalDateKey(dateKey);
    const completedTasksOnDay = eligibleTasks.filter((t) => {
      const { date } = resolveCompletedAt(t);
      return date ? formatDateKeyFromDate(date) === dateKey : false;
    });
    const createdTasksOnDay = eligibleTasks.filter((t) => {
      const c = parseTimestamp(t.createdAt);
      return c ? formatDateKeyFromDate(c) === dateKey : false;
    });

    return {
      dateKey,
      dayShort: d.toLocaleDateString('en-US', { weekday: 'short' }),
      dateLabel: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      completed: completedTasksOnDay.length,
      created: createdTasksOnDay.length,
      isToday: dateKey === todayKey,
    };
  });

  const weeklyCompletedTotal = dailyVelocity.reduce((sum, d) => sum + d.completed, 0);
  const weeklyActiveCompletionDays = dailyVelocity.filter((d) => d.completed > 0).length;
  const avgCompletedPerActiveDay =
    weeklyActiveCompletionDays > 0 ? round1(weeklyCompletedTotal / weeklyActiveCompletionDays) : 0;

  const prevWeekCompletedTotal = eligibleTasks.filter((t) => {
    const { date } = resolveCompletedAt(t);
    return inRange(date, prevVelocityStart, prevVelocityEnd);
  }).length;

  const weeklyDelta = computeDelta(
    weeklyCompletedTotal,
    prevWeekCompletedTotal,
    prevWeekCompletedTotal > 0 || eligibleTasks.some((t) => {
      const c = parseTimestamp(t.createdAt);
      return c && c.getTime() <= prevVelocityEnd.getTime();
    }),
    { mode: 'percent', higherIsBetter: true }
  );

  // Work Cadence over selected range
  const longestStreak = computeLongestStreak(current.activeDaySet, range.start, range.end);
  const cadence = {
    periodDays: range.dayCount,
    activeDays: current.activeDays,
    completionDays: current.completionDays,
    consistencyPct: range.dayCount > 0 ? round1((current.activeDays / range.dayCount) * 100) : 0,
    longestStreak,
  };

  // Productivity Trends (Time series)
  const effectiveGrouping = trendGrouping === 'auto' ? range.recommendedGroupBy : trendGrouping;
  const trendSeries = buildTrendBuckets(eligibleTasks, range.start, range.end, effectiveGrouping);

  // Project Breakdown (inside the active workspace ONLY)
  const isGeneralHidden = hiddenProjectNames.includes('General');
  const starterMeta = {
    'Website Redesign': { icon: '🚀' },
    'Mobile App': { icon: '📱' },
    'API Platform': { icon: '⚡' },
    General: { icon: '📁' },
  };

  const projectNamesSet = new Set();
  ['Website Redesign', 'Mobile App', 'API Platform', 'General']
    .filter((n) => !hiddenProjectNames.includes(n))
    .forEach((n) => projectNamesSet.add(n));
  workspaceProjects.forEach((p) => {
    if (p?.name && !hiddenProjectNames.includes(p.name)) projectNamesSet.add(p.name);
  });
  current.cohort.forEach((t) => {
    const name = t.project || (isGeneralHidden ? 'Unassigned' : 'General');
    projectNamesSet.add(name);
  });

  const projectIconLookup = {};
  workspaceProjects.forEach((p) => {
    if (p?.name) projectIconLookup[p.name] = p.icon || '💼';
  });

  const projectBreakdown = Array.from(projectNamesSet).map((projectName) => {
    const projTasks = current.cohort.filter((t) =>
      projectName === 'General'
        ? !t.project || t.project === 'General'
        : projectName === 'Unassigned'
          ? !t.project
          : t.project === projectName
    );
    const total = projTasks.length;
    const comp = projTasks.filter((t) => normalizeStatus(t.status) === 'Completed').length;
    const inProg = projTasks.filter((t) => normalizeStatus(t.status) === 'In Progress').length;
    const pend = projTasks.filter((t) => normalizeStatus(t.status) === 'Pending').length;
    const ov = projTasks.filter((t) => {
      if (normalizeStatus(t.status) === 'Completed') return false;
      const dk = toLocalDateKey(t.dueDate);
      return Boolean(dk && dk < todayKey);
    }).length;

    const rate = total > 0 ? round1((comp / total) * 100) : 0;

    return {
      name: projectName,
      icon: starterMeta[projectName]?.icon || projectIconLookup[projectName] || '💼',
      total,
      completed: comp,
      inProgress: inProg,
      pending: pend,
      overdue: ov,
      completionRate: rate,
      priorities: {
        High: projTasks.filter((t) => normalizePriority(t.priority) === 'High').length,
        Medium: projTasks.filter((t) => normalizePriority(t.priority) === 'Medium').length,
        Low: projTasks.filter((t) => normalizePriority(t.priority) === 'Low').length,
      },
    };
  });

  projectBreakdown.sort((a, b) => {
    if (projectSort === 'workload') {
      return b.total - a.total || b.completed - a.completed || a.name.localeCompare(b.name);
    }
    if (projectSort === 'completion') {
      return b.completionRate - a.completionRate || b.total - a.total || a.name.localeCompare(b.name);
    }
    if (projectSort === 'name') {
      return a.name.localeCompare(b.name);
    }
    // Default: 'active' (inProgress + pending first, then total)
    const activeA = a.inProgress + a.pending;
    const activeB = b.inProgress + b.pending;
    return activeB - activeA || b.total - a.total || a.name.localeCompare(b.name);
  });

  // Live Operational Workload & Overdue Insights (full active workspace backlog so urgent items are never hidden)
  const incompleteAll = eligibleTasks.filter((t) => normalizeStatus(t.status) !== 'Completed');
  const overdueAll = incompleteAll.filter((t) => {
    const dk = toLocalDateKey(t.dueDate);
    return Boolean(dk && dk < todayKey);
  });
  const dueTodayAll = incompleteAll.filter((t) => toLocalDateKey(t.dueDate) === todayKey);
  const dueNext24hAll = incompleteAll.filter((t) => {
    const dk = toLocalDateKey(t.dueDate);
    return dk === todayKey || dk === tomorrowKey;
  });
  const upcoming7dAll = incompleteAll.filter((t) => {
    const dk = toLocalDateKey(t.dueDate);
    return Boolean(dk && dk > todayKey && dk <= next7EndKey);
  });
  const highPriorityIncompleteAll = incompleteAll.filter(
    (t) => normalizePriority(t.priority) === 'High'
  );

  const workload = {
    totalWorkspaceTasks: eligibleTasks.length,
    incompleteCount: incompleteAll.length,
    overdueCount: overdueAll.length,
    dueTodayCount: dueTodayAll.length,
    dueNext24hCount: dueNext24hAll.length,
    upcoming7dCount: upcoming7dAll.length,
    highPriorityIncompleteCount: highPriorityIncompleteAll.length,
    outOfRangeTaskCount: Math.max(0, eligibleTasks.length - current.total),
    overdueSample: overdueAll.slice(0, 4),
    dueTodaySample: dueTodayAll.slice(0, 4),
    highPrioritySample: highPriorityIncompleteAll.slice(0, 4),
  };

  // Automatically Calculated Productivity Insights (strictly data-backed)
  const insights = [];
  const bestDay = dailyVelocity.reduce(
    (best, d) => (d.completed > best.completed ? d : best),
    { completed: 0 }
  );

  if (bestDay.completed > 0) {
    insights.push({
      id: 'best-day',
      label: 'Most Productive Day (7d)',
      value: `${bestDay.dayShort}, ${bestDay.dateLabel}`,
      detail: `${bestDay.completed} task${bestDay.completed > 1 ? 's' : ''} completed`,
      tone: 'emerald',
    });
  }

  insights.push({
    id: 'weekly-completed',
    label: 'Completed This Week',
    value: `${weeklyCompletedTotal} task${weeklyCompletedTotal === 1 ? '' : 's'}`,
    detail:
      weeklyActiveCompletionDays > 0
        ? `Avg ${avgCompletedPerActiveDay}/day across ${weeklyActiveCompletionDays} completion day${weeklyActiveCompletionDays > 1 ? 's' : ''}`
        : 'No tasks completed in the 7-day window',
    tone: 'neutral',
  });

  if (current.avgCompletionHours !== null) {
    insights.push({
      id: 'avg-cycle',
      label: 'Avg Completion Time',
      value: formatDurationHours(current.avgCompletionHours),
      detail: `Measured across ${current.avgCompletionSampleCount} completed task${current.avgCompletionSampleCount > 1 ? 's' : ''}`,
      tone: 'neutral',
    });
  }

  if (kpis.completionRate.delta.available && kpis.completionRate.delta.direction !== 'flat') {
    insights.push({
      id: 'rate-change',
      label: 'Completion Rate Trend',
      value: kpis.completionRate.delta.label,
      detail: `${formatPercent(current.completionRate)} vs ${formatPercent(previous.completionRate)} previously`,
      tone: kpis.completionRate.delta.isPositiveOutcome ? 'emerald' : 'amber',
    });
  }

  if (current.total > 0) {
    const topPriority = [...priorityDistribution].sort((a, b) => b.value - a.value)[0];
    insights.push({
      id: 'top-priority',
      label: 'Most Common Priority',
      value: topPriority.label,
      detail: `${topPriority.value} of ${current.total} tasks (${formatPercent(topPriority.percentage)})`,
      tone: topPriority.key === 'High' ? 'coral' : 'neutral',
    });
  }

  insights.push({
    id: 'overdue-health',
    label: 'Schedule Health',
    value:
      workload.overdueCount > 0
        ? `${workload.overdueCount} Overdue`
        : 'On Schedule',
    detail:
      workload.dueNext24hCount > 0
        ? `${workload.dueNext24hCount} task${workload.dueNext24hCount > 1 ? 's' : ''} due within 24 hours`
        : workload.overdueCount > 0
          ? 'Review overdue tasks to protect delivery'
          : 'No overdue tasks in active workspace',
    tone: workload.overdueCount > 0 ? 'rose' : 'emerald',
  });

  if (cadence.longestStreak > 0) {
    insights.push({
      id: 'longest-streak',
      label: 'Longest Active Streak',
      value: `${cadence.longestStreak} day${cadence.longestStreak > 1 ? 's' : ''}`,
      detail: `${cadence.activeDays} active day${cadence.activeDays > 1 ? 's' : ''} (${formatPercent(cadence.consistencyPct)} consistency)`,
      tone: 'emerald',
    });
  }

  return {
    workspaceId: activeWorkspaceId,
    workspaceType: activeWorkspace?.type || 'personal',
    workspaceName: activeWorkspace?.name || 'Personal Workspace',
    range,
    effectiveGrouping,
    eligibleTaskCount: eligibleTasks.length,
    cohortTaskCount: current.total,
    fallbackCompletionCount: current.fallbackCompletionCount,
    kpis,
    current,
    previous,
    statusDistribution,
    priorityDistribution,
    priorityInsight,
    dailyVelocity,
    weeklyVelocity: {
      total: weeklyCompletedTotal,
      previousTotal: prevWeekCompletedTotal,
      activeCompletionDays: weeklyActiveCompletionDays,
      avgPerActiveDay: avgCompletedPerActiveDay,
      delta: weeklyDelta,
      startLabel: formatShortDate(velocityStartDay),
      endLabel: formatShortDate(velocityEndDay),
    },
    cadence,
    trendSeries,
    projectBreakdown,
    workload,
    insights,
  };
};
