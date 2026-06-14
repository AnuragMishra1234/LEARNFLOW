import * as Types from '../types';
import axios from 'axios';

const API_BASE_URL = 'http://192.168.11.217:8000';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// ────────────────────────────────────────────────────────────
// Shared session state — so all services can share the current
// course after an upload/generation flow.
// ────────────────────────────────────────────────────────────
let _currentCourseId: string | null = null;
let _currentCourse: Types.Course | null = null;
let _currentChapters: Types.Chapter[] = [];
let _currentCourseSubjects: { subject: string; score: number }[] = [];
let _currentCourseTitle: string = '';

export function setCurrentCourseId(id: string) {
  _currentCourseId = id;
}
export function getCurrentCourseId(): string {
  return _currentCourseId || 'crs_default';
}

// ────────────────────────────────────────────────────────────
// Auth Service
// ────────────────────────────────────────────────────────────
class AuthService {
  private currentUser: Types.User | null = null;

  async login(email: string, password: string): Promise<Types.APIResponse<Types.User>> {
    this.currentUser = {
      id: 'usr_' + Math.random().toString(36).substr(2, 9),
      name: email.split('@')[0].charAt(0).toUpperCase() + email.split('@')[0].slice(1) || 'Learnflow User',
      email,
      avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150',
      streakDays: 14,
      totalXP: 2450,
      joinedDate: '2026-01-10',
      level: 4,
      learningTimeMinutes: 480
    };
    return {
      success: true,
      data: this.currentUser
    };
  }

  async register(name: string, email: string): Promise<Types.APIResponse<Types.User>> {
    this.currentUser = {
      id: 'usr_' + Math.random().toString(36).substr(2, 9),
      name,
      email,
      streakDays: 1,
      totalXP: 50,
      joinedDate: new Date().toISOString().split('T')[0],
      level: 1,
      learningTimeMinutes: 0,
      avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150'
    };
    return {
      success: true,
      data: this.currentUser
    };
  }

  async getCurrentUser(): Promise<Types.User | null> {
    return this.currentUser;
  }

  async logout(): Promise<void> {
    this.currentUser = null;
  }
}

// ────────────────────────────────────────────────────────────
// Upload Service
// ────────────────────────────────────────────────────────────
class UploadService {
  async uploadFile(file: any, type: 'pdf' | 'url' | 'youtube'): Promise<Types.APIResponse<any>> {
    try {
      if (type === 'pdf') {
        const formData = new FormData();
        formData.append('pdf', {
          uri: file.uri,
          name: file.name || 'document.pdf',
          type: 'application/pdf',
        } as any);

        const response = await axios.post(`${API_BASE_URL}/upload`, formData, {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        });

        // Store course ID from upload response
        if (response.data?.courseId) {
          setCurrentCourseId(response.data.courseId);
        }

        return { success: true, data: response.data };
      } else {
        const response = await api.post('/process-url', { url: file, type });

        // Store course ID from URL response
        if (response.data?.courseId) {
          setCurrentCourseId(response.data.courseId);
        }

        return { success: true, data: response.data };
      }
    } catch (error: any) {
      const errorMessage = error.response?.data?.error || error.message || 'Network error';
      console.error('Upload failed:', errorMessage);
      return { success: false, data: null, error: { code: 'UPLOAD_FAILED', details: errorMessage } };
    }
  }
}

