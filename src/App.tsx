import { useState, useEffect, useCallback } from 'react';
import { Check, X } from 'lucide-react';
import { calculateDurationMinutes, getTodayIsoDate } from './data/sessions';
import {
  CourseOption,
  ScreenId,
  StudyPartner,
  StudyProfileSetup,
  StudyRequestDraft,
  StudySessionRecord,
} from './types/study';
import {
  AuthUserPayload,
  apiCancelSession,
  apiCheckHealth,
  apiCreateCourse,
  apiCreateSession,
  apiFetchCourses,
  apiFetchPartners,
  apiFetchSessions,
  apiLogin,
  apiLogout,
  apiRegister,
  apiSaveProfile,
  apiUpdateSession,
  setAuthToken,
} from './services/api';
import { Navbar } from './components/Navbar';
import { AuthScreen } from './screens/AuthScreen';
import { SetupProfileScreen } from './screens/SetupProfileScreen';
import { DiscoverScreen } from './screens/DiscoverScreen';
import { StudentProfileScreen } from './screens/StudentProfileScreen';
import { BuildRequestScreen } from './screens/BuildRequestScreen';
import { SessionsScreen } from './screens/SessionsScreen';
import { HistoryScreen } from './screens/HistoryScreen';

function emptyProfile(): StudyProfileSetup {
  return {
    semester: 'Semester 1',
    degreeProgram: '',
    year: '1st year',
    major: '',
    bioShort: '',
    quote: '',
    locationMode: 'On campus + online',
    courses: [],
    intent: 'Learn together',
    goals: [],
    availability: [],
  };
}

function profileFromUser(user: AuthUserPayload): StudyProfileSetup {
  return {
    semester: user.semester || 'Semester 1',
    degreeProgram: user.degreeProgram || '',
    year: user.year || '1st year',
    major: user.major || '',
    bioShort: user.bioShort || '',
    quote: user.quote || '',
    locationMode: user.locationMode || 'On campus + online',
    courses: user.courses.map((c) => ({
      code: c.code,
      name: c.name,
      needsHelp: c.needsHelp,
      canHelp: c.canHelp,
    })),
    intent: user.intent || 'Learn together',
    goals: Array.isArray(user.goals) ? user.goals : [],
    availability: Array.isArray(user.availability) ? user.availability : [],
  };
}

function makeInitialDraft(
  partner: StudyPartner,
  courses: CourseOption[],
  selectedBlockLabel?: string
): StudyRequestDraft {
  const courseCode =
    partner.primaryCourseCode || partner.courses[0] || courses[0]?.code || '';
  const defaultTopic =
    partner.sharedCourses[0]?.needsHelp || partner.topics[0] || '';

  return {
    partnerId: partner.id,
    courseCode,
    targetTopic: defaultTopic,
    title: '',
    agenda: selectedBlockLabel ? `Preferred slot: ${selectedBlockLabel}\n` : '',
    date: getTodayIsoDate(),
    startTime: '2:00 PM',
    endTime: '3:30 PM',
    locationType: partner.locationMode === 'Online' ? 'Online' : 'On campus',
    locationDetail:
      partner.locationMode === 'Online' ? 'Meeting link after acceptance' : '',
  };
}

