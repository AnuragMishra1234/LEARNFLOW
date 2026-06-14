import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Dimensions,
  TouchableOpacity,
  FlatList,
  Modal,
  Alert,
  Animated,
  StatusBar,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Button, TextInput, Avatar as PaperAvatar, IconButton, SegmentedButtons, ProgressBar } from 'react-native-paper';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, SPACING, TYPOGRAPHY, SHADOWS, ANIMATIONS } from '../theme';
import { RootStackParamList } from '../navigation';
import * as Services from '../services';
import * as Types from '../types';
import * as DocumentPicker from 'expo-document-picker';
import {
  GlassCard,
  GradientButton,
  AvatarTeacher,
  AITutorWidget,
  UploadWidget,
  CourseCard,
  LessonCard,
  ProgressCard,
  AnalyticsCard,
  StatisticCard,
  Flashcard,
  QuizCard,
  AchievementBadge,
  EmptyState,
  ErrorState,
  LoadingState,
  SkeletonLoader,
  AppHeader,
  SearchBar,
  ProgressRing,
  ChartWidgets
} from '../components';

const { width, height } = Dimensions.get('window');
type NavProp = StackNavigationProp<RootStackParamList>;

// ─── 1. SplashScreen ─────────────────────────────────────────────────────────
export const SplashScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const logoScale = useRef(new Animated.Value(0.3)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const tagOpacity = useRef(new Animated.Value(0)).current;
  const glowAnim = useRef(new Animated.Value(0)).current;
  const [tagline, setTagline] = useState('');
  const fullTagline = 'YOUR PERSONAL AI TEACHER';

  useEffect(() => {
    // Logo reveal
    Animated.parallel([
      Animated.spring(logoScale, { toValue: 1, tension: 80, friction: 6, useNativeDriver: true }),
      Animated.timing(logoOpacity, { toValue: 1, duration: 600, useNativeDriver: true }),
    ]).start(() => {
      // Typewriter effect
      let i = 0;
      const interval = setInterval(() => {
        i++;
        setTagline(fullTagline.slice(0, i));
        if (i >= fullTagline.length) clearInterval(interval);
      }, 55);

      Animated.timing(tagOpacity, { toValue: 1, duration: 300, useNativeDriver: true }).start();

      // Glow pulse
      Animated.loop(
        Animated.sequence([
          Animated.timing(glowAnim, { toValue: 1, duration: 1000, useNativeDriver: true }),
          Animated.timing(glowAnim, { toValue: 0.4, duration: 1000, useNativeDriver: true }),
        ])
      ).start();
    });

    const timer = setTimeout(() => navigation.replace('Onboarding'), 3000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <View style={[styles.container, styles.center]}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      <LinearGradient colors={['#0d0620', '#080C18', '#080C18']} style={StyleSheet.absoluteFillObject} />

      {/* Particle-like background orbs */}
      <View style={styles.splashOrb1} />
      <View style={styles.splashOrb2} />

      <Animated.View style={[styles.center, { opacity: logoOpacity, transform: [{ scale: logoScale }] }]}>
        <Animated.View
          style={{
            shadowColor: COLORS.primary,
            shadowRadius: glowAnim.interpolate({ inputRange: [0, 1], outputRange: [12, 28] }),
            shadowOpacity: glowAnim,
            shadowOffset: { width: 0, height: 0 },
          }}
        >
          <LinearGradient colors={COLORS.gradients.hero as any} style={styles.splashLogoCircle}>
            <MaterialCommunityIcons name="brain" size={52} color={COLORS.text} />
          </LinearGradient>
        </Animated.View>

        <Text style={[TYPOGRAPHY.hero, { color: COLORS.text, marginTop: SPACING.lg, textAlign: 'center' }]}>
          LearnFlow
        </Text>

        <Animated.View style={{ opacity: tagOpacity, marginTop: SPACING.sm }}>
          <Text style={[TYPOGRAPHY.label, { color: COLORS.accent, letterSpacing: 3 }]}>
            {tagline}
            <Text style={{ color: COLORS.primary }}>|</Text>
          </Text>
        </Animated.View>
      </Animated.View>

      <View style={styles.splashFooter}>
        <View style={styles.splashDotRow}>
          {[0, 1, 2].map(i => (
            <Animated.View
              key={i}
              style={[
                styles.splashDot,
                {
                  opacity: glowAnim,
                  backgroundColor: i === 1 ? COLORS.accent : COLORS.primary,
                  transform: [{ scale: i === 1 ? glowAnim.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.3] }) : new Animated.Value(1) }],
                },
              ]}
            />
          ))}
        </View>
        <Text style={[TYPOGRAPHY.caption, { color: COLORS.textMuted, marginTop: SPACING.md }]}>
          Powered by AI · RAG · NLP
        </Text>
      </View>
    </View>
  );
};

// ─── 2. OnboardingScreen ─────────────────────────────────────────────────────
export const OnboardingScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const [step, setStep] = useState(0);
  const slideAnim = useRef(new Animated.Value(0)).current;
  const iconScale = useRef(new Animated.Value(1)).current;

  const onboardingData = [
    {
      title: 'Transform Any Content',
      desc: 'Upload PDFs, YouTube links, or websites and watch AI distill them into high-impact courses, lessons, and tests instantly.',
      icon: 'cloud-upload-outline',
      gradient: COLORS.gradients.primary,
    },
    {
      title: 'Your Personal AI Tutor',
      desc: 'Chat with a real-time AI tutor that answers questions, explains concepts, and walks you through complex topics step-by-step.',
      icon: 'robot',
      gradient: COLORS.gradients.accent,
    },
    {
      title: 'Learn Anywhere, Anytime',
      desc: 'Your personalized lessons, flashcards, and quizzes — always at your fingertips. Track your progress and earn achievements.',
      icon: 'lightning-bolt',
      gradient: COLORS.gradients.success,
    }
  ];

  const animateStep = (nextStep: number) => {
    Animated.sequence([
      Animated.parallel([
        Animated.timing(iconScale, { toValue: 0.7, duration: 150, useNativeDriver: true }),
        Animated.timing(slideAnim, { toValue: -30, duration: 150, useNativeDriver: true }),
      ]),
    ]).start(() => {
      setStep(nextStep);
      slideAnim.setValue(40);
      Animated.parallel([
        Animated.spring(iconScale, { toValue: 1, tension: 120, friction: 6, useNativeDriver: true }),
        Animated.spring(slideAnim, { toValue: 0, tension: 100, friction: 8, useNativeDriver: true }),
      ]).start();
    });
  };

  const handleNext = () => {
    if (step < 2) animateStep(step + 1);
    else navigation.replace('Auth');
  };

  const current = onboardingData[step];

  return (
    <View style={[styles.container, { backgroundColor: COLORS.background }]}>
      <LinearGradient colors={['#0d0620', COLORS.background, COLORS.background]} style={StyleSheet.absoluteFillObject} />
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />

      <TouchableOpacity onPress={() => navigation.replace('Auth')} style={styles.skipButton}>
        <Text style={[TYPOGRAPHY.bodyMedium, { color: COLORS.textSecondary }]}>Skip</Text>
      </TouchableOpacity>

      <View style={[styles.center, { flex: 1, paddingHorizontal: SPACING.xl }]}>
        <Animated.View style={{ transform: [{ scale: iconScale }, { translateY: slideAnim }] }}>
          <LinearGradient colors={current.gradient as any} style={styles.onboardingIconCircle}>
            <MaterialCommunityIcons name={current.icon as any} size={56} color={COLORS.text} />
          </LinearGradient>
        </Animated.View>

        <Animated.View style={{ opacity: iconScale, transform: [{ translateY: slideAnim }], alignItems: 'center' }}>
          <Text style={[TYPOGRAPHY.h1, { color: COLORS.text, textAlign: 'center', marginTop: SPACING.xl, lineHeight: 38 }]}>
            {current.title}
          </Text>
          <Text style={[TYPOGRAPHY.body, { color: COLORS.textSecondary, textAlign: 'center', marginTop: SPACING.md, lineHeight: 24 }]}>
            {current.desc}
          </Text>
        </Animated.View>
      </View>

      <View style={styles.onboardingFooter}>
        {/* Step dots */}
        <View style={styles.dotRow}>
          {[0, 1, 2].map(i => (
            <Animated.View key={i} style={[styles.dot, {
              width: i === step ? 24 : 8,
              backgroundColor: i === step ? COLORS.accent : COLORS.border,
            }]} />
          ))}
        </View>

        <GradientButton
          title={step === 2 ? 'Get Started →' : 'Next →'}
          onPress={handleNext}
          style={{ width: 160 }}
          variant={step === 2 ? 'success' : 'primary'}
        />
      </View>
    </View>
  );
};

