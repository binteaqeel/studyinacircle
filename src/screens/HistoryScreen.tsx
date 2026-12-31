import { useMemo, useState } from 'react';
import { ArrowUpRight, Check, ChevronDown, Search } from 'lucide-react';
import { formatHistoryDate, formatMonthLabel } from '../data/sessions';
import { CourseOption, StudySessionRecord } from '../types/study';
import { Avatar } from '../components/Avatar';

interface HistoryScreenProps {
  sessions: StudySessionRecord[];
  courses: CourseOption[];
  onStudyAgain: (session: StudySessionRecord) => void;
}

export function HistoryScreen({ sessions, courses, onStudyAgain }: HistoryScreenProps) {
  const [search, setSearch] = useState('');
  const [courseFilter, setCourseFilter] = useState('all');
  const [monthFilter, setMonthFilter] = useState('all');

  const monthOptions = useMemo(() => {
    const unique = new Set<string>();
    for (const s of sessions) {
      if (s.date && s.date.length >= 7) {
        unique.add(s.date.slice(0, 7));
      }
    }
    return Array.from(unique).sort((a, b) => b.localeCompare(a));
  }, [sessions]);

  const courseOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of courses) {
      map.set(c.code, c.shortName);
    }
    for (const s of sessions) {
      if (s.courseCode && !map.has(s.courseCode)) {
        map.set(s.courseCode, s.courseName || s.courseCode);
      }
    }
    return Array.from(map.entries()).map(([code, name]) => ({ code, name }));
  }, [courses, sessions]);

  const filteredSessions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sessions.filter((s) => {
      if (courseFilter !== 'all' && s.courseCode !== courseFilter) return false;
      if (monthFilter !== 'all' && !s.date.startsWith(monthFilter)) return false;
      if (q) {
        const hay = [
          s.partnerName,
          s.title,
          s.courseCode,
          s.courseName,
          s.targetTopic,
          s.locationDetail,
          formatHistoryDate(s.date),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [sessions, search, courseFilter, monthFilter]);

  const totalMinutes = filteredSessions.reduce((acc, s) => acc + s.durationMinutes, 0);
  const totalHoursLabel =
    totalMinutes % 60 === 0
      ? `${totalMinutes / 60}`
      : (totalMinutes / 60).toFixed(1);

  return (
    <main className="max-w-[1280px] mx-auto px-6 sm:px-10 py-8 lg:py-10">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div>
          <p className="text-[11px] font-bold tracking-[0.06em] uppercase text-[#1D5639]">
            KEEP THE MOMENTUM.
          </p>
          <h1
            className="font-editorial text-[34px] sm:text-[42px] leading-[1.15] font-normal text-[#1F2922] mt-2"
            style={{ textWrap: 'balance' }}
          >
            Good sessions are worth repeating.
          </h1>
          <p className="mt-2.5 text-[15px] text-[#5E6860]">
            Your shared progress, all in one place.
          </p>
        </div>

        <aside className="bg-[#DCE9C6] rounded-xl px-6 py-4 sm:min-w-[190px] shrink-0">
          <p className="font-editorial text-[38px] leading-none text-[#1F2922] tabular-nums">
            {sessions.length}
          </p>
          <p className="mt-1.5 text-[12px] font-medium text-[#1D5639]">
            completed {sessions.length === 1 ? 'session' : 'sessions'}
          </p>
        </aside>
      </div>

      {/* Filter Toolbar */}
      <div className="mt-8 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#788279] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by partner, subject, or date..."
            aria-label="Search study history"
            className="w-full bg-white border border-[#D8DDD4] focus:border-[#1D5639] focus:outline-none rounded-xl pl-10 pr-4 py-2.5 text-[13px] text-[#1F2922] placeholder:text-[#788279]"
          />
        </div>

        <div className="relative sm:w-[175px]">
          <select
            aria-label="Filter by course"
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value)}
            className="w-full appearance-none bg-white border border-[#D8DDD4] focus:border-[#1D5639] focus:outline-none rounded-xl px-4 py-2.5 pr-9 text-[13px] font-medium text-[#1F2922] cursor-pointer"
          >
            <option value="all">All courses</option>
            {courseOptions.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code}
              </option>
            ))}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-[#5E6860] pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
        </div>

        <div className="relative sm:w-[165px]">
          <select
            aria-label="Filter by month"
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="w-full appearance-none bg-white border border-[#D8DDD4] focus:border-[#1D5639] focus:outline-none rounded-xl px-4 py-2.5 pr-9 text-[13px] font-medium text-[#1F2922] cursor-pointer"
          >
            <option value="all">All months</option>
            {monthOptions.map((ym) => (
              <option key={ym} value={ym}>
                {formatMonthLabel(ym)}
              </option>
            ))}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-[#5E6860] pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
        </div>
      </div>

      {/* Summary Meta Row */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-2 text-[12px]">
        <span className="font-bold tracking-[0.06em] uppercase text-[#5E6860]">
          {monthFilter === 'all'
            ? 'ALL COMPLETED SESSIONS'
            : formatMonthLabel(monthFilter).toUpperCase()}
        </span>
        <span className="text-[#5E6860] tabular-nums">
          {filteredSessions.length}{' '}
          {filteredSessions.length === 1 ? 'session' : 'sessions'} · {totalHoursLabel}{' '}
          {totalHoursLabel === '1' ? 'hour' : 'hours'} of shared progress
        </span>
      </div>

      {/* History Table Card */}
      <section className="mt-3 bg-white border border-[#E3E5DC] rounded-2xl overflow-hidden">
        {/* Desktop Table Header */}
        <div className="hidden md:grid grid-cols-12 gap-4 px-6 py-3.5 border-b border-[#ECEEE7] text-[10.5px] font-bold tracking-[0.06em] uppercase text-[#5E6860]">
          <div className="col-span-3">STUDY PARTNER</div>
          <div className="col-span-5">SESSION &amp; COURSE</div>
          <div className="col-span-2">WHEN &amp; WHERE</div>
          <div className="col-span-2" />
        </div>

        {filteredSessions.length === 0 ? (
          <div className="p-10 text-center">
            <p className="font-editorial text-[22px] text-[#1F2922]">
              {sessions.length === 0
                ? 'No completed sessions yet.'
                : 'No matching sessions found.'}
            </p>
            <p className="mt-1.5 text-[13px] text-[#5E6860]">
              {sessions.length === 0
                ? 'Once you mark an upcoming session completed, it will appear here.'
                : 'Try clearing your search term or switching filters.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#ECEEE7]">
            {filteredSessions.map((session) => (
              <div
                key={session.id}
                className="px-6 py-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-center hover:bg-[#FAF9F5]/60 transition-colors"
              >
                {/* Partner */}
                <div className="md:col-span-3 flex items-center gap-3.5">
                  <Avatar
                    src={session.partnerAvatarUrl ?? undefined}
                    name={session.partnerName}
                    initials={session.partnerInitials}
                    bgColor={session.partnerAvatarBg}
                    textColor={session.partnerAvatarText}
                    sizeClass="w-11 h-11"
                  />
                  <div className="min-w-0">
                    <p className="text-[14.5px] font-semibold text-[#1F2922] truncate">
                      {session.partnerName}
                    </p>
                    <p className="mt-0.5 text-[11.5px] font-medium text-[#1D5639] inline-flex items-center gap-1">
                      <Check className="w-3 h-3 stroke-[2.5]" />
                      <span>Completed</span>
                    </p>
                  </div>
                </div>

                {/* Session & Course */}
                <div className="md:col-span-5">
                  <p className="text-[16px] font-medium text-[#1F2922]">
                    {session.title}
                  </p>
                  <p className="mt-0.5 text-[12px] text-[#646E66]">
                    {session.courseCode} · {session.courseName}
                  </p>
                </div>

                {/* When & Where */}
                <div className="md:col-span-2 tabular-nums">
                  <p className="text-[13.5px] font-medium text-[#1F2922]">
                    {formatHistoryDate(session.date)}
                  </p>
                  <p className="mt-0.5 text-[12px] text-[#646E66]">
                    {session.durationMinutes} min · {session.locationDetail}
                  </p>
                </div>

                {/* Study Again */}
                <div className="md:col-span-2 flex md:justify-end">
                  <button
                    type="button"
                    onClick={() => onStudyAgain(session)}
                    className="inline-flex items-center gap-1.5 bg-white hover:bg-[#EBF0E6] border border-[#D8DDD4] hover:border-[#B9C6B4] text-[#1F2922] text-[12.5px] font-medium px-4 py-2 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <span>Study Again</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Bottom Sage Banner */}
      <section className="mt-6 bg-[#EDF1E7] rounded-2xl px-6 sm:px-8 py-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-editorial text-[26px] text-[#1F2922] font-normal">
            Same partner. New progress.
          </h2>
          <p className="mt-1.5 text-[13px] text-[#5E6860]">
            Choose &ldquo;Study Again&rdquo; to reuse your partner, course, topic, and
            agenda. Just pick a new time.
          </p>
        </div>

        <span className="bg-[#DCE9C6] text-[#1D5639] text-[10.5px] font-bold tracking-[0.06em] uppercase px-4 py-2 rounded-md whitespace-nowrap self-start md:self-center">
          LESS PLANNING. MORE LEARNING.
        </span>
      </section>

      <p className="mt-5 text-[12px] text-[#646E66]">
        You&apos;ve reached the beginning of your study story.
      </p>
    </main>
  );
}
