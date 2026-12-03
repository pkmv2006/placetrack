import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  STORAGE_KEYS,
  clearAllResumeBlobs,
  deleteResumeBlob,
  getResumeBlob,
  readStorage,
  saveResumeBlob,
  writeStorage,
} from '../services/storage';
import {
  DEFAULT_PROFILE,
  DEFAULT_SETTINGS,
  createSampleApplications,
  createSampleEvents,
  createSampleMockInterviews,
  createSamplePrepTopics,
  createSampleResumes,
  createSampleStudySessions,
} from '../data/sampleData';
import { generateId } from '../utils/helpers';
import { computeUpcomingNotifications } from '../utils/analyticsSelectors';
import { formatSafeSupabaseError } from '../lib/supabase';
import { useAuth } from './AuthContext';
import { useTheme } from './ThemeContext';
import {
  createUserProfile,
  getUserProfile as fetchCloudProfile,
  updateUserProfile,
  updateUserSettings,
} from '../services/profileService';
import {
  createApplicationRecord,
  deleteApplicationRecord,
  getApplications as fetchCloudApplications,
  updateApplicationRecord,
} from '../services/applicationService';
import {
  applyReorderedRounds,
  computeNextRoundOrder,
  createInterviewRoundRecord,
  deleteInterviewRoundRecord,
  updateInterviewRoundOrder,
  updateInterviewRoundRecord,
} from '../services/interviewService';
import {
  createCalendarEventRecord,
  deleteCalendarEventRecord,
  getCalendarEvents as fetchCloudEvents,
  updateCalendarEventRecord,
} from '../services/calendarService';
import {
  createMockInterviewRecord,
  createPreparationTopicRecord,
  createStudySessionRecord,
  deleteMockInterviewRecord,
  deletePreparationTopicRecord,
  deleteStudySessionRecord,
  getMockInterviews as fetchCloudMocks,
  getPreparationTopics as fetchCloudTopics,
  getStudySessions as fetchCloudSessions,
  updateMockInterviewRecord,
  updatePreparationTopicRecord,
  updateStudySessionRecord,
} from '../services/preparationService';
import {
  deleteResumeRecord,
  downloadResumeFile,
  getResumes as fetchCloudResumes,
  updateResumeMetadata,
  uploadResumeRecord,
  validateResumeFile,
} from '../services/resumeService';

export const PlaceTrackContext = createContext(null);

const BLANK_CLOUD_PROFILE = {
  id: '',
  fullName: '',
  email: '',
  college: '',
  degree: '',
  department: '',
  graduationYear: '',
  skills: [],
  linkedinUrl: '',
  githubUrl: '',
  portfolioUrl: '',
  isSample: false,
};

function initializeData() {
  const alreadyInit = readStorage(STORAGE_KEYS.INITIALIZED, false);
  if (!alreadyInit) {
    const profile = DEFAULT_PROFILE;
    const settings = DEFAULT_SETTINGS;
    const resumes = createSampleResumes();
    const applications = createSampleApplications();
    const events = createSampleEvents();
    const prepTopics = createSamplePrepTopics();
    const studySessions = createSampleStudySessions();
    const mockInterviews = createSampleMockInterviews();

    writeStorage(STORAGE_KEYS.PROFILE, profile);
    writeStorage(STORAGE_KEYS.SETTINGS, settings);
    writeStorage(STORAGE_KEYS.RESUMES, resumes);
    writeStorage(STORAGE_KEYS.APPLICATIONS, applications);
    writeStorage(STORAGE_KEYS.EVENTS, events);
    writeStorage(STORAGE_KEYS.PREP_TOPICS, prepTopics);
    writeStorage(STORAGE_KEYS.STUDY_SESSIONS, studySessions);
    writeStorage(STORAGE_KEYS.MOCK_INTERVIEWS, mockInterviews);
    writeStorage(STORAGE_KEYS.INITIALIZED, true);

    return {
      profile,
      settings,
      resumes,
      applications,
      events,
      prepTopics,
      studySessions,
      mockInterviews,
    };
  }

  return {
    profile: readStorage(STORAGE_KEYS.PROFILE, DEFAULT_PROFILE),
    settings: readStorage(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS),
    resumes: readStorage(STORAGE_KEYS.RESUMES, []),
    applications: readStorage(STORAGE_KEYS.APPLICATIONS, []),
    events: readStorage(STORAGE_KEYS.EVENTS, []),
    prepTopics: readStorage(STORAGE_KEYS.PREP_TOPICS, []),
    studySessions: readStorage(STORAGE_KEYS.STUDY_SESSIONS, []),
    mockInterviews: readStorage(STORAGE_KEYS.MOCK_INTERVIEWS, []),
  };
}