export default function App() {
  const [screen, setScreen] = useState<ScreenId>('welcome');
  const [userName, setUserName] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [userProfile, setUserProfile] = useState<StudyProfileSetup>(emptyProfile);
  const [courses, setCourses] = useState<CourseOption[]>([]);
  const [topics, setTopics] = useState<string[]>(['All topics']);
  const [partners, setPartners] = useState<StudyPartner[]>([]);
  const [selectedPartnerId, setSelectedPartnerId] = useState<string | null>(null);
  const [requestDraft, setRequestDraft] = useState<StudyRequestDraft | null>(null);
  const [sessionsTab, setSessionsTab] = useState<'incoming' | 'sent' | 'upcoming'>('incoming');
  const [incoming, setIncoming] = useState<StudySessionRecord[]>([]);
  const [sent, setSent] = useState<StudySessionRecord[]>([]);
  const [upcoming, setUpcoming] = useState<StudySessionRecord[]>([]);
  const [history, setHistory] = useState<StudySessionRecord[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [sendingRequest, setSendingRequest] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [screen, selectedPartnerId]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 4000);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  useEffect(() => {
    let cancelled = false;
    apiCheckHealth().then((res) => {
      if (cancelled) return;
      if (!res.ok) {
        setDbError(
          res.error || 'MongoDB is not connected. Set MONGODB_URI and restart the server.'
        );
      } else {
        setDbError(null);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const syncFromDatabase = useCallback(async () => {
    setLoadingData(true);
    const [coursesRes, partnersRes, sessionsRes] = await Promise.all([
      apiFetchCourses(),
      apiFetchPartners(),
      apiFetchSessions(),
    ]);
    setLoadingData(false);

    if (coursesRes.ok && coursesRes.data) {
      setCourses(coursesRes.data.courses);
      setTopics(
        coursesRes.data.topics.length > 0 ? coursesRes.data.topics : ['All topics']
      );
    } else if (coursesRes.error) {
      setToastMessage(coursesRes.error);
    }

    if (partnersRes.ok && partnersRes.data) {
      setPartners(partnersRes.data.partners);
    } else if (partnersRes.error) {
      setToastMessage(partnersRes.error);
    }

    if (sessionsRes.ok && sessionsRes.data) {
      setIncoming(sessionsRes.data.incoming);
      setSent(sessionsRes.data.sent);
      setUpcoming(sessionsRes.data.upcoming);
      setHistory(sessionsRes.data.history);
    } else if (sessionsRes.error) {
      setToastMessage(sessionsRes.error);
    }
  }, []);

  const selectedPartner =
    (selectedPartnerId ? partners.find((p) => p.id === selectedPartnerId) : undefined) ??
    null;

  const invitedPartnerIds = sent.map((s) => s.partnerId);

  async function handleAuthSubmit(payload: {
    kind: 'register' | 'login';
    fullName: string;
    email: string;
    password: string;
  }): Promise<string | null> {
    const result =
      payload.kind === 'register'
        ? await apiRegister({
            fullName: payload.fullName,
            email: payload.email,
            password: payload.password,
          })
        : await apiLogin({
            email: payload.email,
            password: payload.password,
          });

    if (!result.ok || !result.data) {
      return result.error || 'Authentication failed. Please verify MongoDB is connected.';
    }

    const { token, user } = result.data;
    setAuthToken(token);
    setDbError(null);
    setUserName(user.fullName);
    setUserEmail(user.email);
    setUserProfile(profileFromUser(user));
    setSelectedPartnerId(null);
    setRequestDraft(null);
    await syncFromDatabase();

    if (payload.kind === 'register' || !user.profileCompleted) {
      setScreen('setup');
      setToastMessage(`Welcome, ${user.fullName}. Set up your study profile to get started.`);
    } else {
      setScreen('discover');
      setToastMessage(`Signed in as ${user.fullName}.`);
    }
    return null;
  }

  async function handleAddCourseToDb(newCourse: {
    code: string;
    name: string;
    topics: string[];
  }): Promise<CourseOption | null> {
    const res = await apiCreateCourse(newCourse);
    if (!res.ok || !res.data?.course) {
      setToastMessage(res.error || 'Failed to add course to MongoDB.');
      return null;
    }
    const created = res.data.course;
    setCourses((prev) => {
      if (prev.some((c) => c.code === created.code)) return prev;
      return [...prev, created].sort((a, b) => a.code.localeCompare(b.code));
    });
    if (created.topics.length > 0) {
      setTopics((prev) => {
        const set = new Set(prev.filter((t) => t !== 'All topics'));
        created.topics.forEach((t) => set.add(t));
        return ['All topics', ...Array.from(set).sort()];
      });
    }
    setToastMessage(`Saved ${created.code} to the course catalog.`);
    return created;
  }

  async function handleCompleteSetup(profile: StudyProfileSetup) {
    setSavingProfile(true);
    const res = await apiSaveProfile(profile);
    setSavingProfile(false);

    if (!res.ok || !res.data) {
      setToastMessage(res.error || 'Could not save study profile to MongoDB.');
      return;
    }

    setUserProfile(profileFromUser(res.data.user));
    await syncFromDatabase();
    setToastMessage('Study profile saved to MongoDB.');
    setScreen('discover');
  }

  function handleViewProfile(partnerId: string) {
    setSelectedPartnerId(partnerId);
    setScreen('profile');
  }

  function handleOpenRequestBuilder(partner: StudyPartner, selectedBlockLabel?: string) {
    setSelectedPartnerId(partner.id);
    setRequestDraft(makeInitialDraft(partner, courses, selectedBlockLabel));
    setScreen('request');
  }

  async function handleSendProposal(draft: StudyRequestDraft & { durationMinutes: number }) {
    if (!selectedPartner) {
      setScreen('discover');
      return;
    }

    setSendingRequest(true);
    const res = await apiCreateSession(draft);
    setSendingRequest(false);

    if (!res.ok || !res.data?.session) {
      setToastMessage(res.error || 'Could not save study proposal to MongoDB.');
      return;
    }

    setSent((prev) => [res.data!.session, ...prev]);
    setSessionsTab('sent');
    setScreen('sessions');
    setToastMessage(`Study proposal sent to ${selectedPartner.name}.`);
  }

  async function handleAcceptSession(sessionId: number) {
    const res = await apiUpdateSession({ id: sessionId, action: 'accept' });
    if (!res.ok || !res.data?.session) {
      setToastMessage(res.error || 'Failed to accept session.');
      return;
    }

    const updated = res.data.session;
    setIncoming((prev) => prev.filter((s) => s.id !== sessionId));
    setUpcoming((prev) => [updated, ...prev]);
    setToastMessage(`Confirmed session with ${updated.partnerName}.`);
  }

  async function handleDeclineSession(sessionId: number) {
    const target = incoming.find((s) => s.id === sessionId);
    if (!target) return;

    const res = await apiUpdateSession({ id: sessionId, action: 'decline' });
    if (!res.ok) {
      setToastMessage(res.error || 'Failed to decline invitation.');
      return;
    }

    setIncoming((prev) => prev.filter((s) => s.id !== sessionId));
    setToastMessage(`Declined invitation from ${target.partnerName}.`);
  }

  async function handleRescheduleSession(
    sessionId: number,
    updates: { date: string; startTime: string; endTime: string; locationDetail: string }
  ) {
    const res = await apiUpdateSession({
      id: sessionId,
      action: 'reschedule',
      ...updates,
    });
    if (!res.ok || !res.data?.session) {
      setToastMessage(res.error || 'Failed to reschedule session.');
      return;
    }

    const updated = res.data.session;
    setIncoming((prev) =>
      prev.map((s) =>
        s.id === sessionId
          ? {
              ...updated,
              durationMinutes:
                updated.durationMinutes ||
                calculateDurationMinutes(updates.startTime, updates.endTime),
            }
          : s
      )
    );
    setToastMessage('Proposed a new study time.');
  }

  async function handleCancelSent(sessionId: number) {
    const target = sent.find((s) => s.id === sessionId);
    if (!target) return;

    const res = await apiCancelSession(sessionId);
    if (!res.ok) {
      setToastMessage(res.error || 'Failed to cancel request.');
      return;
    }

    setSent((prev) => prev.filter((s) => s.id !== sessionId));
    setToastMessage(`Cancelled study request to ${target.partnerName}.`);
  }

  async function handleCompleteSession(sessionId: number) {
    const res = await apiUpdateSession({ id: sessionId, action: 'complete' });
    if (!res.ok || !res.data?.session) {
      setToastMessage(res.error || 'Failed to mark session completed.');
      return;
    }

    const updated = res.data.session;
    setUpcoming((prev) => prev.filter((s) => s.id !== sessionId));
    setHistory((prev) => [updated, ...prev]);
    setToastMessage(`Marked "${updated.title}" as completed.`);
  }

  function handleStudyAgain(session: StudySessionRecord) {
    const found =
      partners.find((p) => p.id === session.partnerId) ??
      partners.find((p) => p.name === session.partnerName);

    if (!found) {
      setToastMessage('Partner profile is currently unavailable.');
      return;
    }

    setSelectedPartnerId(found.id);
    setRequestDraft({
      partnerId: found.id,
      courseCode: session.courseCode,
      targetTopic: session.targetTopic,
      title: session.title,
      agenda: session.agenda,
      date: getTodayIsoDate(),
      startTime: session.startTime,
      endTime: session.endTime,
      locationType: session.locationType,
      locationDetail: session.locationDetail,
    });
    setScreen('request');
  }

  async function handleSignOut() {
    await apiLogout();
    setUserName('');
    setUserEmail('');
    setUserProfile(emptyProfile());
    setCourses([]);
    setTopics(['All topics']);
    setPartners([]);
    setSelectedPartnerId(null);
    setRequestDraft(null);
    setIncoming([]);
    setSent([]);
    setUpcoming([]);
    setHistory([]);
    setScreen('signin');
    setToastMessage('Signed out of StudyCircle.');
  }

  return (
    <div className="min-h-screen bg-[#FAF9F5] text-[#1F2922]">
      <Navbar
        screen={screen}
        userName={userName || 'Account'}
        userEmail={userEmail}
        onNavigate={(nextScreen) => {
          if (nextScreen === 'profile' && !selectedPartner) {
            setScreen('discover');
            return;
          }
          if (nextScreen === 'sessions') {
            setSessionsTab('incoming');
          }
          setScreen(nextScreen);
        }}
        onSignOut={handleSignOut}
      />

      {dbError && (
        <div
          role="alert"
          className="bg-[#FDF3E3] border-b border-[#E5D3B3] text-[#6B532C] px-6 py-2.5 text-center text-[12.5px] font-medium"
        >
          {dbError}
        </div>
      )}

      {screen === 'welcome' && (
        <AuthScreen
          mode="welcome"
          onSwitchMode={(mode) => setScreen(mode)}
          onAuthSubmit={handleAuthSubmit}
          onInfoNotice={(msg) => setToastMessage(msg)}
        />
      )}

      {screen === 'signin' && (
        <AuthScreen
          mode="signin"
          onSwitchMode={(mode) => setScreen(mode)}
          onAuthSubmit={handleAuthSubmit}
          onInfoNotice={(msg) => setToastMessage(msg)}
        />
      )}

      {screen === 'setup' && (
        <SetupProfileScreen
          userName={userName}
          initialProfile={userProfile}
          availableCourses={courses}
          saving={savingProfile}
          onAddCourseToDb={handleAddCourseToDb}
          onComplete={handleCompleteSetup}
        />
      )}

      {screen === 'discover' && (
        <DiscoverScreen
          partners={partners}
          courses={courses}
          topics={topics}
          invitedPartnerIds={invitedPartnerIds}
          loading={loadingData}
          onViewProfile={handleViewProfile}
          onInvitePartner={(partner) => handleOpenRequestBuilder(partner)}
          onGoSetup={() => setScreen('setup')}
        />
      )}

      {screen === 'profile' && selectedPartner && (
        <StudentProfileScreen
          partner={selectedPartner}
          isInvited={invitedPartnerIds.includes(selectedPartner.id)}
          onBack={() => setScreen('discover')}
          onInvite={(partner, block) => handleOpenRequestBuilder(partner, block)}
        />
      )}

      {screen === 'profile' && !selectedPartner && (
        <main className="max-w-[720px] mx-auto px-6 py-16 text-center">
          <h1 className="font-editorial text-[30px] text-[#1F2922]">
            No student selected.
          </h1>
          <p className="mt-2 text-[14px] text-[#5E6860]">
            Return to Discover to browse student profiles stored in MongoDB.
          </p>
          <button
            type="button"
            onClick={() => setScreen('discover')}
            className="mt-6 bg-[#1E5638] hover:bg-[#16422B] text-white text-[13px] font-medium px-5 py-2.5 rounded-lg cursor-pointer"
          >
            Back to Discover
          </button>
        </main>
      )}

      {screen === 'request' && selectedPartner && requestDraft && (
        <BuildRequestScreen
          partner={selectedPartner}
          courses={courses}
          initialDraft={requestDraft}
          sending={sendingRequest}
          onBack={() => setScreen('profile')}
          onCancel={() => setScreen('profile')}
          onSubmit={handleSendProposal}
        />
      )}

      {screen === 'sessions' && (
        <SessionsScreen
          incoming={incoming}
          sent={sent}
          upcoming={upcoming}
          initialTab={sessionsTab}
          onFindPartner={() => setScreen('discover')}
          onAccept={handleAcceptSession}
          onDecline={handleDeclineSession}
          onReschedule={handleRescheduleSession}
          onCancelSent={handleCancelSent}
          onComplete={handleCompleteSession}
        />
      )}

      {screen === 'history' && (
        <HistoryScreen
          sessions={history}
          courses={courses}
          onStudyAgain={handleStudyAgain}
        />
      )}

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-3 bg-[#1F2922] text-white text-[13px] px-4 py-3 rounded-xl shadow-lg max-w-sm"
        >
          <Check className="w-4 h-4 text-[#DCE9C6] shrink-0" />
          <span className="leading-snug">{toastMessage}</span>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setToastMessage(null)}
            className="text-white/70 hover:text-white ml-1 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