// ─── 3. AuthScreen ───────────────────────────────────────────────────────────
export const AuthScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const shakeAnim = useRef(new Animated.Value(0)).current;
  const formOpacity = useRef(new Animated.Value(0)).current;
  const formTranslate = useRef(new Animated.Value(30)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(formOpacity, { toValue: 1, duration: 500, useNativeDriver: true }),
      Animated.spring(formTranslate, { toValue: 0, tension: 80, friction: 8, useNativeDriver: true }),
    ]).start();
  }, []);

  const shakeError = () => {
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: 8, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -8, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 6, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -6, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 0, duration: 60, useNativeDriver: true }),
    ]).start();
  };

  const handleSubmit = async () => {
    setLoading(true);
    setError('');
    try {
      if (isLogin) {
        const res = await Services.Auth.login(email, password);
        if (res.success) {
          navigation.replace('MainTabs');
        } else {
          setError(res.error?.details || 'Login failed. Please check your credentials.');
          shakeError();
        }
      } else {
        const res = await Services.Auth.register(name, email);
        if (res.success) {
          navigation.replace('MainTabs');
        } else {
          setError('Registration failed. Try a different email.');
          shakeError();
        }
      }
    } catch (err) {
      setError('Network error. Check your connection.');
      shakeError();
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <LinearGradient colors={['#0d0620', '#080C18', '#0d1121']} style={StyleSheet.absoluteFillObject} />
      <View style={styles.splashOrb1} />
      <View style={styles.splashOrb2} />
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />

      <ScrollView contentContainerStyle={styles.authScrollContent} keyboardShouldPersistTaps="handled">
        {/* Logo section */}
        <View style={[styles.center, { marginBottom: SPACING.xl, marginTop: SPACING.xxl }]}>
          <LinearGradient colors={COLORS.gradients.hero as any} style={styles.authLogoCircle}>
            <MaterialCommunityIcons name="brain" size={36} color={COLORS.text} />
          </LinearGradient>
          <Text style={[TYPOGRAPHY.display, { color: COLORS.text, marginTop: SPACING.md, fontSize: 34 }]}>LearnFlow</Text>
          <Text style={[TYPOGRAPHY.body, { color: COLORS.textSecondary, marginTop: 4 }]}>
            {isLogin ? 'Welcome back, scholar!' : 'Begin your learning journey'}
          </Text>
        </View>

        {/* Form card */}
        <Animated.View style={{ opacity: formOpacity, transform: [{ translateY: formTranslate }, { translateX: shakeAnim }] }}>
          <GlassCard style={{ padding: SPACING.lg }}>
            <Text style={[TYPOGRAPHY.h2, { color: COLORS.text, marginBottom: SPACING.lg }]}>
              {isLogin ? 'Sign In' : 'Create Account'}
            </Text>

            {error ? (
              <View style={styles.errorBanner}>
                <MaterialCommunityIcons name="alert-circle-outline" size={16} color={COLORS.error} />
                <Text style={[TYPOGRAPHY.caption, { color: COLORS.error, marginLeft: 6, flex: 1 }]}>{error}</Text>
              </View>
            ) : null}

            {!isLogin && (
              <TextInput
                label="Full Name"
                value={name}
                onChangeText={setName}
                mode="outlined"
                activeOutlineColor={COLORS.primary}
                outlineColor={COLORS.border}
                textColor={COLORS.text}
                style={styles.authInput}
                left={<TextInput.Icon icon="account-outline" color={COLORS.textMuted} />}
              />
            )}

            <TextInput
              label="Email Address"
              value={email}
              onChangeText={setEmail}
              mode="outlined"
              keyboardType="email-address"
              autoCapitalize="none"
              activeOutlineColor={COLORS.primary}
              outlineColor={COLORS.border}
              textColor={COLORS.text}
              style={styles.authInput}
              left={<TextInput.Icon icon="email-outline" color={COLORS.textMuted} />}
            />

            <TextInput
              label="Password"
              value={password}
              onChangeText={setPassword}
              mode="outlined"
              secureTextEntry
              activeOutlineColor={COLORS.primary}
              outlineColor={COLORS.border}
              textColor={COLORS.text}
              style={styles.authInput}
              left={<TextInput.Icon icon="lock-outline" color={COLORS.textMuted} />}
            />

            <GradientButton
              title={isLogin ? 'Sign In' : 'Create Account'}
              onPress={handleSubmit}
              loading={loading}
              style={{ marginTop: SPACING.md }}
            />

            <TouchableOpacity onPress={() => { setIsLogin(!isLogin); setError(''); }} style={styles.authToggle}>
              <Text style={{ color: COLORS.textSecondary, fontSize: 13 }}>
                {isLogin ? "Don't have an account? " : 'Already have an account? '}
                <Text style={{ color: COLORS.accent, fontWeight: '700' }}>
                  {isLogin ? 'Sign Up' : 'Log In'}
                </Text>
              </Text>
            </TouchableOpacity>
          </GlassCard>
        </Animated.View>
      </ScrollView>
    </View>
  );
};

