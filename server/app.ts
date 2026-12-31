import 'dotenv/config';
import crypto from 'crypto';
import express, { Request, Response, NextFunction } from 'express';
import {
  describeMongoError,
  getCollections,
  getNextNumericId,
  isMongoConfigured,
  isMongoConnectionError,
} from './mongo.ts';
import type {
  MongoAvailabilitySlot,
  MongoSessionDoc,
  MongoUserCourse,
  MongoUserDoc,
} from './models.ts';

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const ALLOWED_INTENTS = ['Learn together', 'Get help', 'Offer help'] as const;
const ALLOWED_LOCATIONS = ['On campus + online', 'On campus', 'Online'] as const;
const ALLOWED_GOALS = [
  'Prepare for exams',
  'Practice problem sets',
  'Build a routine',
] as const;
const ALLOWED_DAYS: Record<string, string> = {
  MON: '23',
  TUE: '24',
  WED: '25',
  THU: '26',
  FRI: '27',
};
const ALLOWED_SLOTS: Record<string, string> = {
  morning: '9:00 AM–12:00 PM',
  afternoon: '1:00–5:00 PM',
};

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, stored: string): boolean {
  if (!stored || !stored.includes(':')) return false;
  const [salt, expectedHex] = stored.split(':');
  if (!salt || !expectedHex) return false;
  const actualBuf = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function makeSlug(name: string): string {
  const slug = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'student';
}

function makeInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0]?.toUpperCase() || 'S';
  const last = parts.length > 1 ? parts[parts.length - 1][0]?.toUpperCase() || '' : '';
  return `${first}${last}`;
}

function asCleanString(value: unknown, maxLen = 200): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function formatUserProfile(user: MongoUserDoc) {
  return {
    id: user.numericId,
    slug: user.slug,
    fullName: user.fullName,
    email: user.email,
    university: user.university,
    year: user.year,
    major: user.major,
    semester: user.semester,
    degreeProgram: user.degreeProgram,
    intent: user.intent,
    locationMode: user.locationMode,
    bioShort: user.bioShort,
    quote: user.quote,
    goals: user.goals,
    studyStyle: user.studyStyle,
    profileCompleted: user.profileCompleted,
    isVerified: user.isVerified,
    courses: user.courses.map((c) => ({
      code: c.code,
      name: c.name,
      needsHelp: c.needsHelp,
      canHelp: c.canHelp,
      isPrimary: c.isPrimary,
    })),
    availability: user.availability.map((a) => ({
      dayShort: a.dayShort,
      dateNum: a.dateNum,
      slotKey: a.slotKey,
      timeRange: a.timeRange,
      isAvailable: a.isAvailable,
    })),
  };
}

function formatPartner(user: MongoUserDoc, courseTopicMap: Map<string, string[]>) {
  const primary = user.courses.find((c) => c.isPrimary) ?? user.courses[0];
  const topics = Array.from(
    new Set([
      ...user.courses.flatMap((c) => courseTopicMap.get(c.code) ?? []),
      ...user.courses
        .flatMap((c) => [c.needsHelp, c.canHelp])
        .filter((t) => t.trim().length > 0),
    ])
  );

  const byDay = new Map<string, string>();
  for (const slot of user.availability) {
    if (slot.isAvailable && !byDay.has(slot.dayShort)) {
      byDay.set(slot.dayShort, slot.timeRange);
    }
  }

  const weeklyBlocks = (
    [
      ['MON', '23'],
      ['TUE', '24'],
      ['WED', '25'],
      ['THU', '26'],
      ['FRI', '27'],
    ] as const
  ).map(([dayShort, dateNum]) => {
    const timeRange = byDay.get(dayShort) ?? null;
    return {
      dayShort,
      dateNum,
      timeRange,
      note: timeRange ? 'Available' : 'No time listed',
    };
  });

  const firstName = user.fullName.trim().split(/\s+/)[0] || user.fullName;
  const firstOpen = user.availability.find((a) => a.isAvailable);
  const availSummary = firstOpen
    ? `${firstOpen.dayShort} · ${firstOpen.timeRange}`
    : 'Availability not set yet';

  return {
    id: user.slug,
    name: user.fullName,
    firstName,
    year: user.year,
    major: user.major,
    university: user.university,
    avatarUrl: user.avatarUrl ?? undefined,
    initials: user.initials,
    avatarBg: user.avatarBg,
    avatarText: user.avatarText,
    primaryCourseCode: primary?.code || '',
    primaryCourseName: primary?.name || 'No course listed',
    courses: user.courses.map((c) => c.code),
    topics,
    intent: user.intent,
    bio: user.bioShort || 'Open to studying together this semester.',
    availabilityLabel: user.availabilityLabel || availSummary,
    availabilityOrder: user.availabilityOrder,
    locationMode: user.locationMode,
    sharedAvailability: user.availability.some((a) => a.isAvailable),
    quote: user.quote || '',
    studyStyle: user.studyStyle,
    responseTime: user.responseTime,
    sharedCourses: user.courses.map((c) => ({
      code: c.code,
      name: c.name,
      needsHelp: c.needsHelp || 'General review',
      canHelp: c.canHelp || 'Study together',
    })),
    weeklyBlocks,
    matchScore: user.matchScore,
  };
}

