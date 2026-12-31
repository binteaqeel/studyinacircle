import { useState } from 'react';
import { ArrowRight, Check, ChevronDown, Plus, X } from 'lucide-react';
import {
  AvailabilitySlot,
  CourseOption,
  EnrolledCourseInput,
  LocationMode,
  StudyIntent,
  StudyProfileSetup,
} from '../types/study';

interface SetupProfileScreenProps {
  userName: string;
  initialProfile: StudyProfileSetup;
  availableCourses: CourseOption[];
  saving?: boolean;
  onAddCourseToDb: (course: { code: string; name: string; topics: string[] }) => Promise<CourseOption | null>;
  onComplete: (profile: StudyProfileSetup) => void;
}

const SEMESTERS = [
  'Semester 1',
  'Semester 2',
  'Semester 3',
  'Semester 4',
  'Semester 5',
  'Semester 6',
  'Semester 7',
  'Semester 8',
];
const YEARS = ['1st year', '2nd year', '3rd year', '4th year', 'Graduate'];
const INTENT_OPTIONS: StudyIntent[] = ['Learn together', 'Get help', 'Offer help'];
const LOCATION_OPTIONS: LocationMode[] = ['On campus + online', 'On campus', 'Online'];
const GOAL_OPTIONS = ['Prepare for exams', 'Practice problem sets', 'Build a routine'];
const DAYS: Array<AvailabilitySlot['dayShort']> = ['MON', 'TUE', 'WED', 'THU', 'FRI'];
const DAY_LABELS: Record<AvailabilitySlot['dayShort'], string> = {
  MON: 'Mon',
  TUE: 'Tue',
  WED: 'Wed',
  THU: 'Thu',
  FRI: 'Fri',
};
const SLOTS: Array<{ key: AvailabilitySlot['slotKey']; label: string }> = [
  { key: 'morning', label: '9 AM–12 PM' },
  { key: 'afternoon', label: '1–5 PM' },
];