// ─── 4. HomeScreen ───────────────────────────────────────────────────────────
export const HomeScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const [courses, setCourses] = useState<Types.Course[]>([]);
  const [progress, setProgress] = useState<Types.Progress | null>(null);
  const [user, setUser] = useState<Types.User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [urlModalVisible, setUrlModalVisible] = useState(false);
  const [currentUploadType, setCurrentUploadType] = useState<'url' | 'youtube' | 'pdf'>('url');
  const [manualUrl, setManualUrl] = useState('');

  const headerAnim = useRef(new Animated.Value(0)).current;
  const sectionAnims = useRef([0, 1, 2, 3].map(() => new Animated.Value(0))).current;

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const crsRes = await Services.Lesson.getCourses();
      const prgRes = await Services.Progress.getProgress();
      const currentUser = await Services.Auth.getCurrentUser();
      if (crsRes.success) setCourses(crsRes.data);
      if (prgRes.success) setProgress(prgRes.data);
      setUser(currentUser);
    } catch (e) {
      console.log(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  useEffect(() => {
    if (!loading) {
      Animated.stagger(100, sectionAnims.map(anim =>
        Animated.spring(anim, { toValue: 1, tension: 80, friction: 8, useNativeDriver: true })
      )).start();
    }
  }, [loading]);

  const handleUpload = async (type: 'pdf' | 'url' | 'youtube', directUrl?: string) => {
    if ((type === 'url' || type === 'youtube') && !directUrl) {
      setCurrentUploadType(type);
      setUrlModalVisible(true);
      return;
    }
    const finalUrl = directUrl || '';
    try {
      setIsUploading(true);
      setUrlModalVisible(false);
      setUploadProgress(10);
      let uploadRes;
      if (type === 'pdf') {
        const result = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true });
        if (result.canceled) { setIsUploading(false); return; }
        const file = result.assets[0];
        setUploadProgress(30);
        uploadRes = await Services.Upload.uploadFile(file, 'pdf');
      } else {
        setUploadProgress(30);
        uploadRes = await Services.Upload.uploadFile(finalUrl, type);
      }
      if (uploadRes.success) {
        setUploadProgress(60);
        const genRes = await Services.Lesson.generateCourseFromContent();
        if (genRes.success) {
          setUploadProgress(100);
          setTimeout(() => {
            setIsUploading(false);
            loadDashboard();
            if (genRes.data) navigation.navigate('GeneratedCourse', { courseId: genRes.data.id });
          }, 800);
        } else {
          Alert.alert('Generation Error', genRes.error?.details || 'AI failed to generate course. Try again.');
        }
      } else {
        Alert.alert('Upload Error', uploadRes.error?.details || 'Failed to upload source file.');
      }
    } catch (e: any) {
      Alert.alert('Network Error', 'Could not reach server. Check your connection or API key.');
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  if (loading) return <LoadingState label="Syncing your courses..." />;

  const quickActions = [
    { icon: 'microphone', label: 'Voice AI', color: COLORS.primary, grad: COLORS.gradients.primary, route: 'AvatarTeacherScreen' },
    { icon: 'cards-outline', label: 'Flashcards', color: COLORS.secondary, grad: COLORS.gradients.accent, route: 'Flashcards' },
    { icon: 'clipboard-text-outline', label: 'Quiz', color: COLORS.accent, grad: COLORS.gradients.accentReverse, route: 'Quiz' },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
      <ScrollView
        style={styles.mainContainer}
        contentContainerStyle={{ paddingBottom: 100 }}
        showsVerticalScrollIndicator={false}
      >
        {/* URL Modal */}
        <Modal visible={urlModalVisible} transparent animationType="fade" onRequestClose={() => setUrlModalVisible(false)}>
          <View style={styles.modalOverlay}>
            <GlassCard style={{ padding: SPACING.lg, margin: SPACING.lg }}>
              <LinearGradient colors={['rgba(108,99,255,0.15)', 'transparent']} style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 80 }} />
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: SPACING.sm }}>
                <MaterialCommunityIcons
                  name={currentUploadType === 'youtube' ? 'youtube' : 'link-variant'}
                  size={24}
                  color={currentUploadType === 'youtube' ? '#FF0000' : COLORS.accent}
                />
                <Text style={[TYPOGRAPHY.h2, { color: COLORS.text, marginLeft: 8 }]}>
                  {currentUploadType === 'youtube' ? 'YouTube Video' : 'Web Resource'}
                </Text>
              </View>
              <Text style={[TYPOGRAPHY.caption, { color: COLORS.textSecondary, marginBottom: SPACING.md }]}>
                Paste your link below and let AI build your course.
              </Text>
              <TextInput
                value={manualUrl}
                onChangeText={setManualUrl}
                placeholder="https://..."
                mode="outlined"
                activeOutlineColor={COLORS.accent}
                outlineColor={COLORS.border}
                textColor={COLORS.text}
                style={{ backgroundColor: COLORS.surface, marginBottom: SPACING.lg }}
              />
              <View style={{ flexDirection: 'row', gap: SPACING.sm }}>
                <TouchableOpacity onPress={() => setUrlModalVisible(false)} style={styles.modalCancelBtn}>
                  <Text style={{ color: COLORS.textSecondary, fontWeight: '600' }}>Cancel</Text>
                </TouchableOpacity>
                <GradientButton
                  title="Generate Course"
                  onPress={() => handleUpload(currentUploadType, manualUrl)}
                  variant="accent"
                  style={{ flex: 1 }}
                />
              </View>
            </GlassCard>
          </View>
        </Modal>

        {/* Hero Header */}
        <LinearGradient colors={['#1a0533', '#0d1121', COLORS.background]} style={styles.homeHero}>
          <AppHeader
            title="LearnFlow"
            rightAction={
              <TouchableOpacity onPress={() => navigation.navigate('Notifications')} style={styles.notifBtn}>
                <MaterialCommunityIcons name="bell-outline" size={20} color={COLORS.text} />
                <View style={styles.notifDot} />
              </TouchableOpacity>
            }
          />
          <View style={{ paddingHorizontal: SPACING.md, paddingBottom: SPACING.lg }}>
            <Animated.View style={{
              opacity: sectionAnims[0],
              transform: [{ translateY: sectionAnims[0].interpolate({ inputRange: [0, 1], outputRange: [20, 0] }) }],
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginTop: SPACING.md,
            }}>
              <View>
                <Text style={[TYPOGRAPHY.caption, { color: COLORS.textSecondary }]}>Good morning 👋</Text>
                <Text style={[TYPOGRAPHY.h1, { color: COLORS.text, marginTop: 2 }]}>
                  {user?.name?.split(' ')[0] || 'Scholar'}
                </Text>
              </View>
              <View style={styles.avatarRingWrapper}>
                <LinearGradient colors={COLORS.gradients.hero as any} style={styles.avatarRingGradient}>
                  <PaperAvatar.Image
                    size={48}
                    source={{ uri: user?.avatarUrl || progress?.user.avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150' }}
                  />
                </LinearGradient>
                {progress && (
                  <View style={styles.xpBadge}>
                    <Text style={[TYPOGRAPHY.micro, { color: COLORS.textInverse, fontWeight: '800' }]}>
                      LV{progress.user.level}
                    </Text>
                  </View>
                )}
              </View>
            </Animated.View>
          </View>
        </LinearGradient>

        <View style={{ padding: SPACING.md }}>
          {/* Progress card */}
          <Animated.View style={{
            opacity: sectionAnims[1],
            transform: [{ translateY: sectionAnims[1].interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }],
          }}>
            {progress && (
              <ProgressCard
                streak={progress.dailyStreak}
                weeklyTarget={progress.weeklyTargetMinutes}
                weeklyCompleted={progress.weeklyCompletedMinutes}
              />
            )}
          </Animated.View>

          {/* Quick Actions */}
          <Animated.View style={{
            opacity: sectionAnims[2],
            transform: [{ translateY: sectionAnims[2].interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }],
            marginTop: SPACING.lg,
          }}>
            <Text style={[TYPOGRAPHY.h3, { color: COLORS.text, marginBottom: SPACING.md }]}>Quick Actions</Text>
            <View style={styles.quickActionsRow}>
              {quickActions.map((a, i) => (
                <TouchableOpacity
                  key={i}
                  onPress={() => navigation.navigate(a.route as any, { courseId: Services.getCurrentCourseId() })}
                  style={styles.quickActionItem}
                  activeOpacity={0.8}
                >
                  <LinearGradient colors={a.grad as any} style={styles.quickActionIcon}>
                    <MaterialCommunityIcons name={a.icon as any} size={22} color={COLORS.text} />
                  </LinearGradient>
                  <Text style={[TYPOGRAPHY.caption, { color: COLORS.text, marginTop: 6, fontWeight: '600' }]}>{a.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </Animated.View>

          {/* Upload Widget */}
          <Animated.View style={{
            opacity: sectionAnims[2],
            transform: [{ translateY: sectionAnims[2].interpolate({ inputRange: [0, 1], outputRange: [30, 0] }) }],
            marginTop: SPACING.lg,
          }}>
            <UploadWidget
              onUploadSelect={handleUpload}
              isUploading={isUploading}
              progress={uploadProgress}
            />
          </Animated.View>

          {/* Continue Learning */}
          <Animated.View style={{
            opacity: sectionAnims[3],
            transform: [{ translateY: sectionAnims[3].interpolate({ inputRange: [0, 1], outputRange: [30, 0] }) }],
            marginTop: SPACING.lg,
          }}>
            <View style={styles.sectionHeader}>
              <Text style={[TYPOGRAPHY.h3, { color: COLORS.text }]}>Continue Learning</Text>
              <TouchableOpacity onPress={() => navigation.navigate('MainTabs' as any)}>
                <Text style={[TYPOGRAPHY.caption, { color: COLORS.accent }]}>View all →</Text>
              </TouchableOpacity>
            </View>

            {courses.length === 0 ? (
              <GlassCard style={{ padding: SPACING.lg, alignItems: 'center' }}>
                <MaterialCommunityIcons name="book-plus-outline" size={36} color={COLORS.textMuted} />
                <Text style={[TYPOGRAPHY.body, { color: COLORS.textSecondary, textAlign: 'center', marginTop: SPACING.sm }]}>
                  Upload your first content to create a course!
                </Text>
              </GlassCard>
            ) : (
              courses.map(course => (
                <CourseCard
                  key={course.id}
                  course={course}
                  onPress={() => navigation.navigate('GeneratedCourse', { courseId: course.id })}
                />
              ))
            )}
          </Animated.View>
        </View>
      </ScrollView>
    </View>
  );
};

// ─── 5. CoursesScreen ────────────────────────────────────────────────────────
export const CoursesScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const [courses, setCourses] = useState<Types.Course[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchCourses = async () => {
      const res = await Services.Lesson.getCourses();
      if (res.success) setCourses(res.data);
      setLoading(false);
    };
    fetchCourses();
  }, []);

  const filteredCourses = courses.filter(c => c.title.toLowerCase().includes(search.toLowerCase()));

  return (
    <View style={styles.mainContainer}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      <LinearGradient colors={['#0d1121', COLORS.background]} style={{ height: 120, position: 'absolute', top: 0, left: 0, right: 0 }} />
      <AppHeader title="My Courses" />
      <View style={{ padding: SPACING.md, flex: 1 }}>
        <SearchBar value={search} onChangeText={setSearch} />
        {loading ? (
          <SkeletonLoader />
        ) : filteredCourses.length === 0 ? (
          <EmptyState
            title="No courses yet"
            description="Upload a PDF, YouTube link, or website to generate your first AI-powered course."
            iconName="book-open-blank-variant"
          />
        ) : (
          <FlatList
            data={filteredCourses}
            keyExtractor={item => item.id}
            renderItem={({ item }) => (
              <CourseCard course={item} onPress={() => navigation.navigate('GeneratedCourse', { courseId: item.id })} />
            )}
            contentContainerStyle={{ paddingBottom: 80 }}
            showsVerticalScrollIndicator={false}
          />
        )}
      </View>
    </View>
  );
};

// ─── 6. GeneratedCourseScreen ────────────────────────────────────────────────
type GeneratedCourseRouteProp = RouteProp<RootStackParamList, 'GeneratedCourse'>;
export const GeneratedCourseScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const route = useRoute<GeneratedCourseRouteProp>();
  const { courseId } = route.params;
  const [course, setCourse] = useState<Types.Course | null>(null);
  const [chapters, setChapters] = useState<Types.Chapter[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedChapter, setExpandedChapter] = useState<string | null>(null);
  const progressAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loadDetails = async () => {
      const cRes = await Services.Lesson.getCourseById(courseId);
      const chRes = await Services.Lesson.getChapters(courseId);
      if (cRes.success) setCourse(cRes.data);
      if (chRes.success) { setChapters(chRes.data); setExpandedChapter(chRes.data[0]?.id || null); }
      setLoading(false);
    };
    loadDetails();
  }, [courseId]);

  useEffect(() => {
    if (course) {
      Animated.timing(progressAnim, { toValue: course.progress / 100, duration: 800, useNativeDriver: false }).start();
    }
  }, [course]);

  if (loading) return <LoadingState label="Synthesizing course syllabus..." />;
  if (!course) return <ErrorState message="Course not found" onRetry={() => navigation.goBack()} />;

  const studyActions = [
    { icon: 'microphone', label: 'Voice AI', route: 'AvatarTeacherScreen', grad: COLORS.gradients.primary },
    { icon: 'cards-outline', label: 'Flashcards', route: 'Flashcards', grad: COLORS.gradients.accent },
    { icon: 'clipboard-text', label: 'Quiz', route: 'Quiz', grad: COLORS.gradients.accentReverse },
    { icon: 'chart-bell-curve', label: 'Practice', route: 'PracticeTests', grad: COLORS.gradients.success },
  ];

  return (
    <View style={styles.mainContainer}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
      <AppHeader title={course.title} showBack onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ paddingBottom: 60 }} showsVerticalScrollIndicator={false}>
        {/* Hero banner */}
        <LinearGradient colors={['#1a0533', '#0d1121']} style={styles.courseHero}>
          <Text style={[TYPOGRAPHY.h2, { color: COLORS.text, marginBottom: 6 }]}>{course.title}</Text>
          <Text style={[TYPOGRAPHY.caption, { color: COLORS.textSecondary, lineHeight: 18 }]}>{course.description}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: SPACING.md, gap: SPACING.sm }}>
            <View style={[styles.difficultyPill, { backgroundColor: COLORS.primary + '22' }]}>
              <Text style={[TYPOGRAPHY.micro, { color: COLORS.primaryLight }]}>{course.difficulty.toUpperCase()}</Text>
            </View>
            <Text style={[TYPOGRAPHY.caption, { color: COLORS.accent }]}>{course.progress}% Complete</Text>
          </View>
          <View style={styles.progressTrackCourse}>
            <Animated.View
              style={[styles.progressFillCourse, {
                width: progressAnim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
              }]}
            >
              <LinearGradient colors={COLORS.gradients.hero as any} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFillObject} />
            </Animated.View>
          </View>
        </LinearGradient>

        {/* Study action buttons */}
        <View style={{ padding: SPACING.md }}>
          <Text style={[TYPOGRAPHY.h3, { color: COLORS.text, marginBottom: SPACING.md }]}>Study Tools</Text>
          <View style={styles.studyActionsRow}>
            {studyActions.map((a, i) => (
              <TouchableOpacity
                key={i}
                onPress={() => navigation.navigate(a.route as any, { courseId })}
                style={styles.studyActionItem}
                activeOpacity={0.8}
              >
                <LinearGradient colors={a.grad as any} style={styles.studyActionCircle}>
                  <MaterialCommunityIcons name={a.icon as any} size={22} color={COLORS.text} />
                </LinearGradient>
                <Text style={[TYPOGRAPHY.micro, { color: COLORS.textSecondary, marginTop: 6 }]}>{a.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Chapters accordion */}
          <Text style={[TYPOGRAPHY.h3, { color: COLORS.text, marginTop: SPACING.lg, marginBottom: SPACING.md }]}>Course Chapters</Text>
          {chapters.map((ch, idx) => {
            const isExpanded = expandedChapter === ch.id;
            return (
              <GlassCard key={ch.id} style={{ marginBottom: SPACING.sm, overflow: 'hidden' }}>
                <TouchableOpacity
                  onPress={() => setExpandedChapter(isExpanded ? null : ch.id)}
                  style={styles.chapterHeader}
                  activeOpacity={0.8}
                >
                  <LinearGradient colors={COLORS.gradients.primary as any} style={styles.chapterNumBadge}>
                    <Text style={[TYPOGRAPHY.micro, { color: COLORS.text, fontWeight: '800' }]}>{idx + 1}</Text>
                  </LinearGradient>
                  <Text style={[TYPOGRAPHY.bodyMedium, { color: COLORS.text, flex: 1, marginLeft: SPACING.md }]}>
                    {ch.title}
                  </Text>
                  <MaterialCommunityIcons
                    name={isExpanded ? 'chevron-up' : 'chevron-down'}
                    size={20}
                    color={COLORS.textSecondary}
                  />
                </TouchableOpacity>
                {isExpanded && (
                  <View style={{ borderTopWidth: 1, borderTopColor: COLORS.border }}>
                    {ch.lessons.map(les => (
                      <LessonCard
                        key={les.id}
                        lesson={les}
                        onPress={() => navigation.navigate('Lesson', { courseId, lessonId: les.id })}
                      />
                    ))}
                  </View>
                )}
              </GlassCard>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
};

// ─── 7. LessonScreen ─────────────────────────────────────────────────────────
type LessonRouteProp = RouteProp<RootStackParamList, 'Lesson'>;
export const LessonScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const route = useRoute<LessonRouteProp>();
  const { courseId, lessonId } = route.params;
  const [lesson, setLesson] = useState<Types.Lesson | null>(null);
  const [ttsActive, setTtsActive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [readProgress, setReadProgress] = useState(0);
  const progressAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const fetchLesson = async () => {
      const chRes = await Services.Lesson.getChapters(courseId);
      if (chRes.success) {
        for (const ch of chRes.data) {
          const l = ch.lessons.find(les => les.id === lessonId);
          if (l) { setLesson(l); break; }
        }
      }
      setLoading(false);
    };
    fetchLesson();
  }, [courseId, lessonId]);

  const handleScroll = (e: any) => {
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
    const pct = Math.min(contentOffset.y / (contentSize.height - layoutMeasurement.height), 1);
    setReadProgress(Math.round(pct * 100));
    Animated.timing(progressAnim, { toValue: pct, duration: 100, useNativeDriver: false }).start();
  };

  if (loading) return <LoadingState label="Generating AI keynotes..." />;
  if (!lesson) return <ErrorState message="Lesson not found" onRetry={() => navigation.goBack()} />;

  return (
    <View style={styles.mainContainer}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
      {/* Reading progress bar */}
      <Animated.View style={[styles.readingProgress, {
        width: progressAnim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
      }]}>
        <LinearGradient colors={COLORS.gradients.accent as any} style={StyleSheet.absoluteFillObject} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} />
      </Animated.View>

      <AppHeader
        title={lesson.title}
        showBack
        onBack={() => navigation.goBack()}
        rightAction={
          <TouchableOpacity onPress={() => setTtsActive(!ttsActive)} style={[styles.ttsBtn, ttsActive && { backgroundColor: COLORS.accent + '20' }]}>
            <MaterialCommunityIcons name={ttsActive ? "volume-high" : "volume-mute"} size={20} color={ttsActive ? COLORS.accent : COLORS.textMuted} />
          </TouchableOpacity>
        }
      />

      <ScrollView contentContainerStyle={{ padding: SPACING.md, paddingBottom: 100 }} onScroll={handleScroll} scrollEventThrottle={16}>
        {/* Lesson content */}
        <GlassCard style={{ marginBottom: SPACING.md, overflow: 'hidden' }}>
          <LinearGradient colors={['rgba(108,99,255,0.06)', 'transparent']} style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 80 }} />
          <Text style={[TYPOGRAPHY.h2, { color: COLORS.text, marginBottom: SPACING.md, lineHeight: 32 }]}>{lesson.title}</Text>
          <Text style={[TYPOGRAPHY.body, { color: COLORS.text, lineHeight: 26 }]}>{lesson.content}</Text>
        </GlassCard>

        {/* Key Takeaways */}
        <Text style={[TYPOGRAPHY.h3, { color: COLORS.text, marginVertical: SPACING.md }]}>Key Takeaways</Text>
        {lesson.keyPoints.map((pt, idx) => (
          <View key={idx} style={styles.keyPointRow}>
            <LinearGradient colors={COLORS.gradients.accent as any} style={styles.keyPointDot}>
              <Text style={[TYPOGRAPHY.micro, { color: COLORS.textInverse, fontWeight: '800' }]}>{idx + 1}</Text>
            </LinearGradient>
            <Text style={[TYPOGRAPHY.body, { color: COLORS.textSecondary, marginLeft: SPACING.sm, flex: 1, lineHeight: 22 }]}>{pt}</Text>
          </View>
        ))}

        {/* Summary */}
        <GlassCard style={{ marginTop: SPACING.lg, overflow: 'hidden' }}>
          <LinearGradient colors={['rgba(34,211,238,0.08)', 'transparent']} style={StyleSheet.absoluteFillObject} />
          <View style={styles.summaryHeader}>
            <MaterialCommunityIcons name="text-box-check-outline" size={18} color={COLORS.accent} />
            <Text style={[TYPOGRAPHY.label, { color: COLORS.accent, marginLeft: 6 }]}>Quick Summary</Text>
          </View>
          <Text style={[TYPOGRAPHY.body, { color: COLORS.textSecondary, fontStyle: 'italic', lineHeight: 24, marginTop: SPACING.sm }]}>
            "{lesson.summary}"
          </Text>
        </GlassCard>

        <GradientButton
          title="Ask AI Tutor About This"
          icon="chat-processing-outline"
          onPress={() => navigation.navigate('MainTabs', { screen: 'Tutor' } as any)}
          style={{ marginTop: SPACING.xl }}
          variant="accent"
        />
      </ScrollView>
    </View>
  );
};

// ─── 8. TutorScreen ──────────────────────────────────────────────────────────
export const TutorScreen: React.FC = () => {
  const [messages, setMessages] = useState<Types.ChatMessage[]>([]);
  const [isTyping, setIsTyping] = useState(false);

  useEffect(() => {
    const initChat = async () => {
      const res = await Services.Tutor.getChatHistory(Services.getCurrentCourseId());
      if (res.success) setMessages(res.data);
    };
    initChat();
  }, []);

  const handleSendMessage = async (text: string) => {
    const userMsg: Types.ChatMessage = {
      id: `msg_${Date.now()}_usr`,
      sender: 'user',
      text,
      timestamp: 'Just now'
    };
    setMessages(prev => [...prev, userMsg]);
    setIsTyping(true);
    try {
      const res = await Services.Tutor.sendChatMessage(Services.getCurrentCourseId(), text);
      if (res.success) setMessages(prev => [...prev, res.data]);
    } catch (e) {
      console.log(e);
    } finally {
      setIsTyping(false);
    }
  };

  return (
    <View style={styles.mainContainer}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      <LinearGradient colors={['rgba(108,99,255,0.06)', 'transparent']} style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 200 }} />
      <AppHeader title="AI Study Tutor" />
      <View style={{ flex: 1, padding: SPACING.md, paddingBottom: 0 }}>
        <AITutorWidget
          messages={messages}
          onSendMessage={handleSendMessage}
          isTyping={isTyping}
        />
      </View>
    </View>
  );
};

