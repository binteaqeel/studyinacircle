import { useState } from 'react';
import { ArrowRight, ArrowUpRight, Check, X } from 'lucide-react';
import {
  TIME_OPTIONS,
  formatShortDate,
  getDateParts,
  getTodayIsoDate,
} from '../data/sessions';
import { StudySessionRecord } from '../types/study';
import { Avatar } from '../components/Avatar';

interface SessionsScreenProps {
  incoming: StudySessionRecord[];
  sent: StudySessionRecord[];
  upcoming: StudySessionRecord[];
  initialTab?: 'incoming' | 'sent' | 'upcoming';
  onFindPartner: () => void;
  onAccept: (sessionId: number) => void;
  onDecline: (sessionId: number) => void;
  onReschedule: (
    sessionId: number,
    updates: { date: string; startTime: string; endTime: string; locationDetail: string }
  ) => void;
  onCancelSent: (sessionId: number) => void;
  onComplete: (sessionId: number) => void;
}

export function SessionsScreen({
  incoming,
  sent,
  upcoming,
  initialTab = 'incoming',
  onFindPartner,
  onAccept,
  onDecline,
  onReschedule,
  onCancelSent,
  onComplete,
}: SessionsScreenProps) {
  const [activeTab, setActiveTab] = useState<'incoming' | 'sent' | 'upcoming'>(initialTab);
  const [rescheduleId, setRescheduleId] = useState<number | null>(null);
  const [rescheduleDraft, setRescheduleDraft] = useState(() => ({
    date: getTodayIsoDate(),
    startTime: '2:00 PM',
    endTime: '3:30 PM',
    locationDetail: '',
  }));
  const [agendaModal, setAgendaModal] = useState<StudySessionRecord | null>(null);

  const featuredUpcoming = upcoming[0] ?? null;
  const featuredSent = sent[0] ?? null;
  const dateParts = featuredUpcoming ? getDateParts(featuredUpcoming.date) : null;

  function openReschedule(session: StudySessionRecord) {
    setRescheduleId((prev) => (prev === session.id ? null : session.id));
    setRescheduleDraft({
      date: session.date,
      startTime: session.startTime,
      endTime: session.endTime,
      locationDetail: session.locationDetail,
    });
  }

  function submitReschedule(sessionId: number) {
    onReschedule(sessionId, rescheduleDraft);
    setRescheduleId(null);
  }

  const currentSubtitle =
    activeTab === 'incoming'
      ? incoming.length === 0
        ? 'All caught up on incoming invitations.'
        : `${incoming.length === 1 ? 'One invitation' : `${incoming.length} invitations`}, a few new possibilities.`
      : activeTab === 'sent'
      ? sent.length === 0
        ? 'You have no pending study proposals.'
        : `${sent.length} pending ${sent.length === 1 ? 'proposal' : 'proposals'} waiting for a reply.`
      : upcoming.length === 0
      ? 'No upcoming sessions confirmed yet.'
      : `${upcoming.length} confirmed ${upcoming.length === 1 ? 'session' : 'sessions'} on your calendar.`;

  return (
    <main className="max-w-[1280px] mx-auto px-6 sm:px-10 py-8 lg:py-10">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5">
        <div>
          <p className="text-[11px] font-bold tracking-[0.06em] uppercase text-[#1D5639]">
            GOOD PLANS. GREAT COMPANY.
          </p>
          <h1
            className="font-editorial text-[34px] sm:text-[42px] leading-[1.15] font-normal text-[#1F2922] mt-2"
            style={{ textWrap: 'balance' }}
          >
            Your next chapter of progress.
          </h1>
          <p className="mt-2.5 text-[15px] text-[#5E6860]">
            A home for every invite, shared agenda, and upcoming session.
          </p>
        </div>

        <button
          type="button"
          onClick={onFindPartner}
          className="inline-flex items-center justify-center gap-1.5 bg-[#1E5638] hover:bg-[#16422B] text-white text-[13px] font-medium px-5 py-2.5 rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer"
        >
          <span>Find a study partner</span>
          <ArrowUpRight className="w-4 h-4" />
        </button>
      </div>

      {/* Main 2-Column Content */}
      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        {/* Left Tabs & Session List */}
        <section className="lg:col-span-8">
          {/* Tab Bar */}
          <div className="flex items-center gap-8 border-b border-[#E3E5DC]">
            {(
              [
                { id: 'incoming', label: 'Incoming', count: incoming.length },
                { id: 'sent', label: 'Sent', count: sent.length },
                { id: 'upcoming', label: 'Upcoming', count: upcoming.length },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setRescheduleId(null);
                    setActiveTab(tab.id);
                  }}
                  className={`pb-3 text-[14px] flex items-center gap-2 border-b-2 transition-colors whitespace-nowrap cursor-pointer -mb-[1px] ${
                    active
                      ? 'border-[#1D5639] text-[#1D5639] font-semibold'
                      : 'border-transparent text-[#5E6860] hover:text-[#1F2922] font-medium'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="tabular-nums opacity-85">{tab.count}</span>
                </button>
              );
            })}
          </div>

          <p className="mt-5 text-[12.5px] text-[#5E6860]">{currentSubtitle}</p>

          {/* Cards List */}
          <div className="mt-4 space-y-4">
            {activeTab === 'incoming' && incoming.length === 0 && (
              <div className="bg-white border border-[#E3E5DC] rounded-2xl p-9 text-center">
                <p className="font-editorial text-[22px] text-[#1F2922]">
                  No incoming invites right now.
                </p>
                <p className="mt-2 text-[13px] text-[#5E6860]">
                  Reach out to a classmate from Discover to start a new study session.
                </p>
              </div>
            )}

            {activeTab === 'incoming' &&
              incoming.map((session) => {
                const isRescheduling = rescheduleId === session.id;
                return (
                  <article
                    key={session.id}
                    className="bg-white border border-[#E3E5DC] rounded-2xl p-6"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <Avatar
                          src={session.partnerAvatarUrl ?? undefined}
                          name={session.partnerName}
                          initials={session.partnerInitials}
                          bgColor={session.partnerAvatarBg}
                          textColor={session.partnerAvatarText}
                          sizeClass="w-11 h-11"
                        />
                        <div>
                          <p className="text-[14.5px] font-semibold text-[#1F2922]">
                            {session.partnerName}
                          </p>
                          <p className="text-[12px] text-[#646E66]">
                            {session.status === 'rescheduled'
                              ? 'New time proposed'
                              : 'Wants to study with you'}
                          </p>
                        </div>
                      </div>
                      <span className="text-[11.5px] text-[#646E66] whitespace-nowrap">
                        {session.relativeTime || 'Recently'}
                      </span>
                    </div>

                    <h2 className="font-editorial text-[24px] leading-snug text-[#1F2922] mt-4 font-normal">
                      {session.title}
                    </h2>

                    <div className="mt-3 flex flex-wrap items-center gap-3">
                      <span className="bg-[#EBF0E6] text-[#1D5639] text-[11.5px] font-medium px-3 py-1 rounded-md whitespace-nowrap">
                        {session.courseCode} · {session.courseName}
                      </span>
                      <span className="text-[12.5px] font-medium text-[#1F2922] tabular-nums">
                        {formatShortDate(session.date)} · {session.startTime}–
                        {session.endTime}
                      </span>
                    </div>

                    <p className="mt-3 text-[12px] text-[#646E66]">
                      {session.locationType === 'Online'
                        ? `Online · ${session.locationDetail}`
                        : session.locationDetail}
                    </p>

                    <div className="mt-3 flex flex-col md:flex-row md:items-end justify-between gap-4">
                      <p className="text-[12.5px] text-[#5E6860] leading-relaxed max-w-md whitespace-pre-line">
                        {session.agenda}
                      </p>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onDecline(session.id)}
                          className="bg-white hover:bg-[#F7F7F3] border border-[#D8DDD4] text-[#1F2922] text-[12px] font-medium px-4 py-2 rounded-lg transition-colors cursor-pointer"
                        >
                          Decline
                        </button>
                        <button
                          type="button"
                          onClick={() => openReschedule(session)}
                          className="bg-white hover:bg-[#F7F7F3] border border-[#D8DDD4] text-[#1F2922] text-[12px] font-medium px-4 py-2 rounded-lg transition-colors cursor-pointer"
                        >
                          Reschedule
                        </button>
                        <button
                          type="button"
                          onClick={() => onAccept(session.id)}
                          className="bg-[#1E5638] hover:bg-[#16422B] text-white text-[12px] font-medium px-4 py-2 rounded-lg transition-colors cursor-pointer"
                        >
                          Accept
                        </button>
                      </div>
                    </div>

                    {isRescheduling && (
                      <div className="mt-5 pt-5 border-t border-[#ECEEE7] grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                        <div>
                          <label className="block text-[11px] font-semibold text-[#5E6860] mb-1">
                            New date
                          </label>
                          <input
                            type="date"
                            value={rescheduleDraft.date}
                            min={getTodayIsoDate()}
                            onChange={(e) =>
                              setRescheduleDraft((d) => ({ ...d, date: e.target.value }))
                            }
                            className="w-full bg-[#FAF9F5] border border-[#D8DDD4] rounded-lg px-2.5 py-2 text-[12px] text-[#1F2922]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[#5E6860] mb-1">
                            Start
                          </label>
                          <select
                            value={rescheduleDraft.startTime}
                            onChange={(e) =>
                              setRescheduleDraft((d) => ({
                                ...d,
                                startTime: e.target.value,
                              }))
                            }
                            className="w-full bg-[#FAF9F5] border border-[#D8DDD4] rounded-lg px-2.5 py-2 text-[12px]"
                          >
                            {TIME_OPTIONS.map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[#5E6860] mb-1">
                            End
                          </label>
                          <select
                            value={rescheduleDraft.endTime}
                            onChange={(e) =>
                              setRescheduleDraft((d) => ({
                                ...d,
                                endTime: e.target.value,
                              }))
                            }
                            className="w-full bg-[#FAF9F5] border border-[#D8DDD4] rounded-lg px-2.5 py-2 text-[12px]"
                          >
                            {TIME_OPTIONS.map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                        </div>
                        <button
                          type="button"
                          onClick={() => submitReschedule(session.id)}
                          className="bg-[#1D5639] hover:bg-[#16422B] text-white text-[12px] font-medium py-2 px-3 rounded-lg cursor-pointer"
                        >
                          Save new time
                        </button>
                      </div>
                    )}
                  </article>
                );
              })}

            {activeTab === 'sent' && sent.length === 0 && (
              <div className="bg-white border border-[#E3E5DC] rounded-2xl p-9 text-center">
                <p className="font-editorial text-[22px] text-[#1F2922]">
                  No pending proposals sent.
                </p>
                <p className="mt-2 text-[13px] text-[#5E6860]">
                  Invite a study partner to propose a shared session agenda.
                </p>
              </div>
            )}

            {activeTab === 'sent' &&
              sent.map((session) => (
                <article
                  key={session.id}
                  className="bg-white border border-[#E3E5DC] rounded-2xl p-6"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <Avatar
                        src={session.partnerAvatarUrl ?? undefined}
                        name={session.partnerName}
                        initials={session.partnerInitials}
                        bgColor={session.partnerAvatarBg}
                        textColor={session.partnerAvatarText}
                        sizeClass="w-11 h-11"
                      />
                      <div>
                        <p className="text-[14.5px] font-semibold text-[#1F2922]">
                          {session.partnerName}
                        </p>
                        <p className="text-[12px] text-[#646E66]">Proposal sent</p>
                      </div>
                    </div>

                    <span className="bg-[#F3EAD8] text-[#6B532C] text-[11.5px] font-medium px-3 py-1 rounded-md whitespace-nowrap">
                      {session.status === 'rescheduled' ? 'Rescheduled' : 'Pending'}
                    </span>
                  </div>

                  <h2 className="font-editorial text-[24px] leading-snug text-[#1F2922] mt-4 font-normal">
                    {session.title}
                  </h2>

                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <span className="bg-[#EBF0E6] text-[#1D5639] text-[11.5px] font-medium px-3 py-1 rounded-md">
                      {session.courseCode} · {session.courseName}
                    </span>
                    <span className="text-[12.5px] font-medium text-[#1F2922] tabular-nums">
                      {formatShortDate(session.date)} · {session.startTime}–
                      {session.endTime}
                    </span>
                  </div>

                  <p className="mt-3 text-[12px] text-[#646E66]">
                    {session.locationDetail}
                  </p>

                  <div className="mt-4 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                    <p className="text-[12.5px] text-[#5E6860] whitespace-pre-line max-w-md">
                      {session.agenda}
                    </p>
                    <button
                      type="button"
                      onClick={() => onCancelSent(session.id)}
                      className="bg-white hover:bg-[#F7F7F3] border border-[#D8DDD4] text-[#5E6860] hover:text-[#1F2922] text-[12px] font-medium px-4 py-2 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Cancel request
                    </button>
                  </div>
                </article>
              ))}

            {activeTab === 'upcoming' && upcoming.length === 0 && (
              <div className="bg-white border border-[#E3E5DC] rounded-2xl p-9 text-center">
                <p className="font-editorial text-[22px] text-[#1F2922]">
                  Nothing confirmed on your calendar yet.
                </p>
                <p className="mt-2 text-[13px] text-[#5E6860]">
                  Accept an incoming invitation to schedule your next session.
                </p>
              </div>
            )}

            {activeTab === 'upcoming' &&
              upcoming.map((session) => (
                <article
                  key={session.id}
                  className="bg-white border border-[#E3E5DC] rounded-2xl p-6"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <Avatar
                        src={session.partnerAvatarUrl ?? undefined}
                        name={session.partnerName}
                        initials={session.partnerInitials}
                        bgColor={session.partnerAvatarBg}
                        textColor={session.partnerAvatarText}
                        sizeClass="w-11 h-11"
                      />
                      <div>
                        <p className="text-[14.5px] font-semibold text-[#1F2922]">
                          With {session.partnerName}
                        </p>
                        <p className="text-[12px] text-[#1D5639] font-medium inline-flex items-center gap-1">
                          <Check className="w-3.5 h-3.5" />
                          <span>Confirmed</span>
                        </p>
                      </div>
                    </div>

                    <span className="bg-[#DCE9C6] text-[#1D5639] text-[11.5px] font-medium px-3 py-1 rounded-md whitespace-nowrap">
                      {session.courseCode} · {session.courseName}
                    </span>
                  </div>

                  <h2 className="font-editorial text-[24px] leading-snug text-[#1F2922] mt-4 font-normal">
                    {session.title}
                  </h2>

                  <p className="mt-2 text-[13px] text-[#1F2922] tabular-nums">
                    {formatShortDate(session.date)} · {session.startTime}–
                    {session.endTime} · {session.locationDetail}
                  </p>

                  <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setAgendaModal(session)}
                      className="bg-white hover:bg-[#F7F7F3] border border-[#D8DDD4] text-[#1F2922] text-[12px] font-medium px-4 py-2 rounded-lg transition-colors cursor-pointer"
                    >
                      Review agenda
                    </button>
                    <button
                      type="button"
                      onClick={() => onComplete(session.id)}
                      className="bg-[#1E5638] hover:bg-[#16422B] text-white text-[12px] font-medium px-4 py-2 rounded-lg transition-colors cursor-pointer"
                    >
                      Mark completed
                    </button>
                  </div>
                </article>
              ))}
          </div>
        </section>

        {/* Right Highlight Sidebar */}
        <aside className="lg:col-span-4 space-y-5">
          {/* Dark Green Featured Calendar Card */}
          <div className="bg-[#1D5639] text-white rounded-2xl p-6 sm:p-7">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[10.5px] font-bold tracking-[0.06em] uppercase text-[#C9DEC9]">
                ON YOUR CALENDAR
              </span>
              <span className="bg-[#DCE9C6] text-[#1D5639] text-[11px] font-semibold px-3 py-1 rounded-md">
                {featuredUpcoming ? 'Confirmed' : 'Open'}
              </span>
            </div>

            {featuredUpcoming && dateParts ? (
              <>
                <div className="mt-5 flex items-center gap-4">
                  <span className="font-editorial text-[46px] leading-none text-white tabular-nums">
                    {dateParts.dayNum}
                  </span>
                  <div className="text-[11px] font-semibold tracking-[0.04em] uppercase text-[#DFECE0] leading-snug">
                    <p>{dateParts.weekday}</p>
                    <p>{dateParts.monthYear}</p>
                  </div>
                </div>

                <h3 className="font-editorial text-[26px] leading-[1.2] text-white mt-5 font-normal">
                  {featuredUpcoming.title}
                </h3>
                <p className="mt-1.5 text-[12px] text-[#C9DEC9]">
                  {featuredUpcoming.courseCode} · {featuredUpcoming.courseName}
                </p>

                <div className="mt-5 flex items-center gap-3">
                  <Avatar
                    src={featuredUpcoming.partnerAvatarUrl ?? undefined}
                    name={featuredUpcoming.partnerName}
                    initials={featuredUpcoming.partnerInitials}
                    bgColor="#DCE9C6"
                    textColor="#1D5639"
                    sizeClass="w-10 h-10"
                  />
                  <span className="text-[13.5px] font-medium text-white">
                    With {featuredUpcoming.partnerName}
                  </span>
                </div>

                <p className="mt-4 text-[12px] text-[#DFECE0] tabular-nums">
                  {featuredUpcoming.startTime}–{featuredUpcoming.endTime} ·{' '}
                  {featuredUpcoming.locationDetail}
                </p>

                <button
                  type="button"
                  onClick={() => setAgendaModal(featuredUpcoming)}
                  className="mt-5 w-full bg-white hover:bg-[#F4F6F0] text-[#1D5639] text-[13px] font-semibold py-3 px-4 rounded-lg inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <span>Review agenda</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </>
            ) : (
              <div className="mt-5">
                <p className="font-editorial text-[24px] leading-snug text-white">
                  Your week is wide open.
                </p>
                <p className="mt-2 text-[13px] text-[#DFECE0]">
                  Accept an invite or reach out to a peer to put your next session on
                  the calendar.
                </p>
                <button
                  type="button"
                  onClick={onFindPartner}
                  className="mt-5 w-full bg-white hover:bg-[#F4F6F0] text-[#1D5639] text-[13px] font-semibold py-2.5 px-4 rounded-lg transition-colors cursor-pointer"
                >
                  Browse study partners
                </button>
              </div>
            )}
          </div>

          {/* Waiting for a Reply Card */}
          <div className="bg-white border border-[#E3E5DC] rounded-2xl p-6">
            <p className="text-[10.5px] font-bold tracking-[0.06em] uppercase text-[#5E6860]">
              WAITING FOR A REPLY
            </p>

            {featuredSent ? (
              <>
                <div className="mt-4 flex items-center gap-3">
                  <Avatar
                    src={featuredSent.partnerAvatarUrl ?? undefined}
                    name={featuredSent.partnerName}
                    initials={featuredSent.partnerInitials}
                    bgColor={featuredSent.partnerAvatarBg}
                    textColor={featuredSent.partnerAvatarText}
                    sizeClass="w-10 h-10"
                  />
                  <span className="text-[15px] font-semibold text-[#1F2922]">
                    {featuredSent.partnerName}
                  </span>
                </div>

                <p className="mt-4 text-[16px] font-medium text-[#1F2922]">
                  {featuredSent.title}
                </p>
                <p className="mt-1 text-[12px] text-[#646E66] tabular-nums">
                  {formatShortDate(featuredSent.date)} · {featuredSent.startTime}–
                  {featuredSent.endTime}
                </p>

                <div className="mt-5 flex items-center justify-between gap-2">
                  <span className="bg-[#F3EAD8] text-[#6B532C] text-[11px] font-medium px-3 py-1 rounded-md">
                    Pending
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveTab('sent')}
                    className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#1D5639] hover:underline cursor-pointer"
                  >
                    <span>View sent request</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </>
            ) : (
              <p className="mt-3 text-[13px] text-[#5E6860]">
                All sent proposals have been answered.
              </p>
            )}
          </div>
        </aside>
      </div>

      <p className="mt-6 text-[12px] text-[#646E66]">
        Plans change. A quick reschedule keeps everyone on the same page.
      </p>

      {/* Review Agenda Modal */}
      {agendaModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Session agenda"
          className="fixed inset-0 z-50 bg-[#1F2922]/40 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div className="bg-white border border-[#E3E5DC] rounded-2xl max-w-md w-full p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[11px] font-bold tracking-[0.06em] uppercase text-[#1D5639]">
                  {agendaModal.courseCode} · {agendaModal.courseName}
                </p>
                <h3 className="font-editorial text-[26px] leading-tight text-[#1F2922] mt-1">
                  {agendaModal.title}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close agenda"
                onClick={() => setAgendaModal(null)}
                className="text-[#5E6860] hover:text-[#1F2922] p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="mt-3 text-[12.5px] text-[#5E6860] tabular-nums">
              With {agendaModal.partnerName} · {formatShortDate(agendaModal.date)},{' '}
              {agendaModal.startTime}–{agendaModal.endTime}
            </p>
            <p className="text-[12.5px] text-[#5E6860] mt-0.5">
              {agendaModal.locationDetail}
            </p>

            <div className="mt-4 pt-4 border-t border-[#ECEEE7]">
              <p className="text-[12px] font-semibold text-[#1F2922] mb-2">
                Shared agenda
              </p>
              <p className="text-[13px] leading-[1.65] text-[#2F3A32] whitespace-pre-line">
                {agendaModal.agenda}
              </p>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setAgendaModal(null)}
                className="bg-white hover:bg-[#F5F7F2] border border-[#D8DDD4] text-[#1F2922] text-[12.5px] font-medium px-4 py-2 rounded-lg cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  onComplete(agendaModal.id);
                  setAgendaModal(null);
                }}
                className="bg-[#1E5638] hover:bg-[#16422B] text-white text-[12.5px] font-medium px-4 py-2 rounded-lg cursor-pointer"
              >
                Mark completed
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