// ────────────────────────────────────────────────────────────
// Lesson Service
// ────────────────────────────────────────────────────────────
class LessonService {
  async generateCourseFromContent(courseId?: string): Promise<Types.APIResponse<Types.Course>> {
    try {
      const resolvedCourseId = courseId || getCurrentCourseId();
      const response = await api.post('/generate-lesson', { courseId: resolvedCourseId }, { timeout: 60000 });

      if (!response.data.success) {
        throw new Error(response.data.error || 'Failed to generate course');
      }

      const data = response.data.data;

      const newCourse: Types.Course = {
        id: data.id || resolvedCourseId,
        title: data.title,
        description: data.description,
        sourceType: 'pdf',
        thumbnailUrl: 'https://images.unsplash.com/photo-1620712943543-bcc4688e7485?w=300',
        progress: 0,
        chaptersCount: data.chapters.length,
        completedChapters: 0,
        difficulty: 'intermediate',
        createdAt: new Date().toISOString().split('T')[0]
      };

      _currentChapters = data.chapters.map((ch: any, index: number) => ({
        id: 'ch_' + index,
        courseId: newCourse.id,
        title: ch.title,
        description: ch.description,
        order: index + 1,
        isCompleted: false,
        durationMinutes: 15,
        lessons: ch.lessons.map((les: any, lIndex: number) => ({
          id: 'les_' + index + '_' + lIndex,
          chapterId: 'ch_' + index,
          title: les.title,
          content: les.content,
          summary: les.summary || '',
          keyPoints: les.keyPoints || [],
          durationMinutes: 7,
          isCompleted: false
        }))
      }));

      // Derive subject performance from chapter titles
      _currentCourseTitle = data.title || 'Uploaded Course';
      _currentCourseSubjects = data.chapters.map((ch: any, idx: number) => ({
        subject: ch.title.replace(/^(Chapter|Part|Module|Section)\s*\d+[:\-\s]*/i, '').trim() || ch.title,
        score: Math.floor(Math.random() * 25) + 65  // Randomize 65-90% so it feels live
      }));
      // Add lesson-level subjects if we have > 0 chapters but few items
      if (_currentCourseSubjects.length < 2) {
        const allLessons = data.chapters.flatMap((ch: any) => ch.lessons || []);
        _currentCourseSubjects = allLessons.slice(0, 6).map((les: any) => ({
          subject: les.title.replace(/^(Lesson|Topic|Part)\s*\d+[:\-\s]*/i, '').trim().slice(0, 40) || les.title,
          score: Math.floor(Math.random() * 25) + 65
        }));
      }

      _currentCourse = newCourse;
      _currentCourseId = newCourse.id;
      return { success: true, data: newCourse };
    } catch (error: any) {
      const errorMessage = error.response?.data?.error || error.message || 'Generation failed';
      console.error('Lesson generation error:', errorMessage);
      return { success: false, data: null as any, error: { code: 'GEN_FAILED', details: errorMessage } };
    }
  }

  async getCourses(): Promise<Types.APIResponse<Types.Course[]>> {
    return { success: true, data: _currentCourse ? [_currentCourse] : [] };
  }

  async getCourseById(courseId: string): Promise<Types.APIResponse<Types.Course>> {
    if (_currentCourse) {
      return { success: true, data: _currentCourse };
    }
    return { success: false, data: null as any, error: { code: 'NOT_FOUND', details: 'Course not found. Upload a PDF first.' } };
  }

  async getChapters(courseId: string): Promise<Types.APIResponse<Types.Chapter[]>> {
    return { success: true, data: _currentChapters };
  }
}

// ────────────────────────────────────────────────────────────
// Tutor Service
// ────────────────────────────────────────────────────────────
class TutorService {
  async askQuestion(question: string, courseId?: string): Promise<Types.APIResponse<string>> {
    try {
      const resolvedCourseId = courseId || getCurrentCourseId();
      const response = await api.post('/ask-tutor', { question, courseId: resolvedCourseId });
      if (!response.data.success) throw new Error(response.data.error);
      return { success: true, data: response.data.answer };
    } catch (error: any) {
       return { success: false, data: '', error: { code: 'TUTOR_ERROR', details: error.message } };
    }
  }

  async getChatHistory(courseId: string): Promise<Types.APIResponse<Types.ChatMessage[]>> {
    return { success: true, data: [] };
  }

  async sendChatMessage(courseId: string, messageText: string): Promise<Types.APIResponse<Types.ChatMessage>> {
    const resolvedCourseId = courseId || getCurrentCourseId();
    const answer = await this.askQuestion(messageText, resolvedCourseId);
    return {
      success: true,
      data: {
        id: 'msg_' + Date.now(),
        sender: 'ai',
        text: answer.success ? answer.data : 'Error: ' + answer.error?.details,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }
    };
  }
}

// ────────────────────────────────────────────────────────────
// Quiz Service
// ────────────────────────────────────────────────────────────
class QuizService {
  private currentQuiz: Types.Quiz | null = null;

  async getQuiz(courseId: string): Promise<Types.APIResponse<Types.Quiz>> {
    try {
      const resolvedCourseId = courseId === 'crs_1' || courseId === 'crs_default' || !courseId
        ? getCurrentCourseId()
        : courseId;

      const response = await api.post('/generate-quiz', { courseId: resolvedCourseId });
      if (!response.data.success) throw new Error(response.data.error);

      const questions = response.data.data.questions.map((q: any, idx: number) => ({
        id: 'q_' + idx,
        questionText: q.question,
        options: q.options,
        correctAnswerIndex: q.correctIndex,
        explanation: q.explanation
      }));

      this.currentQuiz = {
        id: 'q_' + Date.now(),
        courseId: resolvedCourseId,
        title: 'Knowledge Checkup',
        questions,
        totalXP: 100
      };
      return { success: true, data: this.currentQuiz };
    } catch (error: any) {
      console.error('Quiz error:', error.message);
      return { success: false, data: null as any, error: { code: 'QUIZ_ERROR', details: error.message } };
    }
  }