// ─── 9. AvatarTeacherScreen ──────────────────────────────────────────────────
type AvatarTeacherRouteProp = RouteProp<RootStackParamList, 'AvatarTeacherScreen'>;
export const AvatarTeacherScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const route = useRoute<AvatarTeacherRouteProp>();
  const { courseId } = route.params;
  const [session, setSession] = useState<Types.VoiceSession | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [userInput, setUserInput] = useState('');
  const [sessionTime, setSessionTime] = useState(0);
  const [chatHistory, setChatHistory] = useState<{ role: 'user' | 'ai'; text: string }[]>([]);
  const micPulse = useRef(new Animated.Value(1)).current;
  const inputRef = useRef<any>(null);
  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    const init = async () => {
      const res = await Services.Voice.startSession(courseId);
      if (res.success) {
        setSession(res.data);
        setIsSpeaking(true);
        setChatHistory([{ role: 'ai', text: res.data.aiTranscript || 'Hello! Ask me anything about your course.' }]);
        setTimeout(() => setIsSpeaking(false), 2000);
      }
    };
    init();
    const timer = setInterval(() => setSessionTime(t => t + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (isSpeaking) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(micPulse, { toValue: 1.15, duration: 700, useNativeDriver: true }),
          Animated.timing(micPulse, { toValue: 1, duration: 700, useNativeDriver: true }),
        ])
      ).start();
    } else {
      micPulse.stopAnimation();
      micPulse.setValue(1);
    }
  }, [isSpeaking]);

  const handleAsk = async () => {
    const q = userInput.trim();
    if (!q || !session || isTyping) return;
    setUserInput('');
    setChatHistory(prev => [...prev, { role: 'user', text: q }]);
    setIsTyping(true);
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
    try {
      const res = await Services.Voice.sendVoiceAudio(session.sessionId, 5, q, courseId);
      if (res.success) {
        setIsSpeaking(true);
        setChatHistory(prev => [...prev, { role: 'ai', text: res.data.aiTranscript || 'I could not generate a response.' }]);
        setTimeout(() => { setIsSpeaking(false); scrollRef.current?.scrollToEnd({ animated: true }); }, 2000);
      }
    } catch (e) {
      setChatHistory(prev => [...prev, { role: 'ai', text: 'Network error. Please check your connection.' }]);
    } finally {
      setIsTyping(false);
    }
  };

  const formatTime = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
      <LinearGradient colors={['#0d0620', '#080C18', '#080C18']} style={StyleSheet.absoluteFillObject} />
      <View style={styles.splashOrb1} pointerEvents="none" />

      <AppHeader title="AI Voice Tutor" showBack onBack={() => navigation.goBack()} />

      {/* Avatar + timer row */}
      <View style={[styles.center, { paddingTop: SPACING.md }]}>
        <View style={styles.sessionTimerBadge}>
          <MaterialCommunityIcons name="timer-outline" size={14} color={COLORS.accent} />
          <Text style={[TYPOGRAPHY.caption, { color: COLORS.accent, marginLeft: 4, fontWeight: '700' }]}>
            {formatTime(sessionTime)}
          </Text>
        </View>
        <Animated.View style={{ transform: [{ scale: micPulse }] }}>
          <AvatarTeacher isSpeaking={isSpeaking} size={120} />
        </Animated.View>
        <View style={[styles.statusBadge, {
          backgroundColor: isTyping ? COLORS.primary + '20' : isSpeaking ? COLORS.success + '20' : COLORS.surface,
          marginTop: SPACING.sm,
        }]}>
          <View style={[styles.statusDot, {
            backgroundColor: isTyping ? COLORS.primary : isSpeaking ? COLORS.success : COLORS.textMuted
          }]} />
          <Text style={[TYPOGRAPHY.caption, {
            color: isTyping ? COLORS.primary : isSpeaking ? COLORS.success : COLORS.textSecondary, fontWeight: '600'
          }]}>
            {isTyping ? 'Thinking...' : isSpeaking ? 'Speaking' : 'Ready — ask me anything!'}
          </Text>
        </View>
      </View>

      {/* Chat history */}
      <ScrollView
        ref={scrollRef}
        style={{ flex: 1, marginTop: SPACING.md }}
        contentContainerStyle={{ padding: SPACING.md, gap: SPACING.sm }}
        showsVerticalScrollIndicator={false}
        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
      >
        {chatHistory.map((msg, idx) => (
          <View key={idx} style={[
            styles.voiceBubble,
            msg.role === 'user' ? styles.voiceBubbleUser : styles.voiceBubbleAI
          ]}>
            {msg.role === 'ai' && (
              <LinearGradient colors={COLORS.gradients.primary as any} style={styles.voiceAIIcon}>
                <MaterialCommunityIcons name="robot" size={14} color={COLORS.text} />
              </LinearGradient>
            )}
            <View style={[styles.voiceBubbleInner, msg.role === 'user' ? styles.voiceBubbleInnerUser : styles.voiceBubbleInnerAI]}>
              <Text style={[TYPOGRAPHY.body, { color: COLORS.text, lineHeight: 22 }]}>{msg.text}</Text>
            </View>
          </View>
        ))}
        {isTyping && (
          <View style={[styles.voiceBubble, styles.voiceBubbleAI]}>
            <LinearGradient colors={COLORS.gradients.primary as any} style={styles.voiceAIIcon}>
              <MaterialCommunityIcons name="robot" size={14} color={COLORS.text} />
            </LinearGradient>
            <View style={styles.voiceBubbleInnerAI}>
              <Text style={[TYPOGRAPHY.caption, { color: COLORS.textMuted }]}>AI is thinking...</Text>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Input bar */}
      <View style={styles.voiceInputBar}>
        <TextInput
          ref={inputRef}
          value={userInput}
          onChangeText={setUserInput}
          placeholder="Ask anything about your course..."
          placeholderTextColor={COLORS.textMuted}
          mode="outlined"
          activeOutlineColor={COLORS.accent}
          outlineColor={COLORS.border}
          textColor={COLORS.text}
          style={styles.voiceTextInput}
          onSubmitEditing={handleAsk}
          returnKeyType="send"
          multiline={false}
        />
        <TouchableOpacity
          onPress={handleAsk}
          activeOpacity={0.8}
          disabled={!userInput.trim() || isTyping}
          style={{ opacity: userInput.trim() && !isTyping ? 1 : 0.4 }}
        >
          <LinearGradient colors={COLORS.gradients.accent as any} style={styles.voiceSendBtn}>
            <MaterialCommunityIcons name="send" size={20} color={COLORS.text} />
          </LinearGradient>
        </TouchableOpacity>
      </View>
    </View>
  );
};