export function SetupProfileScreen({
  userName,
  initialProfile,
  availableCourses,
  saving = false,
  onAddCourseToDb,
  onComplete,
}: SetupProfileScreenProps) {
  const [profile, setProfile] = useState<StudyProfileSetup>(initialProfile);
  const [addingCourse, setAddingCourse] = useState(false);
  const [newCourseCode, setNewCourseCode] = useState('');
  const [newCourseName, setNewCourseName] = useState('');
  const [newNeedsHelp, setNewNeedsHelp] = useState('');
  const [newCanHelp, setNewCanHelp] = useState('');
  const [courseErr, setCourseErr] = useState<string | null>(null);
  const [creatingCourse, setCreatingCourse] = useState(false);

  const firstName = userName.trim().split(/\s+/)[0] || 'Student';
  const unaddedCatalog = availableCourses.filter(
    (c) => !profile.courses.some((enrolled) => enrolled.code === c.code)
  );

  function removeCourse(code: string) {
    setProfile((prev) => ({
      ...prev,
      courses: prev.courses.filter((c) => c.code !== code),
    }));
  }

  function addExistingCourse(option: CourseOption) {
    if (!profile.courses.some((c) => c.code === option.code)) {
      const item: EnrolledCourseInput = {
        code: option.code,
        name: option.shortName,
        needsHelp: '',
        canHelp: '',
      };
      setProfile((prev) => ({ ...prev, courses: [...prev.courses, item] }));
    }
    setAddingCourse(false);
  }

  async function handleCreateCustomCourse() {
    setCourseErr(null);
    const code = newCourseCode.trim().toUpperCase();
    const name = newCourseName.trim();
    if (!code || !name) {
      setCourseErr('Enter both a course code (e.g. CS 201) and name.');
      return;
    }

    setCreatingCourse(true);
    const topics = [newNeedsHelp.trim(), newCanHelp.trim()].filter(Boolean);
    const saved = await onAddCourseToDb({ code, name, topics });
    setCreatingCourse(false);

    if (!saved) return;
    setProfile((prev) => {
      if (prev.courses.some((c) => c.code === saved.code)) return prev;
      return {
        ...prev,
        courses: [
          ...prev.courses,
          {
            code: saved.code,
            name: saved.shortName,
            needsHelp: newNeedsHelp.trim(),
            canHelp: newCanHelp.trim(),
          },
        ],
      };
    });
    setNewCourseCode('');
    setNewCourseName('');
    setNewNeedsHelp('');
    setNewCanHelp('');
    setAddingCourse(false);
  }

  function toggleGoal(goal: string) {
    setProfile((prev) => ({
      ...prev,
      goals: prev.goals.includes(goal)
        ? prev.goals.filter((g) => g !== goal)
        : [...prev.goals, goal],
    }));
  }

  function isSlotSelected(
    dayShort: AvailabilitySlot['dayShort'],
    slotKey: AvailabilitySlot['slotKey']
  ) {
    return profile.availability.some(
      (s) => s.dayShort === dayShort && s.slotKey === slotKey
    );
  }

  function toggleSlot(
    dayShort: AvailabilitySlot['dayShort'],
    slotKey: AvailabilitySlot['slotKey']
  ) {
    setProfile((prev) => {
      const exists = prev.availability.some(
        (s) => s.dayShort === dayShort && s.slotKey === slotKey
      );
      return {
        ...prev,
        availability: exists
          ? prev.availability.filter(
              (s) => !(s.dayShort === dayShort && s.slotKey === slotKey)
            )
          : [...prev.availability, { dayShort, slotKey }],
      };
    });
  }

  return (
    <main className="max-w-[1280px] mx-auto px-6 sm:px-10 py-8 lg:py-10">
      {/* Meta Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#1D5639]">
          <Check className="w-3.5 h-3.5 stroke-[2.5]" />
          <span>Account verified</span>
        </span>
        <span className="text-[11px] font-bold tracking-[0.06em] uppercase text-[#5E6860] tabular-nums">
          02 / YOUR STUDY PROFILE
        </span>
      </div>

      {/* Headline */}
      <div className="mt-4">
        <h1
          className="font-editorial text-[34px] sm:text-[40px] leading-[1.15] font-normal text-[#1F2922]"
          style={{ textWrap: 'balance' }}
        >
          Let&apos;s find your kind of study partner.
        </h1>
        <p className="mt-2 text-[15px] text-[#5E6860]">
          A few details now. Saved directly to your MongoDB profile.
        </p>
      </div>

      {/* 2-Column Layout */}
      <div className="mt-7 grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        <section className="lg:col-span-8 bg-white border border-[#E3E5DC] rounded-2xl p-6 sm:p-8">
          {/* 01 Your semester & courses */}
          <div>
            <h2 className="text-[18px] font-semibold text-[#1F2922] flex items-baseline gap-2.5">
              <span className="tabular-nums">01</span>
              <span>Your semester &amp; courses</span>
            </h2>

            <div className="mt-5 grid grid-cols-1 sm:grid-cols-12 gap-4">
              <div className="sm:col-span-4">
                <label
                  htmlFor="setup-year"
                  className="block text-[12px] font-semibold text-[#1F2922] mb-2"
                >
                  Year
                </label>
                <div className="relative">
                  <select
                    id="setup-year"
                    value={profile.year}
                    onChange={(e) =>
                      setProfile((prev) => ({ ...prev, year: e.target.value }))
                    }
                    className="w-full appearance-none bg-white border border-[#D8DDD4] focus:border-[#1D5639] focus:outline-none rounded-lg px-4 py-2.5 pr-9 text-[13px] text-[#1F2922] cursor-pointer"
                  >
                    {YEARS.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-[#5E6860] pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
                </div>
              </div>

              <div className="sm:col-span-4">
                <label
                  htmlFor="setup-semester"
                  className="block text-[12px] font-semibold text-[#1F2922] mb-2"
                >
                  Current semester
                </label>
                <div className="relative">
                  <select
                    id="setup-semester"
                    value={profile.semester}
                    onChange={(e) =>
                      setProfile((prev) => ({ ...prev, semester: e.target.value }))
                    }
                    className="w-full appearance-none bg-white border border-[#D8DDD4] focus:border-[#1D5639] focus:outline-none rounded-lg px-4 py-2.5 pr-9 text-[13px] text-[#1F2922] cursor-pointer"
                  >
                    {SEMESTERS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-[#5E6860] pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
                </div>
              </div>

              <div className="sm:col-span-4">
                <label
                  htmlFor="setup-location"
                  className="block text-[12px] font-semibold text-[#1F2922] mb-2"
                >
                  Preferred format
                </label>
                <div className="relative">
                  <select
                    id="setup-location"
                    value={profile.locationMode}
                    onChange={(e) =>
                      setProfile((prev) => ({
                        ...prev,
                        locationMode: e.target.value as LocationMode,
                      }))
                    }
                    className="w-full appearance-none bg-white border border-[#D8DDD4] focus:border-[#1D5639] focus:outline-none rounded-lg px-4 py-2.5 pr-9 text-[13px] text-[#1F2922] cursor-pointer"
                  >
                    {LOCATION_OPTIONS.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-[#5E6860] pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
                </div>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="setup-degree"
                  className="block text-[12px] font-semibold text-[#1F2922] mb-2"
                >
                  Degree program
                </label>
                <input
                  id="setup-degree"
                  type="text"
                  value={profile.degreeProgram}
                  onChange={(e) =>
                    setProfile((prev) => ({
                      ...prev,
                      degreeProgram: e.target.value,
                      major: prev.major || e.target.value,
                    }))
                  }
                  placeholder="e.g. BSc Computer Science"
                  className="w-full bg-white border border-[#D8DDD4] focus:border-[#1D5639] focus:outline-none rounded-lg px-4 py-2.5 text-[13px] text-[#1F2922]"
                />
              </div>

              <div>
                <label
                  htmlFor="setup-bio"
                  className="block text-[12px] font-semibold text-[#1F2922] mb-2"
                >
                  Short intro line
                </label>
                <input
                  id="setup-bio"
                  type="text"
                  value={profile.bioShort}
                  onChange={(e) =>
                    setProfile((prev) => ({ ...prev, bioShort: e.target.value }))
                  }
                  placeholder="e.g. Preparing for midterms and problem sets"
                  className="w-full bg-white border border-[#D8DDD4] focus:border-[#1D5639] focus:outline-none rounded-lg px-4 py-2.5 text-[13px] text-[#1F2922]"
                />
              </div>
            </div>

            {/* Enrolled courses */}
            <div className="mt-5">
              <p className="text-[12px] font-semibold text-[#1F2922] mb-2.5">
                Enrolled courses
              </p>

              <div className="flex flex-wrap items-center gap-2.5">
                {profile.courses.map((course) => (
                  <button
                    key={course.code}
                    type="button"
                    onClick={() => removeCourse(course.code)}
                    className="inline-flex items-center gap-2 bg-[#DCE9C6] hover:bg-[#D0E1B4] text-[#1D5639] text-[12px] font-medium px-3.5 py-2 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>
                      {course.code} · {course.name}
                    </span>
                    <X className="w-3 h-3 opacity-80" />
                  </button>
                ))}

                {!addingCourse && (
                  <button
                    type="button"
                    onClick={() => setAddingCourse(true)}
                    className="inline-flex items-center gap-1.5 bg-[#F2F4EE] hover:bg-[#E7ECE1] text-[#2F3A32] text-[12px] font-medium px-3.5 py-2 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add course</span>
                  </button>
                )}
              </div>

              {addingCourse && (
                <div className="mt-3 p-4 rounded-xl bg-[#FAF9F5] border border-[#E3E5DC] space-y-3">
                  {unaddedCatalog.length > 0 && (
                    <div>
                      <p className="text-[11px] font-semibold text-[#5E6860] mb-2">
                        Choose an existing course
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {unaddedCatalog.map((option) => (
                          <button
                            key={option.code}
                            type="button"
                            onClick={() => addExistingCourse(option)}
                            className="bg-white border border-[#D8DDD4] hover:border-[#1D5639] text-[#1D5639] text-[12px] font-medium px-3 py-1.5 rounded-md cursor-pointer"
                          >
                            + {option.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <p className="text-[11px] font-semibold text-[#5E6860]">
                    Or add a new course to MongoDB
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={newCourseCode}
                      onChange={(e) => setNewCourseCode(e.target.value)}
                      placeholder="Course code (e.g. CS 201)"
                      className="bg-white border border-[#D8DDD4] rounded-lg px-3 py-2 text-[12.5px]"
                    />
                    <input
                      type="text"
                      value={newCourseName}
                      onChange={(e) => setNewCourseName(e.target.value)}
                      placeholder="Course name (e.g. Data Structures)"
                      className="bg-white border border-[#D8DDD4] rounded-lg px-3 py-2 text-[12.5px]"
                    />
                    <input
                      type="text"
                      value={newNeedsHelp}
                      onChange={(e) => setNewNeedsHelp(e.target.value)}
                      placeholder="Needs help with (optional)"
                      className="bg-white border border-[#D8DDD4] rounded-lg px-3 py-2 text-[12.5px]"
                    />
                    <input
                      type="text"
                      value={newCanHelp}
                      onChange={(e) => setNewCanHelp(e.target.value)}
                      placeholder="Can help with (optional)"
                      className="bg-white border border-[#D8DDD4] rounded-lg px-3 py-2 text-[12.5px]"
                    />
                  </div>
                  {courseErr && (
                    <p className="text-[12px] text-[#9A3412]">{courseErr}</p>
                  )}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={creatingCourse}
                      onClick={handleCreateCustomCourse}
                      className="bg-[#1E5638] hover:bg-[#16422B] text-white text-[12px] font-medium px-4 py-2 rounded-lg cursor-pointer"
                    >
                      {creatingCourse ? 'Saving...' : 'Save course'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAddingCourse(false);
                        setCourseErr(null);
                      }}
                      className="text-[12px] text-[#646E66] hover:text-[#1F2922] px-3 py-2 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="border-t border-[#ECEEE7] my-7" />

          {/* 02 What brings you here? */}
          <div>
            <h2 className="text-[18px] font-semibold text-[#1F2922] flex items-baseline gap-2.5">
              <span className="tabular-nums">02</span>
              <span>What brings you here?</span>
            </h2>

            <div className="mt-4 flex flex-wrap gap-2.5">
              {INTENT_OPTIONS.map((intent) => {
                const active = profile.intent === intent;
                return (
                  <button
                    key={intent}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setProfile((prev) => ({ ...prev, intent }))}
                    className={`inline-flex items-center gap-2 text-[12.5px] font-medium px-4 py-2 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#DCE9C6] text-[#1D5639]'
                        : 'bg-[#F2F4EE] text-[#2F3A32] hover:bg-[#E7ECE1]'
                    }`}
                  >
                    {active ? (
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    ) : (
                      <span className="w-3 h-3 rounded-full border border-[#8E9890]" />
                    )}
                    <span>{intent}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-5">
              <p className="text-[12px] font-semibold text-[#1F2922] mb-2.5">
                Study goals
              </p>
              <div className="flex flex-wrap gap-2.5">
                {GOAL_OPTIONS.map((goal) => {
                  const active = profile.goals.includes(goal);
                  return (
                    <button
                      key={goal}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleGoal(goal)}
                      className={`inline-flex items-center gap-2 text-[12.5px] font-medium px-4 py-2 rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#DCE9C6] text-[#1D5639]'
                          : 'bg-[#F2F4EE] text-[#2F3A32] hover:bg-[#E7ECE1]'
                      }`}
                    >
                      {active ? (
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                      ) : (
                        <span className="w-3 h-3 rounded-full border border-[#8E9890]" />
                      )}
                      <span>{goal}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="border-t border-[#ECEEE7] my-7" />

          {/* 03 Your usual study times */}
          <div>
            <h2 className="text-[18px] font-semibold text-[#1F2922] flex items-baseline gap-2.5">
              <span className="tabular-nums">03</span>
              <span>Your usual study times</span>
            </h2>
            <p className="mt-1.5 text-[12.5px] text-[#5E6860]">
              Select the blocks that fit your week. You can change these anytime.
            </p>

            <div className="mt-5 overflow-x-auto">
              <div className="min-w-[540px]">
                <div className="grid grid-cols-6 gap-2.5 items-center mb-2.5">
                  <div />
                  {DAYS.map((day) => (
                    <div
                      key={day}
                      className="text-center text-[12px] font-semibold text-[#2F3A32]"
                    >
                      {DAY_LABELS[day]}
                    </div>
                  ))}
                </div>

                <div className="space-y-2.5">
                  {SLOTS.map((slot) => (
                    <div key={slot.key} className="grid grid-cols-6 gap-2.5 items-center">
                      <span className="text-[11.5px] text-[#5E6860] tabular-nums whitespace-nowrap">
                        {slot.label}
                      </span>
                      {DAYS.map((day) => {
                        const selected = isSlotSelected(day, slot.key);
                        return (
                          <button
                            key={`${day}-${slot.key}`}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => toggleSlot(day, slot.key)}
                            className={`h-9 rounded-md text-[11.5px] font-medium flex items-center justify-center gap-1 border transition-colors cursor-pointer ${
                              selected
                                ? 'bg-[#DCE9C6] border-[#CFE0B3] text-[#1D5639]'
                                : 'bg-[#F7F7F3] border-[#E3E5DC] text-[#788279] hover:border-[#C5CCC2]'
                            }`}
                          >
                            {selected ? (
                              <>
                                <Check className="w-3 h-3 stroke-[2.5]" />
                                <span>Available</span>
                              </>
                            ) : (
                              <span>—</span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Right Summary & Privacy Sidebar */}
        <aside className="lg:col-span-4 space-y-5">
          <div className="bg-[#EDF1E7] rounded-2xl p-6 sm:p-7">
            <p className="text-[10.5px] font-bold tracking-[0.06em] uppercase text-[#1D5639]">
              LOOKING GOOD, {firstName.toUpperCase()}.
            </p>
            <h2 className="font-editorial text-[28px] leading-[1.2] text-[#1F2922] mt-4 font-normal">
              Your next chapter, with good company.
            </h2>
            <p className="mt-4 text-[13px] leading-[1.6] text-[#5E6860]">
              Your profile will help classmates find you through shared courses,
              goals, and time to study.
            </p>

            <div className="border-t border-[#DCE2D4] my-5" />

            <ul className="space-y-3 text-[13.5px] text-[#1F2922]">
              <li className="flex items-baseline gap-2.5">
                <span className="font-semibold tabular-nums">
                  {profile.courses.length}
                </span>
                <span>
                  enrolled {profile.courses.length === 1 ? 'course' : 'courses'}
                </span>
              </li>
              <li className="flex items-baseline gap-2.5">
                <span className="font-semibold tabular-nums">
                  {profile.availability.length}
                </span>
                <span>
                  weekly availability{' '}
                  {profile.availability.length === 1 ? 'block' : 'blocks'}
                </span>
              </li>
              <li className="flex items-baseline gap-2.5">
                <span className="font-semibold tabular-nums">1</span>
                <span>campus community</span>
              </li>
            </ul>
          </div>

          <div className="bg-white border border-[#E3E5DC] rounded-2xl p-6 sm:p-7">
            <h3 className="text-[16px] font-semibold text-[#1F2922]">
              A campus connection, not a feed.
            </h3>
            <p className="mt-3 text-[13px] leading-[1.6] text-[#5E6860]">
              Only verified students can see your profile. Your email stays private,
              and you choose which invitations to accept.
            </p>
            <p className="mt-5 text-[11.5px] text-[#5E6860]">
              Campus time · Eastern (EST)
            </p>
          </div>
        </aside>
      </div>

      {/* Bottom Action Bar */}
      <div className="mt-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <p className="text-[12px] text-[#646E66]">Your semester. Your pace.</p>

        <button
          type="button"
          disabled={saving}
          onClick={() => onComplete(profile)}
          className="inline-flex items-center justify-center gap-2 bg-[#1E5638] hover:bg-[#16422B] disabled:opacity-70 text-white text-[13px] font-medium px-6 py-3 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
        >
          <span>{saving ? 'Saving to MongoDB...' : 'Find my study partners'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </main>
  );
}
