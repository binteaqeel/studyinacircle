export type ScreenId =
  | 'welcome'
  | 'signin'
  | 'setup'
  | 'discover'
  | 'profile'
  | 'request'
  | 'sessions'
  | 'history';

export type StudyIntent = 'Learn together' | 'Get help' | 'Offer help';

export type LocationMode = 'On campus + online' | 'On campus' | 'Online';

export type SessionLocationType = 'On campus' | 'Online';

export type SessionStatus =
  | 'pending'
  | 'accepted'
  | 'rescheduled'
  | 'declined'
  | 'completed';

export interface CourseOption {
  code: string;
  label: string;
  shortName: string;
  topics: string[];
}

export interface EnrolledCourseInput {
  code: string;
  name: string;
  needsHelp: string;
  canHelp: string;
}

export interface SharedCourseDetail {
  code: string;
  name: string;
  needsHelp: string;
  canHelp: string;
}

export interface AvailabilityDay {
  dayShort: string;
  dateNum: string;
  timeRange: string | null;
  note: string;
}

export interface AvailabilitySlot {
  dayShort: 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI';
  slotKey: 'morning' | 'afternoon';
}

export interface StudyProfileSetup {
  semester: string;
  degreeProgram: string;
  year: string;
  major: string;
  bioShort: string;
  quote: string;
  locationMode: LocationMode;
  courses: EnrolledCourseInput[];
  intent: StudyIntent;
  goals: string[];
  availability: AvailabilitySlot[];
}

export interface StudyPartner {
  id: string;
  name: string;
  firstName: string;
  year: string;
  major: string;
  university: string;
  avatarUrl?: string;
  initials: string;
  avatarBg: string;
  avatarText: string;
  primaryCourseCode: string;
  primaryCourseName: string;
  courses: string[];
  topics: string[];
  intent: StudyIntent;
  bio: string;
  availabilityLabel: string;
  availabilityOrder: number;
  locationMode: LocationMode;
  sharedAvailability: boolean;
  quote: string;
  studyStyle: string[];
  responseTime: string;
  sharedCourses: SharedCourseDetail[];
  weeklyBlocks: AvailabilityDay[];
  matchScore: number;
}

export interface StudySessionRecord {
  id: number;
  direction: 'incoming' | 'sent';
  partnerId: string;
  partnerName: string;
  partnerAvatarUrl?: string | null;
  partnerInitials: string;
  partnerAvatarBg: string;
  partnerAvatarText: string;
  courseCode: string;
  courseName: string;
  targetTopic: string;
  title: string;
  agenda: string;
  date: string; // YYYY-MM-DD
  startTime: string;
  endTime: string;
  durationMinutes: number;
  locationType: SessionLocationType;
  locationDetail: string;
  status: SessionStatus;
  relativeTime?: string;
}

export interface StudyRequestDraft {
  partnerId: string;
  courseCode: string;
  targetTopic: string;
  title: string;
  agenda: string;
  date: string;
  startTime: string;
  endTime: string;
  locationType: SessionLocationType;
  locationDetail: string;
}

export interface FilterState {
  search: string;
  courses: string[];
  topic: string;
  intents: StudyIntent[];
  location: 'all' | 'campus' | 'online';
  sharedAvailabilityOnly: boolean;
  sortBy: 'best' | 'earliest' | 'courses';
}
