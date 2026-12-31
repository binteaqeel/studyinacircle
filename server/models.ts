export interface MongoCourseDoc {
  code: string;
  name: string;
  topics: string[];
  createdAt: Date;
}

export interface MongoUserCourse {
  code: string;
  name: string;
  needsHelp: string;
  canHelp: string;
  isPrimary: boolean;
}

export interface MongoAvailabilitySlot {
  dayShort: 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI';
  dateNum: string;
  slotKey: 'morning' | 'afternoon';
  timeRange: string;
  isAvailable: boolean;
}

export interface MongoUserDoc {
  numericId: number;
  slug: string;
  fullName: string;
  email: string;
  passwordHash: string;
  university: string;
  year: string;
  major: string;
  semester: string;
  degreeProgram: string;
  intent: 'Learn together' | 'Get help' | 'Offer help';
  locationMode: 'On campus + online' | 'On campus' | 'Online';
  bioShort: string;
  quote: string;
  goals: string[];
  studyStyle: string[];
  responseTime: string;
  avatarUrl: string | null;
  initials: string;
  avatarBg: string;
  avatarText: string;
  isVerified: boolean;
  profileCompleted: boolean;
  matchScore: number;
  availabilityLabel: string;
  availabilityOrder: number;
  sharedAvailability: boolean;
  courses: MongoUserCourse[];
  availability: MongoAvailabilitySlot[];
  createdAt: Date;
  updatedAt: Date;
}

export interface MongoSessionDoc {
  numericId: number;
  senderSlug: string;
  recipientSlug: string;
  courseCode: string;
  courseName: string;
  targetTopic: string;
  title: string;
  agenda: string;
  date: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  locationType: 'On campus' | 'Online';
  locationDetail: string;
  status: 'pending' | 'accepted' | 'rescheduled' | 'declined' | 'completed';
  createdAt: Date;
  updatedAt: Date;
}

export interface MongoAuthTokenDoc {
  userSlug: string;
  tokenHash: string;
  expiresAt: Date;
  createdAt: Date;
}