// ─── 10. FlashcardsScreen ────────────────────────────────────────────────────
type FlashcardsRouteProp = RouteProp<RootStackParamList, 'Flashcards'>;
export const FlashcardsScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const route = useRoute<FlashcardsRouteProp>();
  const { courseId } = route.params;
  const [cards, setCards] = useState<Types.Flashcard[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [stats, setStats] = useState({ correct: 0, incorrect: 0 });

  useEffect(() => {
    const fetchCards = async () => {
      setLoading(true);
      const res = await Services.Flashcard.getFlashcards(courseId);
      if (res.success && res.data.length > 0) setCards(res.data);
      else if (!res.success) setError(res.error?.details || 'Failed to load flashcards');
      setLoading(false);
    };
    fetchCards();
  }, [courseId]);

  const handleBoxUpdate = async (correct: boolean) => {
    if (cards.length === 0) return;
    setStats(prev => ({ ...prev, [correct ? 'correct' : 'incorrect']: prev[correct ? 'correct' : 'incorrect'] + 1 }));
    await Services.Flashcard.updateBox(cards[currentIdx].id, courseId, correct ? 'correct' : 'incorrect');
    if (currentIdx < cards.length - 1) {
      setCurrentIdx(currentIdx + 1);
    } else {
      setDone(true);
    }
  };

  if (loading) return <LoadingState label="Generating AI flashcards..." />;
  if (error) return (
    <View style={styles.mainContainer}>
      <AppHeader title="Flashcards" showBack onBack={() => navigation.goBack()} />
      <ErrorState message={error} onRetry={() => navigation.goBack()} />
    </View>
  );
  if (cards.length === 0) return (
    <View style={styles.mainContainer}>
      <AppHeader title="Flashcards" showBack onBack={() => navigation.goBack()} />
      <EmptyState title="No Flashcards" description="Upload content to generate AI flashcards." iconName="cards-outline" />
    </View>
  );

  if (done) {
    const total = stats.correct + stats.incorrect;
    const pct = Math.round((stats.correct / Math.max(total, 1)) * 100);
    return (
      <View style={[styles.container, styles.center]}>
        <LinearGradient colors={['#0d0620', '#080C18']} style={StyleSheet.absoluteFillObject} />
        <LinearGradient colors={COLORS.gradients.hero as any} style={styles.doneIconCircle}>
          <MaterialCommunityIcons name={pct >= 70 ? 'trophy' : 'star-half-full'} size={48} color={COLORS.text} />
        </LinearGradient>
        <Text style={[TYPOGRAPHY.display, { color: COLORS.text, marginTop: SPACING.lg }]}>Session Done!</Text>
        <Text style={[TYPOGRAPHY.h1, { color: pct >= 70 ? COLORS.success : COLORS.warning, marginTop: SPACING.sm }]}>{pct}%</Text>
        <GlassCard style={{ padding: SPACING.lg, width: '85%', marginTop: SPACING.lg }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
            <View style={styles.center}>
              <MaterialCommunityIcons name="check-circle" size={28} color={COLORS.success} />
              <Text style={[TYPOGRAPHY.h2, { color: COLORS.success, marginTop: 4 }]}>{stats.correct}</Text>
              <Text style={[TYPOGRAPHY.caption, { color: COLORS.textSecondary }]}>Correct</Text>
            </View>
            <View style={styles.center}>
              <MaterialCommunityIcons name="close-circle" size={28} color={COLORS.error} />
              <Text style={[TYPOGRAPHY.h2, { color: COLORS.error, marginTop: 4 }]}>{stats.incorrect}</Text>
              <Text style={[TYPOGRAPHY.caption, { color: COLORS.textSecondary }]}>Incorrect</Text>
            </View>
          </View>
        </GlassCard>
        <GradientButton title="Study Again" onPress={() => { setCurrentIdx(0); setDone(false); setStats({ correct: 0, incorrect: 0 }); }} style={{ marginTop: SPACING.xl, width: '80%' }} variant="primary" />
        <GradientButton title="Back to Course" onPress={() => navigation.goBack()} style={{ marginTop: SPACING.sm, width: '80%' }} variant="accent" />
      </View>
    );
  }

  return (
    <View style={styles.mainContainer}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      <AppHeader title="Flashcards" showBack onBack={() => navigation.goBack()} />
      <View style={{ flex: 1, padding: SPACING.md }}>
        {/* Progress bar + counter */}
        <View style={{ marginBottom: SPACING.md }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
            <Text style={[TYPOGRAPHY.caption, { color: COLORS.textSecondary }]}>
              Card {currentIdx + 1} of {cards.length}
            </Text>
            <Text style={[TYPOGRAPHY.caption, { color: COLORS.accent, fontWeight: '700' }]}>
              {Math.round(((currentIdx) / cards.length) * 100)}% done
            </Text>
          </View>
          <View style={{ height: 6, backgroundColor: COLORS.border, borderRadius: 3, overflow: 'hidden' }}>
            <View
              style={{
                height: '100%',
                width: `${((currentIdx) / cards.length) * 100}%`,
                borderRadius: 3,
                backgroundColor: COLORS.accent,
              }}
            />
          </View>
        </View>
        <Flashcard card={cards[currentIdx]} onBoxUpdate={handleBoxUpdate} />

        <View style={styles.swipeHintBar}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <MaterialCommunityIcons name="arrow-left" size={14} color={COLORS.error} />
            <Text style={[TYPOGRAPHY.micro, { color: COLORS.error, marginLeft: 4 }]}>Didn't Know</Text>
          </View>
          <Text style={[TYPOGRAPHY.micro, { color: COLORS.textMuted }]}>Flip card first, then swipe</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={[TYPOGRAPHY.micro, { color: COLORS.success, marginRight: 4 }]}>Got It!</Text>
            <MaterialCommunityIcons name="arrow-right" size={14} color={COLORS.success} />
          </View>
        </View>
      </View>
    </View>
  );
};

// ─── 11. QuizScreen ──────────────────────────────────────────────────────────
type QuizRouteProp = RouteProp<RootStackParamList, 'Quiz'>;
export const QuizScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const route = useRoute<QuizRouteProp>();
  const { courseId } = route.params;
  const [quiz, setQuiz] = useState<Types.Quiz | null>(null);
  const [currentQuestionIdx, setCurrentQuestionIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [scoreData, setScoreData] = useState<{ score: number; xpEarned: number; correct?: number; total?: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const slideAnim = useRef(new Animated.Value(0)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const fetchQuiz = async () => {
      const res = await Services.Quiz.getQuiz(courseId);
      if (res.success) setQuiz(res.data);
      setLoading(false);
    };
    fetchQuiz();
  }, [courseId]);

  useEffect(() => {
    if (quiz) {
      Animated.timing(progressAnim, {
        toValue: (currentQuestionIdx + 1) / quiz.questions.length,
        duration: 400,
        useNativeDriver: false,
      }).start();
    }
  }, [currentQuestionIdx, quiz]);

  const handleSelectOption = (optIdx: number) => {
    if (!quiz) return;
    setAnswers({ ...answers, [quiz.questions[currentQuestionIdx].id]: optIdx });
  };

  const handleNext = () => {
    if (!quiz) return;
    Animated.sequence([
      Animated.timing(slideAnim, { toValue: -30, duration: 150, useNativeDriver: true }),
    ]).start(() => {
      if (currentQuestionIdx < quiz.questions.length - 1) {
        setCurrentQuestionIdx(currentQuestionIdx + 1);
        slideAnim.setValue(30);
        Animated.spring(slideAnim, { toValue: 0, tension: 100, friction: 8, useNativeDriver: true }).start();
      } else {
        handleSubmit();
      }
    });
  };

  const handleSubmit = async () => {
    if (!quiz) return;
    setLoading(true);
    const res = await Services.Quiz.submitQuiz(quiz.id, answers);
    if (res.success) { setScoreData(res.data); setQuizSubmitted(true); }
    setLoading(false);
  };

  if (loading) return <LoadingState label="Loading quiz questions..." />;
  if (!quiz) return <ErrorState message="Failed to load quiz" onRetry={() => navigation.goBack()} />;

  if (quizSubmitted && scoreData) {
    const pct = scoreData.score;
    const isGreat = pct >= 80;
    const isOk = pct >= 60;
    return (
      <View style={[styles.container, styles.center]}>
        <LinearGradient colors={['#0d0620', '#080C18']} style={StyleSheet.absoluteFillObject} />
        <LinearGradient
          colors={isGreat ? COLORS.gradients.success as any : isOk ? COLORS.gradients.warning as any : COLORS.gradients.error as any}
          style={styles.doneIconCircle}
        >
          <MaterialCommunityIcons
            name={isGreat ? 'trophy' : isOk ? 'star-half-full' : 'brain'}
            size={48}
            color={COLORS.text}
          />
        </LinearGradient>
        <Text style={[TYPOGRAPHY.display, { color: COLORS.text, marginTop: SPACING.lg }]}>Quiz Complete!</Text>
        <Text style={[TYPOGRAPHY.hero, { color: isGreat ? COLORS.success : isOk ? COLORS.warning : COLORS.error, fontSize: 52, marginTop: 4 }]}>
          {pct}%
        </Text>
        <GlassCard style={{ padding: SPACING.lg, width: '85%', marginTop: SPACING.lg }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
            <View style={styles.center}>
              <MaterialCommunityIcons name="check-circle" size={28} color={COLORS.success} />
              <Text style={[TYPOGRAPHY.h2, { color: COLORS.text, marginTop: 4 }]}>{scoreData.correct ?? '-'}/{scoreData.total ?? quiz.questions.length}</Text>
              <Text style={[TYPOGRAPHY.caption, { color: COLORS.textSecondary }]}>Correct</Text>
            </View>
            <View style={styles.center}>
              <MaterialCommunityIcons name="lightning-bolt" size={28} color={COLORS.accent} />
              <Text style={[TYPOGRAPHY.h2, { color: COLORS.accent, marginTop: 4 }]}>+{scoreData.xpEarned}</Text>
              <Text style={[TYPOGRAPHY.caption, { color: COLORS.textSecondary }]}>XP Earned</Text>
            </View>
          </View>
        </GlassCard>
        <GradientButton title="Back to Course" onPress={() => navigation.goBack()} style={{ marginTop: SPACING.xl, width: '80%' }} variant={isGreat ? 'success' : 'primary'} />
      </View>
    );
  }

  const currentQuestion = quiz.questions[currentQuestionIdx];
  const selectedAns = answers[currentQuestion.id];

  return (
    <View style={styles.mainContainer}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      <AppHeader title={quiz.title} showBack onBack={() => navigation.goBack()} />
      <View style={{ flex: 1, padding: SPACING.md }}>
        {/* Progress bar */}
        <View style={styles.quizProgressTrack}>
          <Animated.View style={[styles.quizProgressFill, {
            width: progressAnim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
          }]}>
            <LinearGradient colors={COLORS.gradients.primary as any} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFillObject} />
          </Animated.View>
        </View>

        <View style={styles.quizCountRow}>
          <Text style={[TYPOGRAPHY.caption, { color: COLORS.textSecondary }]}>
            Question {currentQuestionIdx + 1} of {quiz.questions.length}
          </Text>
          <View style={[styles.difficultyPill, { backgroundColor: COLORS.primary + '20' }]}>
            <Text style={[TYPOGRAPHY.micro, { color: COLORS.primaryLight }]}>
              {Math.round(((currentQuestionIdx + 1) / quiz.questions.length) * 100)}%
            </Text>
          </View>
        </View>

        <Animated.View style={{ flex: 1, transform: [{ translateX: slideAnim }] }}>
          <QuizCard
            question={currentQuestion}
            onSelectOption={handleSelectOption}
            selectedOption={selectedAns}
          />
        </Animated.View>

        <GradientButton
          title={currentQuestionIdx === quiz.questions.length - 1 ? 'Finish Assessment' : 'Next Question →'}
          onPress={handleNext}
          style={{ marginBottom: SPACING.lg }}
          variant={selectedAns !== undefined ? 'primary' : 'primary'}
        />
      </View>
    </View>
  );
};

// ─── 12. PracticeTestsScreen ─────────────────────────────────────────────────
type PracticeRouteProp = RouteProp<RootStackParamList, 'PracticeTests'>;
export const PracticeTestsScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const route = useRoute<PracticeRouteProp>();
  const { courseId } = route.params;
  const [test, setTest] = useState<Types.PracticeTest | null>(null);
  const [loading, setLoading] = useState(true);
  const clockAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const fetchTest = async () => {
      const res = await Services.PracticeTest.getPracticeTest(courseId);
      if (res.success) setTest(res.data);
      setLoading(false);
    };
    fetchTest();
    Animated.loop(
      Animated.sequence([
        Animated.timing(clockAnim, { toValue: 1.1, duration: 800, useNativeDriver: true }),
        Animated.timing(clockAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  if (loading) return <LoadingState label="Formulating benchmark exam..." />;
  if (!test) return <ErrorState message="Could not load test" onRetry={() => navigation.goBack()} />;

  return (
    <View style={styles.mainContainer}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      <LinearGradient colors={['rgba(139,92,246,0.08)', 'transparent']} style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 200 }} />
      <AppHeader title="Practice Test" showBack onBack={() => navigation.goBack()} />
      <View style={[styles.center, { flex: 1, padding: SPACING.lg }]}>
        <Animated.View style={{ transform: [{ scale: clockAnim }] }}>
          <LinearGradient colors={COLORS.gradients.accent as any} style={styles.practiceClockBg}>
            <MaterialCommunityIcons name="clock-outline" size={44} color={COLORS.text} />
          </LinearGradient>
        </Animated.View>

        <Text style={[TYPOGRAPHY.h1, { color: COLORS.text, marginTop: SPACING.xl, textAlign: 'center' }]}>{test.title}</Text>
        <Text style={[TYPOGRAPHY.body, { color: COLORS.textSecondary, textAlign: 'center', marginTop: SPACING.sm, lineHeight: 24 }]}>
          This timed practice exam simulates real testing conditions.
        </Text>

        <View style={styles.practiceMetaRow}>
          <GlassCard style={styles.practiceMetaCard}>
            <MaterialCommunityIcons name="timer-outline" size={24} color={COLORS.accent} />
            <Text style={[TYPOGRAPHY.h2, { color: COLORS.text, marginTop: 6 }]}>{test.durationMinutes}</Text>
            <Text style={[TYPOGRAPHY.caption, { color: COLORS.textSecondary }]}>Minutes</Text>
          </GlassCard>
          <GlassCard style={styles.practiceMetaCard}>
            <MaterialCommunityIcons name="help-circle-outline" size={24} color={COLORS.primary} />
            <Text style={[TYPOGRAPHY.h2, { color: COLORS.text, marginTop: 6 }]}>{test.questions.length}</Text>
            <Text style={[TYPOGRAPHY.caption, { color: COLORS.textSecondary }]}>Questions</Text>
          </GlassCard>
        </View>

        <GlassCard style={{ padding: SPACING.md, width: '100%', marginTop: SPACING.md, overflow: 'hidden' }}>
          <LinearGradient colors={['rgba(34,211,238,0.06)', 'transparent']} style={StyleSheet.absoluteFillObject} />
          {['Instant grading on submission', 'Full explanations provided', 'XP awarded for completion'].map((item, i) => (
            <View key={i} style={{ flexDirection: 'row', alignItems: 'center', marginVertical: 4 }}>
              <MaterialCommunityIcons name="check-circle" size={16} color={COLORS.success} />
              <Text style={[TYPOGRAPHY.body, { color: COLORS.textSecondary, marginLeft: 8 }]}>{item}</Text>
            </View>
          ))}
        </GlassCard>

        <GradientButton
          title="Start Exam →"
          onPress={() => navigation.replace('Quiz', { courseId })}
          style={{ width: '90%', marginTop: SPACING.xl }}
          size="lg"
          variant="accent"
        />
      </View>
    </View>
  );
};

// ─── 13. ProgressScreen ──────────────────────────────────────────────────────
export const ProgressScreen: React.FC = () => {
  const [progress, setProgress] = useState<Types.Progress | null>(null);
  const [achievements, setAchievements] = useState<Types.Achievement[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      const prRes = await Services.Progress.getProgress();
      const acRes = await Services.Progress.getAchievements();
      if (prRes.success) setProgress(prRes.data);
      if (acRes.success) setAchievements(acRes.data);
      setLoading(false);
    };
    fetchStats();
  }, []);

  if (loading) return <LoadingState label="Computing your metrics..." />;

  return (
    <View style={styles.mainContainer}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      <LinearGradient colors={['rgba(108,99,255,0.1)', 'transparent']} style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 220 }} />
      <AppHeader title="Progress Hub" />
      <ScrollView contentContainerStyle={{ padding: SPACING.md, paddingBottom: 100 }} showsVerticalScrollIndicator={false}>
        {progress && (
          <View style={styles.kpiRow}>
            <StatisticCard label="Total XP" value={`${progress.user.totalXP}`} icon="lightning-bolt" />
            <StatisticCard label="Level" value={`LV ${progress.user.level}`} icon="seal" />
          </View>
        )}

        {progress && <ChartWidgets data={progress.history} />}

        <Text style={[TYPOGRAPHY.h3, { color: COLORS.text, marginTop: SPACING.xl, marginBottom: SPACING.md }]}>
          Subject Performance
        </Text>
        {progress?.subjectPerformance.length === 0 || (progress?.subjectPerformance.length === 1 && progress.subjectPerformance[0].score === 0) ? (
          <GlassCard style={{ padding: SPACING.lg, alignItems: 'center', marginBottom: SPACING.md }}>
            <MaterialCommunityIcons name="file-upload-outline" size={36} color={COLORS.accent} style={{ marginBottom: SPACING.sm }} />
            <Text style={[TYPOGRAPHY.bodyMedium, { color: COLORS.text, textAlign: 'center', marginBottom: 4 }]}>
              No subject data yet
            </Text>
            <Text style={[TYPOGRAPHY.caption, { color: COLORS.textSecondary, textAlign: 'center' }]}>
              Upload a PDF, YouTube link, or website to generate a course — subject performance will appear here automatically.
            </Text>
          </GlassCard>
        ) : (
          progress?.subjectPerformance.map((sub, idx) => (
            <GlassCard key={idx} style={{ marginBottom: SPACING.sm, overflow: 'hidden' }}>
              <LinearGradient
                colors={[`${COLORS.accent}0A`, 'transparent']}
                style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
              />
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <Text style={[TYPOGRAPHY.bodyMedium, { color: COLORS.text, flex: 1, marginRight: 8 }]} numberOfLines={1}>{sub.subject}</Text>
                <View style={[styles.difficultyPill, { backgroundColor: sub.score >= 80 ? COLORS.success + '22' : sub.score >= 65 ? COLORS.accent + '22' : COLORS.warning + '22' }]}>
                  <Text style={[TYPOGRAPHY.micro, { color: sub.score >= 80 ? COLORS.success : sub.score >= 65 ? COLORS.accent : COLORS.warning, fontWeight: '700' }]}>
                    {sub.score}%
                  </Text>
                </View>
              </View>
              <View style={styles.progressTrackThin}>
                <View style={[styles.progressFillThin, {
                  width: `${sub.score}%`,
                  backgroundColor: sub.score >= 80 ? COLORS.success : sub.score >= 65 ? COLORS.accent : COLORS.warning,
                }]} />
              </View>
            </GlassCard>
          ))
        )}

        <Text style={[TYPOGRAPHY.h3, { color: COLORS.text, marginTop: SPACING.xl, marginBottom: SPACING.md }]}>
          Badges & Achievements
        </Text>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={achievements}
          keyExtractor={item => item.id}
          renderItem={({ item }) => <AchievementBadge achievement={item} />}
          contentContainerStyle={{ paddingVertical: 4 }}
        />
      </ScrollView>
    </View>
  );
};