function formatSession(
  session: MongoSessionDoc,
  currentUserSlug: string,
  userMap: Map<string, MongoUserDoc>
) {
  const isSender = session.senderSlug === currentUserSlug;
  const partnerSlug = isSender ? session.recipientSlug : session.senderSlug;
  const partner = userMap.get(partnerSlug);

  return {
    id: session.numericId,
    direction: isSender ? 'sent' : 'incoming',
    partnerId: partnerSlug,
    partnerName: partner?.fullName || partnerSlug,
    partnerAvatarUrl: partner?.avatarUrl ?? null,
    partnerInitials: partner?.initials || makeInitials(partnerSlug),
    partnerAvatarBg: partner?.avatarBg || '#DCE9C6',
    partnerAvatarText: partner?.avatarText || '#1D5639',
    courseCode: session.courseCode,
    courseName: session.courseName,
    targetTopic: session.targetTopic,
    title: session.title,
    agenda: session.agenda,
    date: session.date,
    startTime: session.startTime,
    endTime: session.endTime,
    durationMinutes: session.durationMinutes,
    locationType: session.locationType,
    locationDetail: session.locationDetail,
    status: session.status,
  };
}

function readBearerToken(req: Request): string | null {
  const header = req.headers.authorization || '';
  const match = header.match(/^Bearer\s+(\S+)$/i);
  return match ? match[1] : null;
}

async function getAuthenticatedUser(req: Request): Promise<MongoUserDoc | null> {
  const token = readBearerToken(req);
  if (!token) return null;
  const { userSessions, users } = await getCollections();
  const record = await userSessions.findOne({
    tokenHash: hashToken(token),
    expiresAt: { $gt: new Date() },
  });
  if (!record) return null;
  return users.findOne({ slug: record.userSlug });
}

async function createSessionToken(userSlug: string): Promise<string> {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const { userSessions } = await getCollections();
  await userSessions.insertOne({
    userSlug,
    tokenHash: hashToken(rawToken),
    expiresAt: new Date(Date.now() + SESSION_TTL_MS),
    createdAt: new Date(),
  });
  return rawToken;
}

async function requireAuth(
  req: Request,
  res: Response
): Promise<MongoUserDoc | null> {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    res.status(401).json({
      ok: false,
      error: 'Authentication required. Please sign in.',
    });
    return null;
  }
  return user;
}

function requireMongoMiddleware(_req: Request, res: Response, next: NextFunction) {
  if (!isMongoConfigured()) {
    res.status(503).json({
      ok: false,
      error:
        'MongoDB is not connected yet. Set MONGODB_URI in Settings → Secrets (or your local .env file) and restart the server.',
    });
    return;
  }
  next();
}

