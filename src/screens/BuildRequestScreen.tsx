import { useState, FormEvent } from 'react';
import { ArrowLeft, ArrowUpRight, Check, ChevronDown } from 'lucide-react';
import {
  TIME_OPTIONS,
  calculateDurationMinutes,
  formatLongDate,
} from '../data/sessions';
import {
  CourseOption,
  SessionLocationType,
  StudyPartner,
  StudyRequestDraft,
} from '../types/study';
import { Avatar } from '../components/Avatar';

interface BuildRequestScreenProps {
  partner: StudyPartner;
  courses: CourseOption[];
  initialDraft: StudyRequestDraft;
  sending?: boolean;
  onBack: () => void;
  onCancel: () => void;
  onSubmit: (draft: StudyRequestDraft & { durationMinutes: number }) => void;
}

export function BuildRequestScreen({
  partner,
  courses,
  initialDraft,
  sending = false,
  onBack,
  onCancel,
  onSubmit,
}: BuildRequestScreenProps) {
  const [draft, setDraft] = useState<StudyRequestDraft>(initialDraft);

  const selectedCourse = courses.find((c) => c.code === draft.courseCode);
  const durationMinutes = calculateDurationMinutes(draft.startTime, draft.endTime);

  function handleLocationType(type: SessionLocationType) {
    setDraft((prev) => ({
      ...prev,
      locationType: type,
      locationDetail:
        type === 'Online' && prev.locationDetail === 'Main Library'
          ? 'Meeting link after acceptance'
          : type === 'On campus' && prev.locationDetail.includes('Meeting link')
          ? 'Main Library'
          : prev.locationDetail,
    }));
  }

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    if (!draft.title.trim() || !draft.courseCode.trim() || !draft.date) return;
    onSubmit({
      ...draft,
      courseCode: draft.courseCode.trim().toUpperCase(),
      targetTopic: draft.targetTopic.trim() || 'General review',
      title: draft.title.trim(),
      agenda: draft.agenda.trim(),
      locationDetail:
        draft.locationDetail.trim() ||
        (draft.locationType === 'Online' ? 'Online' : 'Main Library'),
      durationMinutes,
    });
  }

  return (
    <main className="max-w-[1280px] mx-auto px-6 sm:px-10 py-7 lg:py-9">
      {/* Back Link */}
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#1D5639] hover:underline cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to {partner.firstName}&apos;s profile</span>
      </button>

      {/* Headline */}
      <div className="mt-4">
        <h1
          className="font-editorial text-[34px] sm:text-[40px] leading-[1.15] font-normal text-[#1F2922]"
          style={{ textWrap: 'balance' }}
        >
          Make room for a breakthrough.
        </h1>
        <p className="mt-2 text-[15px] text-[#5E6860]">
          A clear plan is the first step. Send {partner.firstName} a study proposal.
        </p>
      </div>

      <form onSubmit={handleFormSubmit}>
        <div className="mt-7 grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          {/* Left Form Card */}
          <section className="lg:col-span-8 bg-white border border-[#E3E5DC] rounded-2xl p-6 sm:p-8">
            <h2 className="text-[19px] font-semibold text-[#1F2922]">Your study plan</h2>
            <p className="mt-1 text-[13px] text-[#5E6860]">
              A little structure. A more productive session.
            </p>

            {/* Course & Topic */}
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="req-course"
                  className="block text-[12px] font-semibold text-[#1F2922] mb-2"
                >
                  Course
                </label>
                {courses.length > 0 ? (
                  <div className="relative">
                    <select
                      id="req-course"
                      value={draft.courseCode}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, courseCode: e.target.value }))
                      }
                      className="w-full appearance-none bg-white border border-[#D8DDD4] focus:border-[#1D5639] focus:outline-none rounded-lg px-4 py-2.5 pr-9 text-[13px] text-[#1F2922] cursor-pointer"
                    >
                      {courses.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-[#5E6860] pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
                  </div>
                ) : (
                  <input
                    id="req-course"
                    type="text"
                    required
                    value={draft.courseCode}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, courseCode: e.target.value }))
                    }
                    placeholder="e.g. CS 201"
                    className="w-full bg-white border border-[#D8DDD4] focus:border-[#1D5639] focus:outline-none rounded-lg px-4 py-2.5 text-[13px] text-[#1F2922]"
                  />
                )}
              </div>

              <div>
                <label
                  htmlFor="req-topic"
                  className="block text-[12px] font-semibold text-[#1F2922] mb-2"
                >
                  Target topic
                </label>
                <input
                  id="req-topic"
                  type="text"
                  value={draft.targetTopic}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, targetTopic: e.target.value }))
                  }
                  placeholder="Enter target topic"
                  className="w-full bg-white border border-[#D8DDD4] focus:border-[#1D5639] focus:outline-none rounded-lg px-4 py-2.5 text-[13px] text-[#1F2922]"
                />
              </div>
            </div>

            {/* Session Title */}
            <div className="mt-5">
              <label
                htmlFor="req-title"
                className="block text-[12px] font-semibold text-[#1F2922] mb-2"
              >
                Session title
              </label>
              <input
                id="req-title"
                type="text"
                required
                value={draft.title}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, title: e.target.value }))
                }
                placeholder="Write a clear title for your session"
                className="w-full bg-white border border-[#D8DDD4] focus:border-[#1D5639] focus:outline-none rounded-lg px-4 py-2.5 text-[13.5px] text-[#1F2922]"
              />
            </div>

            {/* Agenda */}
            <div className="mt-5">
              <label
                htmlFor="req-agenda"
                className="block text-[12px] font-semibold text-[#1F2922] mb-2"
              >
                Agenda
              </label>
              <textarea
                id="req-agenda"
                rows={4}
                value={draft.agenda}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, agenda: e.target.value }))
                }
                placeholder="1. Topics to cover&#10;2. Practice problems&#10;3. Open questions"
                className="w-full bg-white border border-[#D8DDD4] focus:border-[#1D5639] focus:outline-none rounded-lg px-4 py-3 text-[13px] leading-[1.6] text-[#1F2922] resize-none"
              />
            </div>

            {/* Date, Start time, End time */}
            <div className="mt-5 grid grid-cols-1 sm:grid-cols-12 gap-4">
              <div className="sm:col-span-6">
                <label
                  htmlFor="req-date"
                  className="block text-[12px] font-semibold text-[#1F2922] mb-2"
                >
                  Date
                </label>
                <input
                  id="req-date"
                  type="date"
                  required
                  value={draft.date}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, date: e.target.value }))
                  }
                  className="w-full bg-white border border-[#D8DDD4] focus:border-[#1D5639] focus:outline-none rounded-lg px-4 py-2.5 text-[13px] text-[#1F2922] tabular-nums"
                />
              </div>

              <div className="sm:col-span-3">
                <label
                  htmlFor="req-start"
                  className="block text-[12px] font-semibold text-[#1F2922] mb-2"
                >
                  Start time
                </label>
                <div className="relative">
                  <select
                    id="req-start"
                    value={draft.startTime}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, startTime: e.target.value }))
                    }
                    className="w-full appearance-none bg-white border border-[#D8DDD4] focus:border-[#1D5639] focus:outline-none rounded-lg px-3.5 py-2.5 pr-8 text-[13px] text-[#1F2922] tabular-nums cursor-pointer"
                  >
                    {TIME_OPTIONS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-[#5E6860] pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
                </div>
              </div>

              <div className="sm:col-span-3">
                <label
                  htmlFor="req-end"
                  className="block text-[12px] font-semibold text-[#1F2922] mb-2"
                >
                  End time
                </label>
                <div className="relative">
                  <select
                    id="req-end"
                    value={draft.endTime}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, endTime: e.target.value }))
                    }
                    className="w-full appearance-none bg-white border border-[#D8DDD4] focus:border-[#1D5639] focus:outline-none rounded-lg px-3.5 py-2.5 pr-8 text-[13px] text-[#1F2922] tabular-nums cursor-pointer"
                  >
                    {TIME_OPTIONS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-[#5E6860] pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
                </div>
              </div>
            </div>

            {/* Location */}
            <div className="mt-5">
              <p className="text-[12px] font-semibold text-[#1F2922] mb-2">Location</p>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    aria-pressed={draft.locationType === 'On campus'}
                    onClick={() => handleLocationType('On campus')}
                    className={`inline-flex items-center gap-2 text-[12px] font-medium px-3.5 py-2.5 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      draft.locationType === 'On campus'
                        ? 'bg-[#DCE9C6] text-[#1D5639]'
                        : 'bg-[#F2F4EE] text-[#2F3A32] hover:bg-[#E7ECE1]'
                    }`}
                  >
                    <span
                      className={`w-2.5 h-2.5 rounded-full ${
                        draft.locationType === 'On campus'
                          ? 'bg-[#1D5639]'
                          : 'border border-[#788279]'
                      }`}
                    />
                    <span>On campus</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={draft.locationType === 'Online'}
                    onClick={() => handleLocationType('Online')}
                    className={`inline-flex items-center gap-2 text-[12px] font-medium px-3.5 py-2.5 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      draft.locationType === 'Online'
                        ? 'bg-[#DCE9C6] text-[#1D5639]'
                        : 'bg-[#F2F4EE] text-[#2F3A32] hover:bg-[#E7ECE1]'
                    }`}
                  >
                    <span
                      className={`w-2.5 h-2.5 rounded-full ${
                        draft.locationType === 'Online'
                          ? 'bg-[#1D5639]'
                          : 'border border-[#788279]'
                      }`}
                    />
                    <span>Online</span>
                  </button>
                </div>

                <input
                  type="text"
                  aria-label="Location detail"
                  value={draft.locationDetail}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, locationDetail: e.target.value }))
                  }
                  placeholder="Room, building, or meeting note"
                  className="flex-1 bg-[#F7F7F3] border border-[#DFE2D9] focus:border-[#1D5639] focus:bg-white focus:outline-none rounded-lg px-4 py-2.5 text-[13px] text-[#1F2922]"
                />
              </div>
            </div>
          </section>

          {/* Right Live Preview Column */}
          <aside className="lg:col-span-4 space-y-5">
            <div className="bg-white border border-[#E3E5DC] rounded-2xl p-6 sm:p-7">
              <p className="text-[10.5px] font-bold tracking-[0.06em] uppercase text-[#5E6860]">
                YOUR STUDY PARTNER
              </p>

              <div className="mt-4 flex items-center gap-3.5">
                <Avatar
                  src={partner.avatarUrl}
                  name={partner.name}
                  initials={partner.initials}
                  bgColor={partner.avatarBg}
                  textColor={partner.avatarText}
                  sizeClass="w-12 h-12"
                />
                <div className="min-w-0">
                  <p className="text-[16px] font-semibold text-[#1F2922] truncate">
                    {partner.name}
                  </p>
                  <p className="text-[12px] text-[#646E66] truncate">
                    {partner.year}
                    {partner.major ? ` · ${partner.major}` : ''}
                  </p>
                </div>
              </div>

              <div className="border-t border-[#ECEEE7] my-5" />

              <h3 className="font-editorial text-[26px] leading-[1.2] text-[#1F2922] font-normal">
                {draft.title.trim() || 'Untitled study session'}
              </h3>

              <p className="mt-2.5 text-[12.5px] text-[#5E6860]">
                {selectedCourse ? selectedCourse.code : draft.courseCode || 'Course'} ·{' '}
                {draft.targetTopic || 'Topic'}
              </p>

              <div className="mt-5 space-y-1 text-[13px] text-[#1F2922] tabular-nums">
                <p>{draft.date ? formatLongDate(draft.date) : 'Choose a date'}</p>
                <p>
                  {draft.startTime}–{draft.endTime} · {durationMinutes} minutes
                </p>
                <p>{draft.locationDetail || draft.locationType}</p>
              </div>

              <div className="mt-5 inline-flex items-center gap-1.5 bg-[#DCE9C6] text-[#1D5639] text-[12px] font-medium px-3 py-1.5 rounded-md">
                <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Ready to send</span>
              </div>
            </div>

            <div className="bg-[#EDF1E7] rounded-2xl p-6 sm:p-7">
              <h3 className="text-[15.5px] font-semibold text-[#1F2922]">
                A proposal, not a commitment.
              </h3>
              <p className="mt-2.5 text-[13px] leading-[1.6] text-[#5E6860]">
                {partner.firstName} can accept, decline, or suggest a new time. Once
                accepted, your session will appear in Upcoming.
              </p>
              <p className="mt-5 text-[11.5px] text-[#5E6860]">
                Campus time (EST) · Only visible to {partner.firstName}
              </p>
            </div>
          </aside>
        </div>

        {/* Footer Action Bar */}
        <div className="mt-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-[12px] text-[#646E66]">
            Save a little time for introductions, too.
          </p>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onCancel}
              className="bg-white hover:bg-[#F5F7F2] border border-[#D8DDD4] text-[#1F2922] text-[13px] font-medium px-5 py-2.5 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={sending}
              className="inline-flex items-center gap-1.5 bg-[#1E5638] hover:bg-[#16422B] disabled:opacity-70 text-white text-[13px] font-medium px-5 py-2.5 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>{sending ? 'Sending...' : 'Send study proposal'}</span>
              <ArrowUpRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </form>
    </main>
  );
}