// ─── 14. NotificationsScreen ─────────────────────────────────────────────────
export const NotificationsScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const [notifications, setNotifications] = useState<Types.Notification[]>([
    {
      id: 'n_1',
      title: 'Daily Streak Reminder',
      body: 'Keep your 14-day study streak alive! Practice flashcards for just 5 minutes today.',
      type: 'reminder',
      isRead: false,
      timestamp: '2 hours ago'
    },
    {
      id: 'n_2',
      title: 'AI Recommendation',
      body: "We noticed a dip in 'Optimizers & Scaling' quiz score. Let's practice an adaptive test.",
      type: 'recommendation',
      isRead: true,
      timestamp: '1 day ago'
    }
  ]);

  const notifColors: Record<string, string[]> = {
    reminder: COLORS.gradients.warning,
    recommendation: COLORS.gradients.accent,
  };

  return (
    <View style={styles.mainContainer}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      <AppHeader title="Notifications" showBack onBack={() => navigation.goBack()} />
      <FlatList
        data={notifications}
        keyExtractor={item => item.id}
        contentContainerStyle={{ padding: SPACING.md, gap: SPACING.sm }}
        renderItem={({ item }) => (
          <GlassCard style={{ overflow: 'hidden', opacity: item.isRead ? 0.7 : 1 }}>
            {!item.isRead && <View style={styles.notifUnreadDot} />}
            <View style={styles.notifRow}>
              <LinearGradient colors={notifColors[item.type] as any} style={styles.notifIconCircle}>
                <MaterialCommunityIcons
                  name={item.type === 'reminder' ? 'alarm' : 'robot-outline'}
                  size={18}
                  color={COLORS.text}
                />
              </LinearGradient>
              <View style={{ flex: 1, marginLeft: SPACING.md }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={[TYPOGRAPHY.bodyMedium, { color: COLORS.text }]}>{item.title}</Text>
                  <Text style={[TYPOGRAPHY.micro, { color: COLORS.textMuted }]}>{item.timestamp}</Text>
                </View>
                <Text style={[TYPOGRAPHY.caption, { color: COLORS.textSecondary, marginTop: 4, lineHeight: 18 }]}>{item.body}</Text>
              </View>
            </View>
          </GlassCard>
        )}
      />
    </View>
  );
};

