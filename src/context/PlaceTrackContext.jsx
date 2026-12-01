import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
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

const PlaceTrackContext = createContext(null);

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
  const [initial] = useState(() => initializeData());

  const [profile, setProfile] = useState(initial.profile);
  const [settings, setSettings] = useState(initial.settings);
  const [applications, setApplications] = useState(initial.applications);
  const [events, setEvents] = useState(initial.events);
  const [prepTopics, setPrepTopics] = useState(initial.prepTopics);
  const [studySessions, setStudySessions] = useState(initial.studySessions);
  const [mockInterviews, setMockInterviews] = useState(initial.mockInterviews);
  const [resumes, setResumes] = useState(initial.resumes);

  useEffect(() => { writeStorage(STORAGE_KEYS.PROFILE, profile); }, [profile]);
  useEffect(() => { writeStorage(STORAGE_KEYS.SETTINGS, settings); }, [settings]);
  useEffect(() => { writeStorage(STORAGE_KEYS.APPLICATIONS, applications); }, [applications]);
  useEffect(() => { writeStorage(STORAGE_KEYS.EVENTS, events); }, [events]);
  useEffect(() => { writeStorage(STORAGE_KEYS.PREP_TOPICS, prepTopics); }, [prepTopics]);
  useEffect(() => { writeStorage(STORAGE_KEYS.STUDY_SESSIONS, studySessions); }, [studySessions]);
  useEffect(() => { writeStorage(STORAGE_KEYS.MOCK_INTERVIEWS, mockInterviews); }, [mockInterviews]);
  useEffect(() => { writeStorage(STORAGE_KEYS.RESUMES, resumes); }, [resumes]);

  // Profile & Settings
  const updateProfile = useCallback((updates) => {
    setProfile((prev) => ({ ...prev, ...updates, isSample: false }));
  }, []);

  const updateSettings = useCallback((updates) => {
    setSettings((prev) => ({ ...prev, ...updates }));
  }, []);

  // Applications CRUD
  const addApplication = useCallback((appData) => {
    const newApp = {
      ...appData,
      id: generateId('app'),
      rounds: appData.rounds || [],
      isSample: false,
      createdAt: new Date().toISOString(),
    };
    setApplications((prev) => [newApp, ...prev]);
    return newApp;
  }, []);

  const updateApplication = useCallback((id, updates) => {
    setApplications((prev) =>
      prev.map((app) => (app.id === id ? { ...app, ...updates, isSample: false } : app))
    );
  }, []);

  const deleteApplication = useCallback((id) => {
    setApplications((prev) => prev.filter((app) => app.id !== id));
  }, []);

  // Dynamic Interview Rounds CRUD
  const addInterviewRound = useCallback((applicationId, roundData) => {
    const newRound = {
      ...roundData,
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
  }, []);

  const updateInterviewRound = useCallback((applicationId, roundId, updates) => {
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
  }, []);

  const deleteInterviewRound = useCallback((applicationId, roundId) => {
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
  }, []);

  const reorderInterviewRounds = useCallback((applicationId, fromIndex, toIndex) => {
    setApplications((prev) =>
      prev.map((app) => {
        if (app.id !== applicationId) return app;
        const list = [...(app.rounds || [])];
        if (
          fromIndex < 0 ||
          toIndex < 0 ||
          fromIndex >= list.length ||
          toIndex >= list.length ||
          fromIndex === toIndex
        ) {
          return app;
        }
        const [moved] = list.splice(fromIndex, 1);
        list.splice(toIndex, 0, moved);
        return { ...app, isSample: false, rounds: list };
      })
    );
  }, []);

  // Calendar Events CRUD
  const addEvent = useCallback((eventData) => {
    const newEvt = { ...eventData, id: generateId('evt'), isSample: false };
    setEvents((prev) => [...prev, newEvt]);
    return newEvt;
  }, []);

  const updateEvent = useCallback((id, updates) => {
    setEvents((prev) =>
      prev.map((evt) => (evt.id === id ? { ...evt, ...updates, isSample: false } : evt))
    );
  }, []);

  const deleteEvent = useCallback((id) => {
    setEvents((prev) => prev.filter((evt) => evt.id !== id));
  }, []);

  // Preparation Tracker CRUD
  const addPrepTopic = useCallback((topicData) => {
    const newTopic = { ...topicData, id: generateId('prep'), completed: false, isSample: false };
    setPrepTopics((prev) => [newTopic, ...prev]);
    return newTopic;
  }, []);

  const togglePrepTopic = useCallback((id) => {
    setPrepTopics((prev) =>
      prev.map((t) => (t.id === id ? { ...t, completed: !t.completed, isSample: false } : t))
    );
  }, []);

  const deletePrepTopic = useCallback((id) => {
    setPrepTopics((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addStudySession = useCallback((sessionData) => {
    const newSession = { ...sessionData, id: generateId('sess'), isSample: false };
    setStudySessions((prev) => [newSession, ...prev]);
    return newSession;
  }, []);

  const deleteStudySession = useCallback((id) => {
    setStudySessions((prev) => prev.filter((s) => s.id !== id));
  }, []);

  const addMockInterview = useCallback((mockData) => {
    const newMock = { ...mockData, id: generateId('mock'), isSample: false };
    setMockInterviews((prev) => [newMock, ...prev]);
    return newMock;
  }, []);

  const deleteMockInterview = useCallback((id) => {
    setMockInterviews((prev) => prev.filter((m) => m.id !== id));
  }, []);

  // Resumes CRUD (Metadata in LocalStorage, File in IndexedDB)
  const addResume = useCallback(async ({ name, version, targetRole, file }) => {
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
  }, []);

  const downloadResume = useCallback(async (resume) => {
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
  }, []);

  const deleteResume = useCallback(async (id) => {
    try {
      await deleteResumeBlob(id);
    } catch {
      // Ignore if IndexedDB entry does not exist
    }
    setResumes((prev) => prev.filter((r) => r.id !== id));
    setApplications((prev) =>
      prev.map((app) => (app.resumeId === id ? { ...app, resumeId: '' } : app))
    );
  }, []);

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
  const notifications = useMemo(() => {
    const items = [];
    const now = new Date();
    const inSevenDays = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    if (settings.notifications?.interviewReminders !== false) {
      applications.forEach((app) => {
        (app.rounds || []).forEach((round) => {
          if (
            (round.status === 'Scheduled' || round.status === 'Rescheduled') &&
            round.dateTime
          ) {
            const dt = new Date(round.dateTime);
            if (dt >= now && dt <= inSevenDays) {
              items.push({
                id: `notif_rnd_${round.id}`,
                kind: 'interview',
                title: `${app.companyName}: ${round.roundName}`,
                dateTime: round.dateTime,
                route: '/interviews',
              });
            }
          }
        });
      });
    }

    if (settings.notifications?.deadlineAlerts !== false) {
      applications.forEach((app) => {
        if (
          app.deadline &&
          !['Offer', 'Rejected', 'Withdrawn'].includes(app.status)
        ) {
          const dt = new Date(`${app.deadline}T23:59:59`);
          if (!Number.isNaN(dt.getTime()) && dt >= now && dt <= inSevenDays) {
            items.push({
              id: `notif_dl_${app.id}`,
              kind: 'deadline',
              title: `${app.companyName} application deadline`,
              dateTime: app.deadline,
              route: '/applications',
            });
          }
        }
      });
    }

    return items.sort((a, b) => new Date(a.dateTime) - new Date(b.dateTime));
  }, [applications, settings.notifications]);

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
    settings,
    applications,
    events,
    prepTopics,
    studySessions,
    mockInterviews,
    resumes,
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
    togglePrepTopic,
    deletePrepTopic,
    addStudySession,
    deleteStudySession,
    addMockInterview,
    deleteMockInterview,
    addResume,
    downloadResume,
    deleteResume,
    exportAllData,
    importAllData,
    clearSampleData,
    clearAllData,
    resetToSampleData,
  };

  return <PlaceTrackContext.Provider value={value}>{children}</PlaceTrackContext.Provider>;
}

export function usePlaceTrack() {
  const ctx = useContext(PlaceTrackContext);
  if (!ctx) throw new Error('usePlaceTrack must be used inside PlaceTrackProvider');
  return ctx;
}