export function PlaceTrackProvider({ children }) {
  const { user, authConfigured } = useAuth();
  const { setTheme } = useTheme();
  const userId = user?.id || '';
  const userEmail = user?.email || '';
  const userMetadata = user?.user_metadata || null;
  const userInfoRef = useRef({ email: userEmail, metadata: userMetadata });
  useEffect(() => {
    userInfoRef.current = { email: userEmail, metadata: userMetadata };
  }, [userEmail, userMetadata]);
  const fetchEpochRef = useRef(0);
  const [initial] = useState(() => initializeData());

  const [profile, setProfile] = useState(initial.profile);
  const [settings, setSettings] = useState(initial.settings);
  const [profileSource, setProfileSource] = useState('local');
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [applications, setApplications] = useState(initial.applications);
  const [applicationsSource, setApplicationsSource] = useState('local');
  const [applicationsLoading, setApplicationsLoading] = useState(false);
  const [applicationsError, setApplicationsError] = useState('');
  const [events, setEvents] = useState(initial.events);
  const [eventsSource, setEventsSource] = useState('local');
  const [eventsLoading, setEventsLoading] = useState(false);
  const [eventsError, setEventsError] = useState('');
  const [prepTopics, setPrepTopics] = useState(initial.prepTopics);
  const [studySessions, setStudySessions] = useState(initial.studySessions);
  const [mockInterviews, setMockInterviews] = useState(initial.mockInterviews);
  const [prepSource, setPrepSource] = useState('local');
  const [prepLoading, setPrepLoading] = useState(false);
  const [prepError, setPrepError] = useState('');
  const [resumes, setResumes] = useState(initial.resumes);
  const [resumesSource, setResumesSource] = useState('local');
  const [resumesLoading, setResumesLoading] = useState(false);
  const [resumesError, setResumesError] = useState('');

  const resetAccountStateForSwitch = useCallback(() => {
    setApplications([]);
    setApplicationsSource('switching');
    setApplicationsLoading(true);
    setApplicationsError('');
    setEvents([]);
    setEventsSource('switching');
    setEventsLoading(true);
    setEventsError('');
    setPrepTopics([]);
    setStudySessions([]);
    setMockInterviews([]);
    setPrepSource('switching');
    setPrepLoading(true);
    setPrepError('');
    setResumes([]);
    setResumesSource('switching');
    setResumesLoading(true);
    setResumesError('');
    setProfile(BLANK_CLOUD_PROFILE);
    setSettings(DEFAULT_SETTINGS);
    setProfileSource('switching');
    setProfileLoading(true);
    setProfileError('');
  }, []);

  const loadCloudDataForUser = useCallback(
    async (targetUserId, isActive = () => true) => {
      if (!authConfigured || !targetUserId) return;

      const { email: targetEmail, metadata: targetMeta } = userInfoRef.current;
      const epoch = ++fetchEpochRef.current;
      const isCurrent = () => isActive() && fetchEpochRef.current === epoch;

      resetAccountStateForSwitch();

      await Promise.allSettled([
        fetchCloudApplications(targetUserId)
          .then((cloudApps) => {
            if (!isCurrent()) return;
            setApplications(cloudApps);
            setApplicationsSource('supabase');
            setApplicationsLoading(false);
          })
          .catch((err) => {
            if (!isCurrent()) return;
            setApplicationsSource('local');
            setApplications(readStorage(STORAGE_KEYS.APPLICATIONS, []));
            setApplicationsError(
              formatSafeSupabaseError(err, 'Unable to load cloud applications; using LocalStorage.')
            );
            setApplicationsLoading(false);
          }),

        fetchCloudEvents(targetUserId)
          .then((cloudEvents) => {
            if (!isCurrent()) return;
            setEvents(cloudEvents);
            setEventsSource('supabase');
            setEventsLoading(false);
          })
          .catch((err) => {
            if (!isCurrent()) return;
            setEventsSource('local');
            setEvents(readStorage(STORAGE_KEYS.EVENTS, []));
            setEventsError(
              formatSafeSupabaseError(err, 'Unable to load cloud calendar events; using LocalStorage.')
            );
            setEventsLoading(false);
          }),

        Promise.all([
          fetchCloudTopics(targetUserId),
          fetchCloudSessions(targetUserId),
          fetchCloudMocks(targetUserId),
        ])
          .then(([cloudTopics, cloudSessions, cloudMocks]) => {
            if (!isCurrent()) return;
            setPrepTopics(cloudTopics);
            setStudySessions(cloudSessions);
            setMockInterviews(cloudMocks);
            setPrepSource('supabase');
            setPrepLoading(false);
          })
          .catch((err) => {
            if (!isCurrent()) return;
            setPrepSource('local');
            setPrepTopics(readStorage(STORAGE_KEYS.PREP_TOPICS, []));
            setStudySessions(readStorage(STORAGE_KEYS.STUDY_SESSIONS, []));
            setMockInterviews(readStorage(STORAGE_KEYS.MOCK_INTERVIEWS, []));
            setPrepError(
              formatSafeSupabaseError(err, 'Unable to load cloud preparation data; using LocalStorage.')
            );
            setPrepLoading(false);
          }),

        fetchCloudResumes(targetUserId)
          .then((cloudResumes) => {
            if (!isCurrent()) return;
            setResumes(cloudResumes);
            setResumesSource('supabase');
            setResumesLoading(false);
          })
          .catch((err) => {
            if (!isCurrent()) return;
            setResumesSource('local');
            setResumes(readStorage(STORAGE_KEYS.RESUMES, []));
            setResumesError(
              formatSafeSupabaseError(err, 'Unable to load cloud resumes; using LocalStorage/IndexedDB.')
            );
            setResumesLoading(false);
          }),

        fetchCloudProfile(targetUserId)
          .then(async (cloudData) => {
            if (!isCurrent()) return;
            const resolved =
              cloudData ||
              (await createUserProfile(targetUserId, {
                email: targetEmail || '',
                fullName: targetMeta?.full_name || '',
                college: targetMeta?.college || '',
                degree: targetMeta?.degree || '',
                department: targetMeta?.department || '',
                graduationYear: targetMeta?.graduation_year || '',
              }));
            if (!isCurrent()) return;
            if (resolved?.profile) setProfile(resolved.profile);
            if (resolved?.settings) {
              setSettings((prev) => ({ ...prev, ...resolved.settings }));
              if (
                resolved.settings.themePreference === 'light' ||
                resolved.settings.themePreference === 'dark'
              ) {
                setTheme(resolved.settings.themePreference);
              }
            }
            setProfileSource('supabase');
            setProfileLoading(false);
          })
          .catch((err) => {
            if (!isCurrent()) return;
            setProfileSource('local');
            setProfile(readStorage(STORAGE_KEYS.PROFILE, DEFAULT_PROFILE));
            setSettings(readStorage(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS));
            setProfileError(
              formatSafeSupabaseError(err, 'Unable to load cloud profile; using LocalStorage.')
            );
            setProfileLoading(false);
          }),
      ]);
    },
    [authConfigured, resetAccountStateForSwitch, setTheme]
  );

  const refreshCloudData = useCallback(async () => {
    if (!authConfigured || !userId) return;
    await loadCloudDataForUser(userId);
  }, [authConfigured, userId, loadCloudDataForUser]);

  useEffect(() => {
    if (!authConfigured || !userId) {
      fetchEpochRef.current += 1;
      setApplicationsSource('local');
      setApplicationsLoading(false);
      setApplicationsError('');
      setApplications(readStorage(STORAGE_KEYS.APPLICATIONS, []));
      setEventsSource('local');
      setEventsLoading(false);
      setEventsError('');
      setEvents(readStorage(STORAGE_KEYS.EVENTS, []));
      setPrepSource('local');
      setPrepLoading(false);
      setPrepError('');
      setPrepTopics(readStorage(STORAGE_KEYS.PREP_TOPICS, []));
      setStudySessions(readStorage(STORAGE_KEYS.STUDY_SESSIONS, []));
      setMockInterviews(readStorage(STORAGE_KEYS.MOCK_INTERVIEWS, []));
      setResumesSource('local');
      setResumesLoading(false);
      setResumesError('');
      setResumes(readStorage(STORAGE_KEYS.RESUMES, []));
      setProfileSource('local');
      setProfileLoading(false);
      setProfileError('');
      setProfile(readStorage(STORAGE_KEYS.PROFILE, DEFAULT_PROFILE));
      setSettings(readStorage(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS));
      return undefined;
    }

    let active = true;
    loadCloudDataForUser(userId, () => active);

    return () => {
      active = false;
    };
  }, [authConfigured, userId, loadCloudDataForUser]);

  useEffect(() => {
    if (profileSource === 'local') {
      writeStorage(STORAGE_KEYS.PROFILE, profile);
    }
  }, [profile, profileSource]);
  useEffect(() => {
    if (profileSource === 'local') {
      writeStorage(STORAGE_KEYS.SETTINGS, settings);
    }
  }, [settings, profileSource]);
  useEffect(() => {
    if (applicationsSource === 'local') {
      writeStorage(STORAGE_KEYS.APPLICATIONS, applications);
    }
  }, [applications, applicationsSource]);
  useEffect(() => {
    if (eventsSource === 'local') {
      writeStorage(STORAGE_KEYS.EVENTS, events);
    }
  }, [events, eventsSource]);
  useEffect(() => {
    if (prepSource === 'local') {
      writeStorage(STORAGE_KEYS.PREP_TOPICS, prepTopics);
    }
  }, [prepTopics, prepSource]);
  useEffect(() => {
    if (prepSource === 'local') {
      writeStorage(STORAGE_KEYS.STUDY_SESSIONS, studySessions);
    }
  }, [studySessions, prepSource]);
  useEffect(() => {
    if (prepSource === 'local') {
      writeStorage(STORAGE_KEYS.MOCK_INTERVIEWS, mockInterviews);
    }
  }, [mockInterviews, prepSource]);
  useEffect(() => {
    if (resumesSource === 'local') {
      writeStorage(STORAGE_KEYS.RESUMES, resumes);
    }
  }, [resumes, resumesSource]);

  // Profile & Settings (Supabase when connected, LocalStorage fallback otherwise)
  const updateProfile = useCallback(
    async (updates) => {
      if (profileSource === 'supabase' && userId) {
        const updated = await updateUserProfile(userId, updates);
        setProfile(updated);
        return updated;
      }
      setProfile((prev) => ({ ...prev, ...updates, isSample: false }));
      return null;
    },
    [profileSource, userId]
  );

  const updateSettings = useCallback(
    async (updates) => {
      if (profileSource === 'supabase' && userId) {
        const updated = await updateUserSettings(userId, updates);
        setSettings((prev) => ({ ...prev, ...updated }));
        return updated;
      }
      setSettings((prev) => ({ ...prev, ...updates }));
      return null;
    },
    [profileSource, userId]
  );

  // Applications CRUD (Supabase when connected & authenticated, LocalStorage fallback otherwise)
  const addApplication = useCallback(
    async (appData) => {
      if (applicationsSource === 'supabase' && userId) {
        const created = await createApplicationRecord(appData, userId);
        setApplications((prev) => [created, ...prev]);
        return created;
      }
      const newApp = {
        ...appData,
        id: generateId('app'),
        rounds: appData.rounds || [],
        isSample: false,
        createdAt: new Date().toISOString(),
      };
      setApplications((prev) => [newApp, ...prev]);
      return newApp;
    },
    [applicationsSource, userId]
  );

  const updateApplication = useCallback(
    async (id, updates) => {
      if (applicationsSource === 'supabase' && userId) {
        const updated = await updateApplicationRecord(id, updates, userId);
        setApplications((prev) => prev.map((app) => (app.id === id ? updated : app)));
        return updated;
      }
      setApplications((prev) =>
        prev.map((app) =>
          app.id === id
            ? { ...app, ...updates, isSample: false, updatedAt: new Date().toISOString() }
            : app
        )
      );
      return null;
    },
    [applicationsSource, userId]
  );

  const deleteApplication = useCallback(
    async (id) => {
      if (applicationsSource === 'supabase' && userId) {
        await deleteApplicationRecord(id, userId);
      }
      setApplications((prev) => prev.filter((app) => app.id !== id));
    },
    [applicationsSource, userId]
  );

  // Dynamic Interview Rounds CRUD (Supabase when connected, LocalStorage fallback otherwise)
  const pendingRoundOrderRef = useRef(new Map());
  const applicationsRef = useRef(applications);
  useEffect(() => {
    applicationsRef.current = applications;
    pendingRoundOrderRef.current.clear();
  }, [applications]);

  const addInterviewRound = useCallback(
    async (applicationId, roundData) => {
      const targetApp = applicationsRef.current.find((a) => a.id === applicationId);
      const computedOrder = computeNextRoundOrder(targetApp?.rounds);
      const reservedOrder = pendingRoundOrderRef.current.get(applicationId);
      const roundOrder =
        typeof reservedOrder === 'number'
          ? Math.max(computedOrder, reservedOrder)
          : computedOrder;
      pendingRoundOrderRef.current.set(applicationId, roundOrder + 1);

      if (applicationsSource === 'supabase' && userId) {
        try {
          const created = await createInterviewRoundRecord(
            applicationId,
            roundData,
            userId,
            roundOrder
          );
          setApplications((prev) =>
            prev.map((app) =>
              app.id === applicationId
                ? { ...app, isSample: false, rounds: [...(app.rounds || []), created] }
                : app
            )
          );
          return created;
        } catch (err) {
          pendingRoundOrderRef.current.delete(applicationId);
          throw err;
        }
      }

      const newRound = {
        ...roundData,
        roundOrder,
        id: generateId('rnd'),
      };
      setApplications((prev) =>
        prev.map((app) =>
          app.id === applicationId
            ? { ...app, isSample: false, rounds: [...(app.rounds || []), newRound] }
            : app
        )
      );
      return newRound;
    },
    [applicationsSource, userId]
  );

  const updateInterviewRound = useCallback(
    async (applicationId, roundId, updates) => {
      if (applicationsSource === 'supabase' && userId) {
        const updated = await updateInterviewRoundRecord(roundId, updates, userId);
        setApplications((prev) =>
          prev.map((app) =>
            app.id === applicationId
              ? {
                  ...app,
                  isSample: false,
                  rounds: (app.rounds || []).map((r) => (r.id === roundId ? updated : r)),
                }
              : app
          )
        );
        return updated;
      }

      setApplications((prev) =>
        prev.map((app) =>
          app.id === applicationId
            ? {
                ...app,
                isSample: false,
                rounds: (app.rounds || []).map((r) => (r.id === roundId ? { ...r, ...updates } : r)),
              }
            : app
        )
      );
      return null;
    },
    [applicationsSource, userId]
  );

  const deleteInterviewRound = useCallback(
    async (applicationId, roundId) => {
      pendingRoundOrderRef.current.delete(applicationId);
      if (applicationsSource === 'supabase' && userId) {
        await deleteInterviewRoundRecord(roundId, userId);
      }
      setApplications((prev) =>
        prev.map((app) =>
          app.id === applicationId
            ? {
                ...app,
                isSample: false,
                rounds: (app.rounds || []).filter((r) => r.id !== roundId),
              }
            : app
        )
      );
    },
    [applicationsSource, userId]
  );

  const reorderInterviewRounds = useCallback(
    async (applicationId, fromIndex, toIndex) => {
      pendingRoundOrderRef.current.delete(applicationId);
      const targetApp = applicationsRef.current.find((a) => a.id === applicationId);
      const previousList = [...(targetApp?.rounds || [])];
      if (
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= previousList.length ||
        toIndex >= previousList.length ||
        fromIndex === toIndex
      ) {
        return;
      }

      const reordered = applyReorderedRounds(previousList, fromIndex, toIndex);

      setApplications((prev) =>
        prev.map((app) =>
          app.id === applicationId ? { ...app, isSample: false, rounds: reordered } : app
        )
      );

      if (applicationsSource === 'supabase' && userId) {
        try {
          await updateInterviewRoundOrder(applicationId, reordered, userId);
        } catch (err) {
          setApplications((prev) =>
            prev.map((app) =>
              app.id === applicationId ? { ...app, rounds: previousList } : app
            )
          );
          throw err;
        }
      }
    },
    [applicationsSource, userId]
  );

  // Calendar Events CRUD (Supabase when connected, LocalStorage fallback otherwise)
  const addEvent = useCallback(
    async (eventData) => {
      if (eventsSource === 'supabase' && userId) {
        const created = await createCalendarEventRecord(userId, eventData);
        setEvents((prev) => [...prev, created]);
        return created;
      }
      const newEvt = { ...eventData, id: generateId('evt'), isSample: false };
      setEvents((prev) => [...prev, newEvt]);
      return newEvt;
    },
    [eventsSource, userId]
  );

  const updateEvent = useCallback(
    async (id, updates) => {
      if (eventsSource === 'supabase' && userId) {
        const updated = await updateCalendarEventRecord(userId, id, updates);
        setEvents((prev) => prev.map((evt) => (evt.id === id ? updated : evt)));
        return updated;
      }
      setEvents((prev) =>
        prev.map((evt) => (evt.id === id ? { ...evt, ...updates, isSample: false } : evt))
      );
      return null;
    },
    [eventsSource, userId]
  );

  const deleteEvent = useCallback(
    async (id) => {
      if (eventsSource === 'supabase' && userId) {
        await deleteCalendarEventRecord(userId, id);
      }
      setEvents((prev) => prev.filter((evt) => evt.id !== id));
    },
    [eventsSource, userId]
  );

  // Preparation Tracker CRUD (Supabase when connected, LocalStorage fallback otherwise)
  const addPrepTopic = useCallback(
    async (topicData) => {
      if (prepSource === 'supabase' && userId) {
        const created = await createPreparationTopicRecord(userId, topicData);
        setPrepTopics((prev) => [created, ...prev]);
        return created;
      }
      const newTopic = { ...topicData, id: generateId('prep'), completed: false, isSample: false };
      setPrepTopics((prev) => [newTopic, ...prev]);
      return newTopic;
    },
    [prepSource, userId]
  );

  const updatePrepTopic = useCallback(
    async (id, updates) => {
      if (prepSource === 'supabase' && userId) {
        const updated = await updatePreparationTopicRecord(userId, id, updates);
        setPrepTopics((prev) => prev.map((t) => (t.id === id ? updated : t)));
        return updated;
      }
      setPrepTopics((prev) =>
        prev.map((t) => (t.id === id ? { ...t, ...updates, isSample: false } : t))
      );
      return null;
    },
    [prepSource, userId]
  );

  const togglePrepTopic = useCallback(
    async (id) => {
      const current = prepTopics.find((t) => t.id === id);
      if (!current) return;
      const nextCompleted = !current.completed;

      // Optimistic toggle with rollback if Supabase update fails
      setPrepTopics((prev) =>
        prev.map((t) => (t.id === id ? { ...t, completed: nextCompleted, isSample: false } : t))
      );

      if (prepSource === 'supabase' && userId) {
        try {
          await updatePreparationTopicRecord(userId, id, { completed: nextCompleted });
        } catch (err) {
          setPrepTopics((prev) =>
            prev.map((t) => (t.id === id ? { ...t, completed: current.completed } : t))
          );
          throw err;
        }
      }
    },
    [prepTopics, prepSource, userId]
  );

  const deletePrepTopic = useCallback(
    async (id) => {
      if (prepSource === 'supabase' && userId) {
        await deletePreparationTopicRecord(userId, id);
      }
      setPrepTopics((prev) => prev.filter((t) => t.id !== id));
    },
    [prepSource, userId]
  );

  const addStudySession = useCallback(
    async (sessionData) => {
      if (prepSource === 'supabase' && userId) {
        const created = await createStudySessionRecord(userId, sessionData);
        setStudySessions((prev) => [created, ...prev]);
        return created;
      }
      const newSession = { ...sessionData, id: generateId('sess'), isSample: false };
      setStudySessions((prev) => [newSession, ...prev]);
      return newSession;
    },
    [prepSource, userId]
  );

  const updateStudySession = useCallback(
    async (id, updates) => {
      if (prepSource === 'supabase' && userId) {
        const updated = await updateStudySessionRecord(userId, id, updates);
        setStudySessions((prev) => prev.map((s) => (s.id === id ? updated : s)));
        return updated;
      }
      setStudySessions((prev) =>
        prev.map((s) => (s.id === id ? { ...s, ...updates, isSample: false } : s))
      );
      return null;
    },
    [prepSource, userId]
  );

  const deleteStudySession = useCallback(
    async (id) => {
      if (prepSource === 'supabase' && userId) {
        await deleteStudySessionRecord(userId, id);
      }
      setStudySessions((prev) => prev.filter((s) => s.id !== id));
    },
    [prepSource, userId]
  );

  const addMockInterview = useCallback(
    async (mockData) => {
      if (prepSource === 'supabase' && userId) {
        const created = await createMockInterviewRecord(userId, mockData);
        setMockInterviews((prev) => [created, ...prev]);
        return created;
      }
      const newMock = { ...mockData, id: generateId('mock'), isSample: false };
      setMockInterviews((prev) => [newMock, ...prev]);
      return newMock;
    },
    [prepSource, userId]
  );

  const updateMockInterview = useCallback(
    async (id, updates) => {
      if (prepSource === 'supabase' && userId) {
        const updated = await updateMockInterviewRecord(userId, id, updates);
        setMockInterviews((prev) => prev.map((m) => (m.id === id ? updated : m)));
        return updated;
      }
      setMockInterviews((prev) =>
        prev.map((m) => (m.id === id ? { ...m, ...updates, isSample: false } : m))
      );
      return null;
    },
    [prepSource, userId]
  );

  const deleteMockInterview = useCallback(
    async (id) => {
      if (prepSource === 'supabase' && userId) {
        await deleteMockInterviewRecord(userId, id);
      }
      setMockInterviews((prev) => prev.filter((m) => m.id !== id));
    },
    [prepSource, userId]
  );

  // Resumes CRUD (Supabase Storage + DB when connected; IndexedDB + LocalStorage fallback)
  const addResume = useCallback(
    async ({ name, version, targetRole, file }) => {
      if (file) validateResumeFile(file);

      if (resumesSource === 'supabase' && userId) {
        const created = await uploadResumeRecord(userId, file, { name, version, targetRole });
        setResumes((prev) => [created, ...prev]);
        return created;
      }

      const id = generateId('res');
      let hasFileInDB = false;
      if (file) {
        await saveResumeBlob(id, file);
        hasFileInDB = true;
      }
      const meta = {
        id,
        name: name.trim(),
        version: version.trim() || 'v1.0',
        targetRole: targetRole?.trim() || 'General',
        fileName: file ? file.name : `${name.trim().replace(/\s+/g, '_')}.pdf`,
        fileSize: file ? file.size : 0,
        hasFileInDB,
        uploadedAt: new Date().toISOString(),
        isSample: false,
      };
      setResumes((prev) => [meta, ...prev]);
      return meta;
    },
    [resumesSource, userId]
  );

  const editResumeMetadata = useCallback(
    async (id, updates) => {
      if (resumesSource === 'supabase' && userId) {
        const updated = await updateResumeMetadata(userId, id, updates);
        setResumes((prev) => prev.map((r) => (r.id === id ? updated : r)));
        return updated;
      }
      setResumes((prev) =>
        prev.map((r) => (r.id === id ? { ...r, ...updates, isSample: false } : r))
      );
      return null;
    },
    [resumesSource, userId]
  );

  const downloadResume = useCallback(
    async (resume) => {
      if (resumesSource === 'supabase' && userId && resume.storagePath) {
        const { signedUrl, fileName } = await downloadResumeFile(userId, resume.id);
        const a = document.createElement('a');
        a.href = signedUrl;
        a.download = fileName || resume.fileName || `${resume.name}.pdf`;
        a.target = '_blank';
        a.rel = 'noreferrer';
        document.body.appendChild(a);
        a.click();
        a.remove();
        return true;
      }

      if (resume.hasFileInDB) {
        const record = await getResumeBlob(resume.id);
        if (record?.blob) {
          const url = URL.createObjectURL(record.blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = record.fileName || resume.fileName || `${resume.name}.pdf`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          URL.revokeObjectURL(url);
          return true;
        }
      }
      return false;
    },
    [resumesSource, userId]
  );

  const deleteResume = useCallback(
    async (id) => {
      if (resumesSource === 'supabase' && userId) {
        await deleteResumeRecord(userId, id);
      } else {
        try {
          await deleteResumeBlob(id);
        } catch {
          // Ignore if IndexedDB entry does not exist
        }
      }
      setResumes((prev) => prev.filter((r) => r.id !== id));
      // Clear dangling resumeId while preserving historical resumeVersion text
      setApplications((prev) =>
        prev.map((app) => (app.resumeId === id ? { ...app, resumeId: '' } : app))
      );
    },
    [resumesSource, userId]
  );

  // Export / Import / Sample Data Management
  const exportAllData = useCallback(() => {
    return {
      app: 'PlaceTrack',
      version: 1,
      exportedAt: new Date().toISOString(),
      data: {
        profile,
        settings,
        applications,
        events,
        prepTopics,
        studySessions,
        mockInterviews,
        resumes,
      },
    };
  }, [profile, settings, applications, events, prepTopics, studySessions, mockInterviews, resumes]);

  const importAllData = useCallback((payload) => {
    const source = payload?.data || payload;
    if (!source || typeof source !== 'object' || !Array.isArray(source.applications)) {
      throw new Error('Invalid PlaceTrack backup file format.');
    }
    const ensureArray = (val) => (Array.isArray(val) ? val : []);
    if (source.profile && typeof source.profile === 'object') setProfile(source.profile);
    if (source.settings && typeof source.settings === 'object') setSettings(source.settings);
    setApplications(source.applications);
    setEvents(ensureArray(source.events));
    setPrepTopics(ensureArray(source.prepTopics));
    setStudySessions(ensureArray(source.studySessions));
    setMockInterviews(ensureArray(source.mockInterviews));
    setResumes(ensureArray(source.resumes));
  }, []);

  const clearSampleData = useCallback(() => {
    setApplications((prev) => prev.filter((a) => !a.isSample));
    setEvents((prev) => prev.filter((e) => !e.isSample));
    setPrepTopics((prev) => prev.filter((p) => !p.isSample));
    setStudySessions((prev) => prev.filter((s) => !s.isSample));
    setMockInterviews((prev) => prev.filter((m) => !m.isSample));
    setResumes((prev) => prev.filter((r) => !r.isSample));
  }, []);

  const clearAllData = useCallback(async () => {
    await clearAllResumeBlobs().catch(() => {});
    setApplications([]);
    setEvents([]);
    setPrepTopics([]);
    setStudySessions([]);
    setMockInterviews([]);
    setResumes([]);
  }, []);

  const resetToSampleData = useCallback(async () => {
    await clearAllResumeBlobs().catch(() => {});
    setProfile(DEFAULT_PROFILE);
    setSettings(DEFAULT_SETTINGS);
    setResumes(createSampleResumes());
    setApplications(createSampleApplications());
    setEvents(createSampleEvents());
    setPrepTopics(createSamplePrepTopics());
    setStudySessions(createSampleStudySessions());
    setMockInterviews(createSampleMockInterviews());
  }, []);

  // Derived Notifications for Topbar
  const notifications = useMemo(
    () => computeUpcomingNotifications(applications, settings.notifications),
    [applications, settings.notifications]
  );

  const hasSampleData = useMemo(() => {
    return (
      applications.some((a) => a.isSample) ||
      events.some((e) => e.isSample) ||
      prepTopics.some((p) => p.isSample) ||
      resumes.some((r) => r.isSample)
    );
  }, [applications, events, prepTopics, resumes]);

  const value = {
    profile,
    profileSource,
    profileLoading,
    profileError,
    settings,
    applications,
    applicationsLoading,
    applicationsError,
    applicationsSource,
    events,
    eventsLoading,
    eventsError,
    eventsSource,
    prepTopics,
    studySessions,
    mockInterviews,
    prepSource,
    prepLoading,
    prepError,
    resumes,
    resumesSource,
    resumesLoading,
    resumesError,
    notifications,
    hasSampleData,
    updateProfile,
    updateSettings,
    addApplication,
    updateApplication,
    deleteApplication,
    addInterviewRound,
    updateInterviewRound,
    deleteInterviewRound,
    reorderInterviewRounds,
    addEvent,
    updateEvent,
    deleteEvent,
    addPrepTopic,
    updatePrepTopic,
    togglePrepTopic,
    deletePrepTopic,
    addStudySession,
    updateStudySession,
    deleteStudySession,
    addMockInterview,
    updateMockInterview,
    deleteMockInterview,
    addResume,
    editResumeMetadata,
    downloadResume,
    deleteResume,
    exportAllData,
    importAllData,
    clearSampleData,
    clearAllData,
    resetToSampleData,
    refreshCloudData,
  };

  return <PlaceTrackContext.Provider value={value}>{children}</PlaceTrackContext.Provider>;
}

export function usePlaceTrack() {
  const ctx = useContext(PlaceTrackContext);
  if (!ctx) throw new Error('usePlaceTrack must be used inside PlaceTrackProvider');
  return ctx;
}