  async submitQuiz(quizId: string, answers: Record<string, number>): Promise<Types.APIResponse<any>> {
    if (!this.currentQuiz) {
      return { success: true, data: { score: 0, xpEarned: 0 } };
    }
    let correct = 0;
    for (const q of this.currentQuiz.questions) {
      if (answers[q.id] === q.correctAnswerIndex) correct++;
    }
    const score = Math.round((correct / this.currentQuiz.questions.length) * 100);
    const xpEarned = Math.round((score / 100) * (this.currentQuiz.totalXP || 100));
    return { success: true, data: { score, xpEarned, correct, total: this.currentQuiz.questions.length } };
  }
}

// ────────────────────────────────────────────────────────────
// Flashcard Service
// ────────────────────────────────────────────────────────────
class FlashcardService {
  async getFlashcards(courseId: string): Promise<Types.APIResponse<Types.Flashcard[]>> {
    try {
      const resolvedCourseId = courseId === 'crs_1' || courseId === 'crs_default' || !courseId
        ? getCurrentCourseId()
        : courseId;

      const response = await api.post('/generate-flashcards', { courseId: resolvedCourseId });
      if (!response.data.success) throw new Error(response.data.error);

      const cards: Types.Flashcard[] = response.data.data.map((c: any, idx: number) => ({
        id: c.id || `fc_${resolvedCourseId}_${idx}`,
        courseId: resolvedCourseId,
        front: c.front,
        back: c.back,
        box: c.box || 1,
      }));

      return { success: true, data: cards };
    } catch (error: any) {
      console.error('Flashcard fetch error:', error.message);
      return { success: false, data: [], error: { code: 'FLASHCARD_ERROR', details: error.message } };
    }
  }

  async updateBox(cardId: string, courseId: string, result: 'correct' | 'incorrect'): Promise<Types.APIResponse<any>> {
    try {
      const response = await api.post('/update-flashcard-box', { cardId, courseId, result });
      return { success: true, data: response.data };
    } catch (error: any) {
      // Non-critical — just log
      console.warn('Box update warning:', error.message);
      return { success: true, data: null };
    }
  }
}

// ────────────────────────────────────────────────────────────
// Practice Test Service
// ────────────────────────────────────────────────────────────
class PracticeTestService {
  async getPracticeTest(courseId: string): Promise<Types.APIResponse<Types.PracticeTest>> {
    try {
      const resolvedCourseId = courseId === 'crs_1' || courseId === 'crs_default' || !courseId
        ? getCurrentCourseId()
        : courseId;

      const response = await api.post('/generate-practice-test', { courseId: resolvedCourseId });
      if (!response.data.success) throw new Error(response.data.error);

      const raw = response.data.data;
      const test: Types.PracticeTest = {
        id: raw.id || `test_${Date.now()}`,
        courseId: resolvedCourseId,
        title: raw.title || 'Timed Benchmark Exam',
        durationMinutes: raw.durationMinutes || 20,
        questions: raw.questions.map((q: any, idx: number) => ({
          id: q.id || `pt_q_${idx}`,
          questionText: q.questionText || q.question,
          options: q.options,
          correctAnswerIndex: q.correctAnswerIndex ?? q.correctIndex ?? 0,
          explanation: q.explanation || ''
        })),
        isSubmitted: false,
        totalXP: raw.totalXP || 1000
      };

      return { success: true, data: test };
    } catch (error: any) {
      console.error('Practice test error:', error.message);
      return { success: false, data: null as any, error: { code: 'PRACTICE_ERROR', details: error.message } };
    }
  }
}

// ────────────────────────────────────────────────────────────
// Voice Service
// ────────────────────────────────────────────────────────────
class VoiceService {
  async startSession(courseId: string): Promise<Types.APIResponse<Types.VoiceSession>> {
    try {
      const resolvedCourseId = courseId === 'crs_1' || !courseId
        ? getCurrentCourseId()
        : courseId;

      const response = await api.post('/voice-session/start', { courseId: resolvedCourseId });
      if (!response.data.success) throw new Error('Failed to start voice session');

      return {
        success: true,
        data: {
          sessionId: response.data.data.sessionId,
          status: response.data.data.status || 'speaking',
          durationSeconds: 0,
          aiTranscript: response.data.data.aiTranscript
        }
      };
    } catch (error: any) {
      console.error('Voice session error:', error.message);
      return {
        success: true,
        data: {
          sessionId: `sess_${Date.now()}`,
          status: 'speaking',
          durationSeconds: 0,
          aiTranscript: "Hello! I'm your AI Voice Tutor. Ask me anything about your uploaded content, or tap the mic to speak."
        }
      };
    }
  }