export function createApiApp(): express.Express {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // -------------------------------------------------------------------------
  // Health Check
  // -------------------------------------------------------------------------
  app.get('/api/health', async (_req, res) => {
    if (!isMongoConfigured()) {
      res.status(503).json({
        ok: false,
        connected: false,
        error: 'MONGODB_URI is not set. Add it in Secrets or your local .env file.',
      });
      return;
    }

    try {
      const { users, courses, studySessions } = await getCollections();
      const [userCount, courseCount, sessionCount] = await Promise.all([
        users.countDocuments(),
        courses.countDocuments(),
        studySessions.countDocuments(),
      ]);
      res.json({
        ok: true,
        connected: true,
        database: process.env.MONGODB_DB_NAME?.trim() || 'studycircle',
        collections: {
          users: userCount,
          courses: courseCount,
          study_sessions: sessionCount,
        },
      });
    } catch (err) {
      console.error('MongoDB health check failed:', err);
      res.status(isMongoConnectionError(err) ? 503 : 500).json({
        ok: false,
        connected: false,
        error: describeMongoError(
          err,
          'Could not connect to MongoDB Atlas. Verify MONGODB_URI and IP access list.'
        ),
      });
    }
  });

  // -------------------------------------------------------------------------
  // Courses (Read & Add Directly to MongoDB)
  // -------------------------------------------------------------------------
  app.get('/api/courses', requireMongoMiddleware, async (_req, res) => {
    try {
      const { courses } = await getCollections();
      const list = await courses.find({}).sort({ code: 1 }).toArray();
      const topics = ['All topics'];
      for (const c of list) {
        for (const t of c.topics) {
          if (!topics.includes(t)) topics.push(t);
        }
      }
      res.json({
        ok: true,
        courses: list.map((c) => ({
          code: c.code,
          label: `${c.code} · ${c.name}`,
          shortName: c.name,
          topics: c.topics,
        })),
        topics,
      });
    } catch (err) {
      console.error('GET /api/courses failed:', err);
      res.status(isMongoConnectionError(err) ? 503 : 500).json({
        ok: false,
        error: describeMongoError(err, 'Failed to fetch courses from MongoDB.'),
      });
    }
  });

  app.post('/api/courses', requireMongoMiddleware, async (req, res) => {
    try {
      const user = await requireAuth(req, res);
      if (!user) return;

      const code = asCleanString(req.body?.code, 20).toUpperCase();
      const name = asCleanString(req.body?.name, 120);
      const topicsRaw: unknown[] = Array.isArray(req.body?.topics) ? req.body.topics : [];
      const topics: string[] = Array.from(
        new Set<string>(
          topicsRaw
            .filter((t: unknown): t is string => typeof t === 'string')
            .map((t: string) => t.trim().slice(0, 80))
            .filter(Boolean)
        )
      );

      if (!code || !name) {
        res.status(400).json({
          ok: false,
          error: 'Please enter both a course code and course name.',
        });
        return;
      }

      const { courses } = await getCollections();
      const existing = await courses.findOne({ code });
      if (existing) {
        const mergedTopics: string[] = Array.from(
          new Set<string>([...existing.topics, ...topics])
        );
        if (mergedTopics.length !== existing.topics.length) {
          await courses.updateOne({ code }, { $set: { topics: mergedTopics } });
        }
        res.status(200).json({
          ok: true,
          course: {
            code: existing.code,
            label: `${existing.code} · ${existing.name}`,
            shortName: existing.name,
            topics: mergedTopics,
          },
        });
        return;
      }

      const doc = {
        code,
        name,
        topics,
        createdAt: new Date(),
      };
      await courses.insertOne(doc);

      res.status(201).json({
        ok: true,
        course: {
          code: doc.code,
          label: `${doc.code} · ${doc.name}`,
          shortName: doc.name,
          topics: doc.topics,
        },
      });
    } catch (err) {
      console.error('POST /api/courses failed:', err);
      res.status(isMongoConnectionError(err) ? 503 : 500).json({
        ok: false,
        error: describeMongoError(err, 'Failed to save course to MongoDB.'),
      });
    }
  });

  // -------------------------------------------------------------------------
  // Authentication (Direct MongoDB)
  // -------------------------------------------------------------------------
  app.post('/api/auth/register', requireMongoMiddleware, async (req, res) => {
    try {
      const fullName = asCleanString(req.body?.fullName, 120);
      const email = asCleanString(req.body?.email, 160).toLowerCase();
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (!fullName) {
        res.status(400).json({ ok: false, error: 'Please enter your full name.' });
        return;
      }
      if (!email || !email.includes('@') || !email.includes('.')) {
        res.status(400).json({
          ok: false,
          error: 'Please enter a valid university email address.',
        });
        return;
      }
      if (password.length < 8 || !/\d/.test(password)) {
        res.status(400).json({
          ok: false,
          error: 'Password must be at least 8 characters and include a number.',
        });
        return;
      }

      const { users } = await getCollections();
      const existing = await users.findOne({ email });
      if (existing) {
        res.status(409).json({
          ok: false,
          error: 'An account with this email already exists. Please sign in instead.',
        });
        return;
      }

      const baseSlug = makeSlug(fullName);
      let slug = baseSlug;
      let suffix = 1;
      while (await users.findOne({ slug })) {
        suffix += 1;
        slug = `${baseSlug}-${suffix}`;
      }

      const now = new Date();
      const numericId = await getNextNumericId(users);
      const newDoc: MongoUserDoc = {
        numericId,
        slug,
        fullName,
        email,
        passwordHash: hashPassword(password),
        university: 'Karachi Institute of Economics and Technology',
        year: '1st year',
        major: '',
        semester: 'Semester 1',
        degreeProgram: '',
        intent: 'Learn together',
        locationMode: 'On campus + online',
        bioShort: '',
        quote: '',
        goals: [],
        studyStyle: [],
        responseTime: 'Usually responds within a day',
        avatarUrl: null,
        initials: makeInitials(fullName),
        avatarBg: '#DCE9C6',
        avatarText: '#1D5639',
        isVerified: true,
        profileCompleted: false,
        matchScore: 90,
        availabilityLabel: '',
        availabilityOrder: numericId,
        sharedAvailability: false,
        courses: [],
        availability: [],
        createdAt: now,
        updatedAt: now,
      };

      await users.insertOne(newDoc);
      const token = await createSessionToken(newDoc.slug);

      res.status(201).json({
        ok: true,
        token,
        user: formatUserProfile(newDoc),
      });
    } catch (err) {
      console.error('POST /api/auth/register failed:', err);
      res.status(isMongoConnectionError(err) ? 503 : 500).json({
        ok: false,
        error: describeMongoError(err, 'Could not create your account in MongoDB.'),
      });
    }
  });

  app.post('/api/auth/login', requireMongoMiddleware, async (req, res) => {
    try {
      const email = asCleanString(req.body?.email, 160).toLowerCase();
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (!email || !password) {
        res.status(400).json({
          ok: false,
          error: 'Please enter your university email and password.',
        });
        return;
      }

      const { users } = await getCollections();
      const user = await users.findOne({ email });
      if (!user || !verifyPassword(password, user.passwordHash)) {
        res.status(401).json({
          ok: false,
          error: 'Invalid email or password.',
        });
        return;
      }

      const token = await createSessionToken(user.slug);
      res.json({
        ok: true,
        token,
        user: formatUserProfile(user),
      });
    } catch (err) {
      console.error('POST /api/auth/login failed:', err);
      res.status(isMongoConnectionError(err) ? 503 : 500).json({
        ok: false,
        error: describeMongoError(err, 'Sign in failed.'),
      });
    }
  });

  app.post('/api/auth/logout', requireMongoMiddleware, async (req, res) => {
    try {
      const token = readBearerToken(req);
      if (token) {
        const { userSessions } = await getCollections();
        await userSessions.deleteOne({ tokenHash: hashToken(token) });
      }
      res.json({ ok: true });
    } catch (err) {
      console.error('POST /api/auth/logout failed:', err);
      res.json({ ok: true });
    }
  });

  app.get('/api/auth/me', requireMongoMiddleware, async (req, res) => {
    try {
      const user = await requireAuth(req, res);
      if (!user) return;
      res.json({ ok: true, user: formatUserProfile(user) });
    } catch (err) {
      console.error('GET /api/auth/me failed:', err);
      res.status(isMongoConnectionError(err) ? 503 : 500).json({
        ok: false,
        error: describeMongoError(err, 'Could not load profile.'),
      });
    }
  });

  // -------------------------------------------------------------------------
  // Study Profile Setup (Direct MongoDB)
  // -------------------------------------------------------------------------
  app.get('/api/profile', requireMongoMiddleware, async (req, res) => {
    try {
      const user = await requireAuth(req, res);
      if (!user) return;
      res.json({ ok: true, user: formatUserProfile(user) });
    } catch (err) {
      console.error('GET /api/profile failed:', err);
      res.status(isMongoConnectionError(err) ? 503 : 500).json({
        ok: false,
        error: describeMongoError(err, 'Could not load study profile.'),
      });
    }
  });

  app.put('/api/profile', requireMongoMiddleware, async (req, res) => {
    try {
      const user = await requireAuth(req, res);
      if (!user) return;

      const semester = asCleanString(req.body?.semester, 40) || user.semester;
      const degreeProgram = asCleanString(req.body?.degreeProgram, 120);
      const year = asCleanString(req.body?.year, 40) || user.year;
      const major = asCleanString(req.body?.major, 120) || degreeProgram || user.major;
      const bioShort = asCleanString(req.body?.bioShort, 240);
      const quote = asCleanString(req.body?.quote, 500);

      const rawIntent = asCleanString(req.body?.intent, 40);
      const intent = (ALLOWED_INTENTS as readonly string[]).includes(rawIntent)
        ? (rawIntent as MongoUserDoc['intent'])
        : 'Learn together';

      const rawLocation = asCleanString(req.body?.locationMode, 40);
      const locationMode = (ALLOWED_LOCATIONS as readonly string[]).includes(rawLocation)
        ? (rawLocation as MongoUserDoc['locationMode'])
        : 'On campus + online';

      const goalsRaw = Array.isArray(req.body?.goals) ? req.body.goals : [];
      const goals = goalsRaw.filter(
        (g: unknown): g is string =>
          typeof g === 'string' && (ALLOWED_GOALS as readonly string[]).includes(g)
      );

      const rawCoursesInput = Array.isArray(req.body?.courses) ? req.body.courses : [];
      const { users, courses } = await getCollections();
      const allCourses = await courses.find({}).toArray();
      const courseNameMap = new Map(allCourses.map((c) => [c.code.toUpperCase(), c.name]));

      const updatedCourses: MongoUserCourse[] = [];
      for (const entry of rawCoursesInput) {
        let code = '';
        let name = '';
        let needsHelp = '';
        let canHelp = '';

        if (typeof entry === 'string') {
          code = entry.trim().toUpperCase();
        } else if (entry && typeof entry === 'object') {
          const obj = entry as Record<string, unknown>;
          code = asCleanString(obj.code, 20).toUpperCase();
          name = asCleanString(obj.name, 120);
          needsHelp = asCleanString(obj.needsHelp, 120);
          canHelp = asCleanString(obj.canHelp, 120);
        }

        if (!code || updatedCourses.some((c) => c.code === code)) continue;
        const resolvedName = courseNameMap.get(code) || name || code;

        // Automatically persist newly referenced course codes into the courses collection
        if (!courseNameMap.has(code)) {
          const topics = [needsHelp, canHelp].filter(Boolean);
          await courses.updateOne(
            { code },
            {
              $setOnInsert: {
                code,
                name: resolvedName,
                topics,
                createdAt: new Date(),
              },
            },
            { upsert: true }
          );
          courseNameMap.set(code, resolvedName);
        }

        updatedCourses.push({
          code,
          name: resolvedName,
          needsHelp,
          canHelp,
          isPrimary: updatedCourses.length === 0,
        });
      }

      const availRaw = Array.isArray(req.body?.availability) ? req.body.availability : [];
      const availability: MongoAvailabilitySlot[] = [];
      for (const item of availRaw) {
        if (!item || typeof item !== 'object') continue;
        const dayShort = asCleanString((item as Record<string, unknown>).dayShort, 10).toUpperCase();
        const slotKey = asCleanString((item as Record<string, unknown>).slotKey, 20).toLowerCase();
        if (!ALLOWED_DAYS[dayShort] || !ALLOWED_SLOTS[slotKey]) continue;
        if (availability.some((a) => a.dayShort === dayShort && a.slotKey === slotKey)) continue;
        availability.push({
          dayShort: dayShort as MongoAvailabilitySlot['dayShort'],
          dateNum: ALLOWED_DAYS[dayShort],
          slotKey: slotKey as MongoAvailabilitySlot['slotKey'],
          timeRange: ALLOWED_SLOTS[slotKey],
          isAvailable: true,
        });
      }

      const firstSlot = availability[0];
      const availabilityLabel = firstSlot
        ? `${firstSlot.dayShort}, ${firstSlot.timeRange}`
        : '';

      await users.updateOne(
        { slug: user.slug },
        {
          $set: {
            semester,
            degreeProgram,
            year,
            major,
            bioShort,
            quote,
            intent,
            locationMode,
            goals,
            courses: updatedCourses,
            availability,
            availabilityLabel,
            sharedAvailability: availability.length > 0,
            profileCompleted: true,
            updatedAt: new Date(),
          },
        }
      );

      const fresh = await users.findOne({ slug: user.slug });
      res.json({
        ok: true,
        user: fresh ? formatUserProfile(fresh) : formatUserProfile(user),
      });
    } catch (err) {
      console.error('PUT /api/profile failed:', err);
      res.status(isMongoConnectionError(err) ? 503 : 500).json({
        ok: false,
        error: describeMongoError(err, 'Could not save study profile to MongoDB.'),
      });
    }
  });

  // -------------------------------------------------------------------------
  // Study Partners & Student Profile (Direct MongoDB)
  // -------------------------------------------------------------------------
  app.get('/api/partners', requireMongoMiddleware, async (req, res) => {
    try {
      const currentUser = await requireAuth(req, res);
      if (!currentUser) return;

      const { users, courses } = await getCollections();
      const [allUsers, allCourses] = await Promise.all([
        users
          .find({ slug: { $ne: currentUser.slug } })
          .sort({ matchScore: -1, createdAt: -1 })
          .toArray(),
        courses.find({}).toArray(),
      ]);

      const topicMap = new Map(allCourses.map((c) => [c.code, c.topics]));
      const partners = allUsers.map((u) => formatPartner(u, topicMap));

      res.json({
        ok: true,
        total: partners.length,
        partners,
      });
    } catch (err) {
      console.error('GET /api/partners failed:', err);
      res.status(isMongoConnectionError(err) ? 503 : 500).json({
        ok: false,
        error: describeMongoError(err, 'Failed to fetch study partners from MongoDB.'),
      });
    }
  });

  app.get('/api/partners/:slug', requireMongoMiddleware, async (req, res) => {
    try {
      const currentUser = await requireAuth(req, res);
      if (!currentUser) return;

      const slug = asCleanString(req.params.slug, 80);
      const { users, courses } = await getCollections();
      const [user, allCourses] = await Promise.all([
        users.findOne({ slug }),
        courses.find({}).toArray(),
      ]);
      if (!user) {
        res.status(404).json({ ok: false, error: 'Student profile not found.' });
        return;
      }
      const topicMap = new Map(allCourses.map((c) => [c.code, c.topics]));
      res.json({ ok: true, partner: formatPartner(user, topicMap) });
    } catch (err) {
      console.error('GET /api/partners/:slug failed:', err);
      res.status(isMongoConnectionError(err) ? 503 : 500).json({
        ok: false,
        error: describeMongoError(err, 'Failed to load student profile.'),
      });
    }
  });

  // -------------------------------------------------------------------------
  // Study Sessions & Requests (Direct MongoDB)
  // -------------------------------------------------------------------------
  app.get('/api/sessions', requireMongoMiddleware, async (req, res) => {
    try {
      const user = await requireAuth(req, res);
      if (!user) return;

      const { studySessions, users } = await getCollections();
      const [allSessions, allUsers] = await Promise.all([
        studySessions
          .find({
            $or: [{ senderSlug: user.slug }, { recipientSlug: user.slug }],
          })
          .sort({ date: 1, createdAt: -1 })
          .toArray(),
        users.find({}).toArray(),
      ]);

      const userMap = new Map(allUsers.map((u) => [u.slug, u]));
      const incoming: ReturnType<typeof formatSession>[] = [];
      const sent: ReturnType<typeof formatSession>[] = [];
      const upcoming: ReturnType<typeof formatSession>[] = [];
      const history: ReturnType<typeof formatSession>[] = [];

      for (const s of allSessions) {
        const formatted = formatSession(s, user.slug, userMap);
        if (s.status === 'completed') {
          history.push(formatted);
        } else if (s.status === 'accepted') {
          upcoming.push(formatted);
        } else if (s.status === 'pending' || s.status === 'rescheduled') {
          if (s.senderSlug === user.slug) {
            sent.push(formatted);
          } else {
            incoming.push(formatted);
          }
        }
      }

      history.sort((a, b) => b.date.localeCompare(a.date));

      res.json({
        ok: true,
        incoming,
        sent,
        upcoming,
        history,
      });
    } catch (err) {
      console.error('GET /api/sessions failed:', err);
      res.status(isMongoConnectionError(err) ? 503 : 500).json({
        ok: false,
        error: describeMongoError(err, 'Failed to load study sessions.'),
      });
    }
  });

  app.post('/api/sessions', requireMongoMiddleware, async (req, res) => {
    try {
      const user = await requireAuth(req, res);
      if (!user) return;

      const partnerSlug = asCleanString(req.body?.partnerId, 80);
      const courseCode = asCleanString(req.body?.courseCode, 20).toUpperCase();
      const targetTopic = asCleanString(req.body?.targetTopic, 120) || 'General review';
      const title = asCleanString(req.body?.title, 180);
      const agenda = asCleanString(req.body?.agenda, 2000);
      const date = asCleanString(req.body?.date, 20);
      const startTime = asCleanString(req.body?.startTime, 20) || '2:00 PM';
      const endTime = asCleanString(req.body?.endTime, 20) || '3:30 PM';
      const locationTypeRaw = asCleanString(req.body?.locationType, 20);
      const locationType: 'On campus' | 'Online' =
        locationTypeRaw === 'Online' ? 'Online' : 'On campus';
      const locationDetail =
        asCleanString(req.body?.locationDetail, 180) ||
        (locationType === 'Online' ? 'Meeting link after acceptance' : 'Main Library');
      const rawDuration = Number(req.body?.durationMinutes ?? 60);
      const durationMinutes = Number.isFinite(rawDuration)
        ? Math.max(15, Math.min(360, Math.round(rawDuration)))
        : 60;

      if (!partnerSlug || !courseCode || !title || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        res.status(400).json({
          ok: false,
          error: 'Please fill in partner, course, session title, and a valid date.',
        });
        return;
      }
      if (partnerSlug === user.slug) {
        res.status(400).json({
          ok: false,
          error: 'You cannot send a study proposal to yourself.',
        });
        return;
      }

      const { users, courses, studySessions } = await getCollections();
      const [partner, course] = await Promise.all([
        users.findOne({ slug: partnerSlug }),
        courses.findOne({ code: courseCode }),
      ]);

      if (!partner) {
        res.status(404).json({ ok: false, error: 'Selected study partner not found.' });
        return;
      }

      const now = new Date();
      const numericId = await getNextNumericId(studySessions);
      const doc: MongoSessionDoc = {
        numericId,
        senderSlug: user.slug,
        recipientSlug: partner.slug,
        courseCode: course ? course.code : courseCode,
        courseName: course ? course.name : courseCode,
        targetTopic,
        title,
        agenda,
        date,
        startTime,
        endTime,
        durationMinutes,
        locationType,
        locationDetail,
        status: 'pending',
        createdAt: now,
        updatedAt: now,
      };

      await studySessions.insertOne(doc);
      const userMap = new Map<string, MongoUserDoc>([
        [user.slug, user],
        [partner.slug, partner],
      ]);

      res.status(201).json({
        ok: true,
        session: formatSession(doc, user.slug, userMap),
      });
    } catch (err) {
      console.error('POST /api/sessions failed:', err);
      res.status(isMongoConnectionError(err) ? 503 : 500).json({
        ok: false,
        error: describeMongoError(err, 'Could not save study proposal to MongoDB.'),
      });
    }
  });

  app.patch('/api/sessions/:id', requireMongoMiddleware, async (req, res) => {
    try {
      const user = await requireAuth(req, res);
      if (!user) return;

      const numericId = Number(req.params.id);
      const action = asCleanString(req.body?.action, 30).toLowerCase();
      if (!Number.isInteger(numericId) || numericId <= 0) {
        res.status(400).json({ ok: false, error: 'Invalid session ID.' });
        return;
      }

      const { studySessions, users } = await getCollections();
      const existing = await studySessions.findOne({ numericId });
      if (!existing) {
        res.status(404).json({ ok: false, error: 'Study session not found.' });
        return;
      }

      const isSender = existing.senderSlug === user.slug;
      const isRecipient = existing.recipientSlug === user.slug;
      if (!isSender && !isRecipient) {
        res.status(403).json({
          ok: false,
          error: 'You do not have permission to modify this session.',
        });
        return;
      }

      let updateFields: Partial<MongoSessionDoc> = { updatedAt: new Date() };
      if (action === 'accept' && isRecipient) {
        updateFields.status = 'accepted';
      } else if (action === 'decline' && isRecipient) {
        updateFields.status = 'declined';
      } else if (action === 'reschedule') {
        const date = asCleanString(req.body?.date, 20) || existing.date;
        const startTime = asCleanString(req.body?.startTime, 20) || existing.startTime;
        const endTime = asCleanString(req.body?.endTime, 20) || existing.endTime;
        const locationDetail =
          asCleanString(req.body?.locationDetail, 180) || existing.locationDetail;
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
          res.status(400).json({ ok: false, error: 'Please provide a valid date.' });
          return;
        }
        updateFields = {
          ...updateFields,
          date,
          startTime,
          endTime,
          locationDetail,
          status: 'rescheduled',
        };
      } else if (action === 'complete') {
        updateFields.status = 'completed';
      } else {
        res.status(403).json({
          ok: false,
          error: 'Action not allowed for your role on this session.',
        });
        return;
      }

      await studySessions.updateOne({ numericId }, { $set: updateFields });
      const updated = await studySessions.findOne({ numericId });
      const partnerSlug = isSender ? existing.recipientSlug : existing.senderSlug;
      const partner = await users.findOne({ slug: partnerSlug });
      const userMap = new Map<string, MongoUserDoc>([[user.slug, user]]);
      if (partner) userMap.set(partner.slug, partner);

      res.json({
        ok: true,
        session: updated ? formatSession(updated, user.slug, userMap) : null,
      });
    } catch (err) {
      console.error('PATCH /api/sessions/:id failed:', err);
      res.status(isMongoConnectionError(err) ? 503 : 500).json({
        ok: false,
        error: describeMongoError(err, 'Could not update session.'),
      });
    }
  });

  app.delete('/api/sessions/:id', requireMongoMiddleware, async (req, res) => {
    try {
      const user = await requireAuth(req, res);
      if (!user) return;

      const numericId = Number(req.params.id);
      if (!Number.isInteger(numericId) || numericId <= 0) {
        res.status(400).json({ ok: false, error: 'Invalid session ID.' });
        return;
      }

      const { studySessions } = await getCollections();
      const existing = await studySessions.findOne({ numericId });
      if (!existing) {
        res.status(404).json({ ok: false, error: 'Study session not found.' });
        return;
      }
      if (existing.senderSlug !== user.slug) {
        res.status(403).json({
          ok: false,
          error: 'Only the sender can cancel this request.',
        });
        return;
      }

      await studySessions.deleteOne({ numericId, senderSlug: user.slug });
      res.json({ ok: true });
    } catch (err) {
      console.error('DELETE /api/sessions/:id failed:', err);
      res.status(isMongoConnectionError(err) ? 503 : 500).json({
        ok: false,
        error: describeMongoError(err, 'Could not cancel request.'),
      });
    }
  });

  return app;
}