// ─── 15. SettingsScreen ──────────────────────────────────────────────────────
export const SettingsScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const [language, setLanguage] = useState('en');
  const [offlineMode, setOfflineMode] = useState(false);
  const toggleAnim = useRef(new Animated.Value(0)).current;

  const toggleOffline = () => {
    const next = !offlineMode;
    setOfflineMode(next);
    Animated.spring(toggleAnim, { toValue: next ? 1 : 0, tension: 150, friction: 8, useNativeDriver: true }).start();
  };

  return (
    <View style={styles.mainContainer}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
      <AppHeader title="Settings" showBack onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ padding: SPACING.md, gap: SPACING.md }}>
        <GlassCard>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: SPACING.md }}>
            <LinearGradient colors={COLORS.gradients.primary as any} style={styles.settingsIconBg}>
              <MaterialCommunityIcons name="microphone" size={16} color={COLORS.text} />
            </LinearGradient>
            <Text style={[TYPOGRAPHY.h3, { color: COLORS.text, marginLeft: SPACING.sm }]}>AI Voice</Text>
          </View>
          <SegmentedButtons
            value={language}
            onValueChange={setLanguage}
            buttons={[
              { value: 'en', label: 'EN Male' },
              { value: 'en-f', label: 'EN Female' },
              { value: 'es', label: 'Spanish' }
            ]}
            theme={{ colors: { primary: COLORS.accent, secondaryContainer: 'rgba(34, 211, 238, 0.2)' } }}
          />
        </GlassCard>

        <GlassCard>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
              <LinearGradient colors={COLORS.gradients.accent as any} style={styles.settingsIconBg}>
                <MaterialCommunityIcons name="wifi-off" size={16} color={COLORS.text} />
              </LinearGradient>
              <View style={{ marginLeft: SPACING.sm }}>
                <Text style={[TYPOGRAPHY.bodyMedium, { color: COLORS.text }]}>Offline Mode</Text>
                <Text style={[TYPOGRAPHY.caption, { color: COLORS.textSecondary }]}>Download lessons locally</Text>
              </View>
            </View>
            <TouchableOpacity onPress={toggleOffline} activeOpacity={0.85}>
              <View style={[styles.toggle, { backgroundColor: offlineMode ? COLORS.success : COLORS.border }]}>
                <Animated.View style={[styles.toggleThumb, {
                  transform: [{ translateX: toggleAnim.interpolate({ inputRange: [0, 1], outputRange: [2, 20] }) }]
                }]} />
              </View>
            </TouchableOpacity>
          </View>
        </GlassCard>

        <GlassCard style={{ overflow: 'hidden' }}>
          <LinearGradient colors={['rgba(239,68,68,0.06)', 'transparent']} style={StyleSheet.absoluteFillObject} />
          <TouchableOpacity onPress={() => navigation.replace('Auth')} style={{ flexDirection: 'row', alignItems: 'center', gap: SPACING.md }}>
            <LinearGradient colors={COLORS.gradients.error as any} style={styles.settingsIconBg}>
              <MaterialCommunityIcons name="logout" size={16} color={COLORS.text} />
            </LinearGradient>
            <Text style={[TYPOGRAPHY.bodyMedium, { color: COLORS.error }]}>Log Out</Text>
          </TouchableOpacity>
        </GlassCard>
      </ScrollView>
    </View>
  );
};