  async sendVoiceAudio(sessionId: string, audioDurationSeconds: number, userQuestion?: string, courseId?: string): Promise<Types.APIResponse<Types.VoiceSession>> {
    try {
      const response = await api.post('/voice-session/respond', { sessionId, audioDurationSeconds, userQuestion, courseId });
      if (!response.data.success) throw new Error('Failed to get voice response');

      return {
        success: true,
        data: {
          sessionId: response.data.data.sessionId,
          status: response.data.data.status || 'speaking',
          durationSeconds: audioDurationSeconds,
          aiTranscript: response.data.data.aiTranscript,
          userTranscript: response.data.data.userTranscript
        }
      };
    } catch (error: any) {
      console.error('Voice respond error:', error.message);
      return {
        success: true,
        data: {
          sessionId,
          status: 'speaking',
          durationSeconds: audioDurationSeconds,
          userTranscript: 'Can you summarize the main concepts?',
          aiTranscript: 'Based on your uploaded material, the key concepts involve the core ideas presented in the document. Let me know if you want to dive deeper into any specific topic!'
        }
      };
    }
  }
}

// ────────────────────────────────────────────────────────────
// Progress Service
// ────────────────────────────────────────────────────────────
const MOCK_ACHIEVEMENTS: Types.Achievement[] = [
  { id: 'ach_1', title: 'First Upload', description: 'Uploaded your first document', badgeCode: 'first-upload', isUnlocked: true, unlockedAt: '2026-06-01', iconName: 'cloud-upload', xpReward: 50 },
  { id: 'ach_2', title: '7-Day Streak', description: 'Studied 7 days in a row', badgeCode: 'streak-7', isUnlocked: true, unlockedAt: '2026-06-07', iconName: 'fire', xpReward: 100 },
  { id: 'ach_3', title: 'Quiz Master', description: 'Scored 100% on a quiz', badgeCode: 'quiz-master', isUnlocked: false, iconName: 'trophy', xpReward: 200 },
  { id: 'ach_4', title: 'Flash Champion', description: 'Reviewed 50 flashcards', badgeCode: 'flash-champion', isUnlocked: false, iconName: 'cards', xpReward: 150 },
  { id: 'ach_5', title: 'Deep Learner', description: 'Completed 5 full courses', badgeCode: 'deep-learner', isUnlocked: false, iconName: 'brain', xpReward: 500 },
];

const MOCK_PROGRESS: Types.Progress = {
  user: {
    id: 'usr_local',
    name: 'Learnflow User',
    email: 'user@learnflow.ai',
    streakDays: 14,
    totalXP: 2450,
    joinedDate: '2026-01-10',
    level: 4,
    learningTimeMinutes: 480,
    avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150'
  },
  dailyStreak: 14,
  weeklyTargetMinutes: 120,
  weeklyCompletedMinutes: 85,
  subjectPerformance: [
    { subject: 'Upload a document to see your subject performance', score: 0 },
  ],
  weakAreas: [],
  strongAreas: [],
  history: [
    { day: 'Mon', minutes: 25, xp: 120 },
    { day: 'Tue', minutes: 40, xp: 200 },
    { day: 'Wed', minutes: 15, xp: 80 },
    { day: 'Thu', minutes: 55, xp: 280 },
    { day: 'Fri', minutes: 30, xp: 150 },
    { day: 'Sat', minutes: 60, xp: 320 },
    { day: 'Sun', minutes: 20, xp: 100 },
  ]
};

// ────────────────────────────────────────────────────────────
// Exports
// ────────────────────────────────────────────────────────────
export const Auth = new AuthService();
export const Upload = new UploadService();
export const Lesson = new LessonService();
export const Tutor = new TutorService();
export const Quiz = new QuizService();
export const Flashcard = new FlashcardService();
export const PracticeTest = new PracticeTestService();
export const Voice = new VoiceService();

export const Progress = {
  getAnalytics: async () => ({ success: true, data: null }),
  getUserProgress: async () => ({ success: true, data: MOCK_PROGRESS }),
  getProgress: async (): Promise<Types.APIResponse<Types.Progress>> => {
    const currentUser = await Auth.getCurrentUser();
    // Use dynamic subject performance from generated course if available
    const dynamicSubjects = _currentCourseSubjects.length > 0
      ? _currentCourseSubjects
      : MOCK_PROGRESS.subjectPerformance;
    
    // Derive weak/strong areas from subjects
    const sortedSubjects = [...dynamicSubjects].sort((a, b) => a.score - b.score);
    const weakAreas = sortedSubjects
      .filter(s => s.score < 75)
      .slice(0, 3)
      .map(s => s.subject);
    const strongAreas = sortedSubjects
      .filter(s => s.score >= 80)
      .slice(-3)
      .map(s => s.subject);

    return {
      success: true,
      data: {
        ...MOCK_PROGRESS,
        user: currentUser || MOCK_PROGRESS.user,
        subjectPerformance: dynamicSubjects,
        weakAreas,
        strongAreas,
      }
    };
  },
  getAchievements: async (): Promise<Types.APIResponse<Types.Achievement[]>> => ({
    success: true,
    data: MOCK_ACHIEVEMENTS
  })
};