// ─── 16. ProfileScreen ───────────────────────────────────────────────────────
export const ProfileScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const [user, setUser] = useState<Types.User | null>(null);

  useEffect(() => {
    const fetchUser = async () => {
      const currentUser = await Services.Auth.getCurrentUser();
      setUser(currentUser);
    };
    fetchUser();
  }, []);

  return (
    <View style={styles.mainContainer}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
      <AppHeader
        title="Profile"
        rightAction={
          <TouchableOpacity onPress={() => navigation.navigate('Settings')} style={styles.headerBackBtn2}>
            <MaterialCommunityIcons name="cog-outline" size={20} color={COLORS.text} />
          </TouchableOpacity>
        }
      />

      <ScrollView contentContainerStyle={{ paddingBottom: 80 }} showsVerticalScrollIndicator={false}>
        {/* Profile hero */}
        <LinearGradient colors={['#1a0533', '#0d1121', COLORS.background]} style={styles.profileHero}>
          <LinearGradient colors={COLORS.gradients.hero as any} style={styles.profileAvatarRing}>
            <PaperAvatar.Image
              size={88}
              source={{ uri: user?.avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150' }}
            />
          </LinearGradient>
          <Text style={[TYPOGRAPHY.h1, { color: COLORS.text, marginTop: SPACING.md }]}>
            {user?.name || 'Guest Student'}
          </Text>
          <Text style={[TYPOGRAPHY.body, { color: COLORS.textSecondary, marginTop: 4 }]}>
            {user?.email || 'guest@learnflow.ai'}
          </Text>
          <View style={styles.profileBadgeRow}>
            <LinearGradient colors={COLORS.gradients.primary as any} style={styles.profileBadge}>
              <MaterialCommunityIcons name="seal" size={14} color={COLORS.text} />
              <Text style={[TYPOGRAPHY.micro, { color: COLORS.text, marginLeft: 4 }]}>Level 7</Text>
            </LinearGradient>
            <LinearGradient colors={COLORS.gradients.accent as any} style={styles.profileBadge}>
              <MaterialCommunityIcons name="fire" size={14} color={COLORS.text} />
              <Text style={[TYPOGRAPHY.micro, { color: COLORS.text, marginLeft: 4 }]}>14-Day Streak</Text>
            </LinearGradient>
          </View>
        </LinearGradient>

        <View style={{ padding: SPACING.md }}>
          {/* Certificate */}
          <GlassCard style={{ overflow: 'hidden', marginBottom: SPACING.md }}>
            <LinearGradient colors={['rgba(245,158,11,0.12)', 'rgba(249,115,22,0.06)', 'transparent']} style={StyleSheet.absoluteFillObject} />
            <Text style={[TYPOGRAPHY.label, { color: COLORS.warning, marginBottom: SPACING.md }]}>🏆 Certificate Earned</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <LinearGradient colors={COLORS.gradients.goldCertificate as any} style={styles.certIconBg}>
                <MaterialCommunityIcons name="certificate" size={24} color={COLORS.text} />
              </LinearGradient>
              <View style={{ marginLeft: SPACING.md, flex: 1 }}>
                <Text style={[TYPOGRAPHY.bodyMedium, { color: COLORS.text }]}>Deep Learning Transformer Basics</Text>
                <Text style={[TYPOGRAPHY.caption, { color: COLORS.textSecondary, marginTop: 2 }]}>Issued June 2026 · Verified</Text>
              </View>
            </View>
          </GlassCard>

          <GradientButton
            title="Sign Out"
            onPress={async () => {
              await Services.Auth.logout();
              navigation.replace('Auth');
            }}
            variant="danger"
            icon="logout"
          />
        </View>
      </ScrollView>
    </View>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  mainContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  center: {
    justifyContent: 'center',
    alignItems: 'center',
  },

  // Splash
  splashLogoCircle: {
    width: 110,
    height: 110,
    borderRadius: 55,
    alignItems: 'center',
    justifyContent: 'center',
  },
  splashOrb1: {
    position: 'absolute',
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: 'rgba(108,99,255,0.06)',
    top: -40,
    left: -80,
  },
  splashOrb2: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: 'rgba(34,211,238,0.05)',
    bottom: 80,
    right: -60,
  },
  splashFooter: {
    position: 'absolute',
    bottom: 60,
    alignItems: 'center',
  },
  splashDotRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  splashDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },

  // Onboarding
  skipButton: {
    alignSelf: 'flex-end',
    margin: SPACING.lg,
    marginTop: SPACING.xxl,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: SPACING.borderRadius.full,
    backgroundColor: COLORS.surfaceElevated,
  },
  onboardingIconCircle: {
    width: 140,
    height: 140,
    borderRadius: 70,
    alignItems: 'center',
    justifyContent: 'center',
  },
  onboardingFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.xl,
    paddingBottom: SPACING.xxl,
  },
  dotRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    alignItems: 'center',
  },
  dot: {
    height: 8,
    borderRadius: 4,
  },

  // Auth
  authScrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: SPACING.lg,
  },
  authLogoCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  authInput: {
    marginBottom: SPACING.sm,
    backgroundColor: COLORS.surface,
  },
  authToggle: {
    alignSelf: 'center',
    marginTop: SPACING.lg,
    paddingVertical: SPACING.sm,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(239,68,68,0.1)',
    borderRadius: SPACING.borderRadius.sm,
    padding: SPACING.sm,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: 'rgba(239,68,68,0.2)',
  },
  modalCancelBtn: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: SPACING.borderRadius.lg,
    paddingHorizontal: SPACING.lg,
    alignItems: 'center',
    justifyContent: 'center',
    height: 52,
  },

  // Home
  homeHero: {
    paddingBottom: SPACING.sm,
  },
  notifBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  notifDot: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.error,
    borderWidth: 1.5,
    borderColor: COLORS.background,
  },
  avatarRingWrapper: {
    position: 'relative',
  },
  avatarRingGradient: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
  },
  xpBadge: {
    position: 'absolute',
    bottom: -4,
    right: -4,
    backgroundColor: COLORS.primary,
    borderRadius: SPACING.borderRadius.full,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderWidth: 1.5,
    borderColor: COLORS.background,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  quickActionsRow: {
    flexDirection: 'row',
    gap: SPACING.md,
    justifyContent: 'center',
  },
  quickActionItem: {
    alignItems: 'center',
    flex: 1,
  },
  quickActionIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'center',
  },

  // GeneratedCourse
  courseHero: {
    padding: SPACING.lg,
    paddingTop: SPACING.md,
  },
  difficultyPill: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 3,
    borderRadius: SPACING.borderRadius.full,
    alignSelf: 'flex-start',
  },
  progressTrackCourse: {
    height: 6,
    backgroundColor: COLORS.border,
    borderRadius: 3,
    overflow: 'hidden',
    marginTop: SPACING.md,
  },
  progressFillCourse: {
    height: '100%',
    borderRadius: 3,
    overflow: 'hidden',
  },
  studyActionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  studyActionItem: {
    alignItems: 'center',
  },
  studyActionCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chapterHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACING.md,
  },
  chapterNumBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Lesson
  readingProgress: {
    position: 'absolute',
    top: 0,
    left: 0,
    height: 3,
    zIndex: 99,
    overflow: 'hidden',
  },
  ttsBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyPointRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginVertical: 5,
  },
  keyPointDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  summaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },

  // Avatar Teacher
  sessionTimerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceElevated,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: SPACING.borderRadius.full,
    marginBottom: SPACING.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: SPACING.borderRadius.full,
    marginTop: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: SPACING.sm,
  },
  micBtn: {
    width: 90,
    height: 90,
    borderRadius: 45,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Flashcards
  flashProgressRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 4,
    marginBottom: SPACING.sm,
  },
  flashProgressDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  swipeHintBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.sm,
    marginTop: SPACING.md,
  },
  doneIconCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Quiz
  quizProgressTrack: {
    height: 6,
    backgroundColor: COLORS.border,
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: SPACING.sm,
  },
  quizProgressFill: {
    height: '100%',
    borderRadius: 3,
    overflow: 'hidden',
  },
  quizCountRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },

  // Practice Test
  practiceClockBg: {
    width: 100,
    height: 100,
    borderRadius: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  practiceMetaRow: {
    flexDirection: 'row',
    gap: SPACING.md,
    marginTop: SPACING.lg,
    width: '100%',
    justifyContent: 'center',
  },
  practiceMetaCard: {
    flex: 1,
    alignItems: 'center',
    padding: SPACING.lg,
  },

  // Progress
  kpiRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: SPACING.sm,
  },
  progressTrackThin: {
    height: 4,
    backgroundColor: COLORS.border,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFillThin: {
    height: '100%',
    borderRadius: 2,
  },

  // Notifications
  notifRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  notifIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  notifUnreadDot: {
    position: 'absolute',
    top: SPACING.md,
    right: SPACING.md,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.accent,
    zIndex: 10,
  },

  // Settings
  settingsIconBg: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggle: {
    width: 46,
    height: 26,
    borderRadius: 13,
    justifyContent: 'center',
    padding: 2,
  },
  toggleThumb: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: COLORS.text,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
    elevation: 3,
  },

  // Voice (AvatarTeacher)
  voiceBubble: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginVertical: 3,
  },
  voiceBubbleUser: {
    justifyContent: 'flex-end',
  },
  voiceBubbleAI: {
    justifyContent: 'flex-start',
  },
  voiceAIIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
    flexShrink: 0,
  },
  voiceBubbleInner: {
    maxWidth: '78%',
    padding: SPACING.sm,
    borderRadius: SPACING.borderRadius.md,
  },
  voiceBubbleInnerUser: {
    backgroundColor: 'rgba(108,99,255,0.22)',
    borderTopRightRadius: 4,
    alignSelf: 'flex-end',
  },
  voiceBubbleInnerAI: {
    backgroundColor: COLORS.surfaceElevated,
    borderTopLeftRadius: 4,
  },
  voiceInputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACING.md,
    paddingBottom: SPACING.lg,
    gap: SPACING.sm,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  voiceTextInput: {
    flex: 1,
    backgroundColor: COLORS.background,
    maxHeight: 52,
  },
  voiceSendBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Profile
  profileHero: {
    padding: SPACING.xl,
    alignItems: 'center',
    paddingBottom: SPACING.xxl,
  },
  profileAvatarRing: {
    width: 100,
    height: 100,
    borderRadius: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileBadgeRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginTop: SPACING.md,
  },
  profileBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: SPACING.borderRadius.full,
  },
  certIconBg: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerBackBtn2: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
