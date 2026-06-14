import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Dimensions,
  Animated,
  PanResponder,
  ScrollView,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Card, Button, IconButton, ProgressBar, ActivityIndicator, Avatar as PaperAvatar } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, SPACING, TYPOGRAPHY, SHADOWS, ANIMATIONS } from '../theme';
import * as Types from '../types';

const { width, height } = Dimensions.get('window');

// ─── 1. GlassCard ────────────────────────────────────────────────────────────
export const GlassCard: React.FC<{
  children: React.ReactNode;
  style?: any;
  onPress?: () => void;
  glowColor?: string;
}> = ({ children, style, onPress, glowColor }) => {
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    Animated.spring(scaleAnim, {
      toValue: 0.97,
      tension: 200,
      friction: 8,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      tension: 120,
      friction: 6,
      useNativeDriver: true,
    }).start();
  };

  const innerContent = (
    <Animated.View
      style={[
        styles.glassCard,
        glowColor
          ? { shadowColor: glowColor, shadowOpacity: 0.3, shadowRadius: 12, shadowOffset: { width: 0, height: 0 }, elevation: 8 }
          : SHADOWS.soft,
        { transform: [{ scale: scaleAnim }] },
        style,
      ]}
    >
      <View style={styles.glassCardBorder} pointerEvents="none" />
      <View style={styles.glassInner}>{children}</View>
    </Animated.View>
  );

  if (onPress) {
    return (
      <TouchableOpacity
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        activeOpacity={1}
      >
        {innerContent}
      </TouchableOpacity>
    );
  }
  return innerContent;
};

// ─── 2. GradientButton ───────────────────────────────────────────────────────
export const GradientButton: React.FC<{
  title: string;
  onPress: () => void;
  icon?: string;
  loading?: boolean;
  style?: any;
  variant?: 'primary' | 'accent' | 'success' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}> = ({ title, onPress, icon, loading, style, variant = 'primary', size = 'md' }) => {
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const gradients: Record<string, string[]> = {
    primary: COLORS.gradients.primary,
    accent: COLORS.gradients.accent,
    success: COLORS.gradients.success,
    danger: COLORS.gradients.error,
  };

  const glowColors: Record<string, string> = {
    primary: COLORS.primary,
    accent: COLORS.accent,
    success: COLORS.success,
    danger: COLORS.error,
  };

  const heights: Record<string, number> = { sm: 40, md: 52, lg: 60 };

  const handlePressIn = () => {
    Animated.spring(scaleAnim, { toValue: 0.95, tension: 300, friction: 8, useNativeDriver: true }).start();
  };
  const handlePressOut = () => {
    Animated.spring(scaleAnim, { toValue: 1, tension: 200, friction: 6, useNativeDriver: true }).start();
  };

  return (
    <TouchableOpacity
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={loading}
      activeOpacity={1}
      style={[{ borderRadius: SPACING.borderRadius.lg }, style]}
    >
      <Animated.View
        style={[
          {
            transform: [{ scale: scaleAnim }],
            borderRadius: SPACING.borderRadius.lg,
            shadowColor: glowColors[variant],
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.5,
            shadowRadius: 12,
            elevation: 8,
          },
        ]}
      >
        <LinearGradient
          colors={gradients[variant] as any}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={[styles.gradientBtn, { height: heights[size] }]}
        >
          {loading ? (
            <ActivityIndicator color={COLORS.text} size="small" style={{ marginRight: 8 }} />
          ) : icon ? (
            <MaterialCommunityIcons name={icon as any} size={18} color={COLORS.text} style={{ marginRight: 8 }} />
          ) : null}
          <Text style={[styles.gradientBtnText, size === 'sm' && { fontSize: 14 }]}>{title}</Text>
        </LinearGradient>
      </Animated.View>
    </TouchableOpacity>
  );
};

// ─── 3. AvatarTeacher ────────────────────────────────────────────────────────
export const AvatarTeacher: React.FC<{
  isSpeaking?: boolean;
  size?: number;
  onPress?: () => void;
}> = ({ isSpeaking = false, size = 100, onPress }) => {
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const ring2Anim = useRef(new Animated.Value(1)).current;
  const ring3Anim = useRef(new Animated.Value(1)).current;
  const waveAnims = useRef([0, 1, 2, 3, 4].map(() => new Animated.Value(0.3))).current;

  useEffect(() => {
    if (isSpeaking) {
      const createPulse = (anim: Animated.Value, delay: number, toValue: number) =>
        Animated.loop(
          Animated.sequence([
            Animated.delay(delay),
            Animated.timing(anim, { toValue, duration: 900, useNativeDriver: true }),
            Animated.timing(anim, { toValue: 1, duration: 900, useNativeDriver: true }),
          ])
        );

      const pulseLoop = createPulse(pulseAnim, 0, 1.12);
      const ring2Loop = createPulse(ring2Anim, 150, 1.22);
      const ring3Loop = createPulse(ring3Anim, 300, 1.35);

      const waveLoops = waveAnims.map((anim, i) =>
        Animated.loop(
          Animated.sequence([
            Animated.delay(i * 100),
            Animated.timing(anim, { toValue: 1, duration: 300 + i * 80, useNativeDriver: true }),
            Animated.timing(anim, { toValue: 0.2, duration: 300 + i * 80, useNativeDriver: true }),
          ])
        )
      );

      pulseLoop.start();
      ring2Loop.start();
      ring3Loop.start();
      waveLoops.forEach(w => w.start());

      return () => {
        pulseAnim.setValue(1);
        ring2Anim.setValue(1);
        ring3Anim.setValue(1);
        waveAnims.forEach(a => a.setValue(0.3));
      };
    } else {
      pulseAnim.setValue(1);
      ring2Anim.setValue(1);
      ring3Anim.setValue(1);
      waveAnims.forEach(a => a.setValue(0.3));
    }
  }, [isSpeaking]);

  return (
    <TouchableOpacity onPress={onPress} style={styles.avatarContainer} activeOpacity={0.85}>
      {/* Outer ring 3 */}
      <Animated.View
        style={[
          styles.avatarRing,
          {
            width: size + 56,
            height: size + 56,
            borderRadius: (size + 56) / 2,
            borderColor: isSpeaking ? 'rgba(34,211,238,0.15)' : 'transparent',
            transform: [{ scale: ring3Anim }],
          },
        ]}
      />
      {/* Outer ring 2 */}
      <Animated.View
        style={[
          styles.avatarRing,
          {
            width: size + 32,
            height: size + 32,
            borderRadius: (size + 32) / 2,
            borderColor: isSpeaking ? 'rgba(108,99,255,0.25)' : 'rgba(108,99,255,0.1)',
            transform: [{ scale: ring2Anim }],
          },
        ]}
      />
      {/* Inner ring */}
      <Animated.View
        style={[
          styles.avatarRing,
          {
            width: size + 14,
            height: size + 14,
            borderRadius: (size + 14) / 2,
            borderColor: isSpeaking ? COLORS.accent : COLORS.primary,
            transform: [{ scale: pulseAnim }],
          },
        ]}
      />
      <PaperAvatar.Image
        size={size}
        source={{ uri: 'https://images.unsplash.com/photo-1620712943543-bcc4688e7485?w=300' }}
        style={styles.avatarImage}
      />
      {isSpeaking && (
        <View style={styles.waveformContainer}>
          {waveAnims.map((anim, i) => (
            <Animated.View
              key={i}
              style={[
                styles.waveBar,
                {
                  backgroundColor: i % 2 === 0 ? COLORS.accent : COLORS.primary,
                  transform: [{ scaleY: anim }],
                },
              ]}
            />
          ))}
        </View>
      )}
    </TouchableOpacity>
  );
};

// ─── 4. AITutorWidget ─────────────────────────────────────────────────────────
export const AITutorWidget: React.FC<{
  messages: Types.ChatMessage[];
  onSendMessage: (text: string) => void;
  isTyping?: boolean;
}> = ({ messages, onSendMessage, isTyping }) => {
  const [input, setInput] = useState('');
  const scrollRef = useRef<ScrollView>(null);
  const sendAnim = useRef(new Animated.Value(1)).current;
  const dot1 = useRef(new Animated.Value(0)).current;
  const dot2 = useRef(new Animated.Value(0)).current;
  const dot3 = useRef(new Animated.Value(0)).current;

  const suggestions = ['Explain this concept', 'Give me an example', 'Quiz me on this', 'Summarize the key points'];

  useEffect(() => {
    scrollRef.current?.scrollToEnd({ animated: true });
  }, [messages, isTyping]);

  useEffect(() => {
    if (isTyping) {
      const dotLoop = (anim: Animated.Value, delay: number) =>
        Animated.loop(
          Animated.sequence([
            Animated.delay(delay),
            Animated.timing(anim, { toValue: 1, duration: 350, useNativeDriver: true }),
            Animated.timing(anim, { toValue: 0, duration: 350, useNativeDriver: true }),
            Animated.delay(700),
          ])
        );
      dotLoop(dot1, 0).start();
      dotLoop(dot2, 200).start();
      dotLoop(dot3, 400).start();
    }
  }, [isTyping]);

  const handleSend = () => {
    if (!input.trim()) return;
    Animated.sequence([
      Animated.timing(sendAnim, { toValue: 0.8, duration: 80, useNativeDriver: true }),
      Animated.timing(sendAnim, { toValue: 1, duration: 150, useNativeDriver: true }),
    ]).start();
    onSendMessage(input);
    setInput('');
  };

  return (
    <View style={{ flex: 1 }}>
      {/* Chat area */}
      <ScrollView
        ref={scrollRef}
        style={styles.chatScrollArea}
        contentContainerStyle={{ padding: SPACING.sm, paddingBottom: SPACING.md }}
        showsVerticalScrollIndicator={false}
      >
        {messages.length === 0 && (
          <View style={styles.chatEmptyState}>
            <LinearGradient colors={['rgba(108,99,255,0.15)', 'rgba(34,211,238,0.1)']} style={styles.chatEmptyIcon}>
              <MaterialCommunityIcons name="robot" size={36} color={COLORS.accent} />
            </LinearGradient>
            <Text style={[TYPOGRAPHY.h3, { color: COLORS.text, marginTop: SPACING.md, textAlign: 'center' }]}>
              AI Tutor Ready
            </Text>
            <Text style={[TYPOGRAPHY.body, { color: COLORS.textSecondary, textAlign: 'center', marginTop: 4 }]}>
              Ask me anything about your course!
            </Text>
          </View>
        )}
        {messages.map((msg, index) => (
          <MessageBubble key={msg.id} msg={msg} index={index} />
        ))}
        {isTyping && (
          <View style={[styles.msgBubble, styles.aiBubble, { flexDirection: 'row', alignItems: 'center', gap: 6 }]}>
            <View style={styles.aiIconSmall}>
              <MaterialCommunityIcons name="robot" size={12} color={COLORS.accent} />
            </View>
            {[dot1, dot2, dot3].map((dot, i) => (
              <Animated.View
                key={i}
                style={[styles.typingDot, { opacity: dot, transform: [{ translateY: dot.interpolate({ inputRange: [0, 1], outputRange: [0, -4] }) }] }]}
              />
            ))}
          </View>
        )}
      </ScrollView>

      {/* Suggestion chips */}
      {messages.length === 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.suggestionsRow} contentContainerStyle={{ paddingHorizontal: SPACING.sm }}>
          {suggestions.map((s, i) => (
            <TouchableOpacity key={i} onPress={() => onSendMessage(s)} style={styles.suggestionChip}>
              <Text style={styles.suggestionText}>{s}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

      {/* Input bar */}
      <View style={styles.inputBar}>
        <View style={styles.textInputContainer}>
          <TextInput
            placeholder="Ask your AI Teacher..."
            placeholderTextColor={COLORS.textMuted}
            value={input}
            onChangeText={setInput}
            style={styles.textInput}
            multiline
            onSubmitEditing={handleSend}
          />
        </View>
        <TouchableOpacity onPress={handleSend} disabled={!input.trim()}>
          <Animated.View style={[styles.sendButton, { transform: [{ scale: sendAnim }] }, !input.trim() && { opacity: 0.4 }]}>
            <LinearGradient colors={COLORS.gradients.accent as any} style={styles.sendButtonGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
              <MaterialCommunityIcons name="send" size={18} color={COLORS.textInverse} />
            </LinearGradient>
          </Animated.View>
        </TouchableOpacity>
      </View>
    </View>
  );
};

// Internal MessageBubble with enter animation
const MessageBubble: React.FC<{ msg: Types.ChatMessage; index: number }> = ({ msg, index }) => {
  const slideAnim = useRef(new Animated.Value(20)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(slideAnim, { toValue: 0, duration: 300, useNativeDriver: true }),
      Animated.timing(fadeAnim, { toValue: 1, duration: 300, useNativeDriver: true }),
    ]).start();
  }, []);

  const isUser = msg.sender === 'user';

  return (
    <Animated.View
      style={[
        styles.msgRow,
        isUser ? styles.msgRowUser : styles.msgRowAI,
        { opacity: fadeAnim, transform: [{ translateY: slideAnim }] },
      ]}
    >
      {!isUser && (
        <LinearGradient colors={['rgba(108,99,255,0.8)', 'rgba(34,211,238,0.8)']} style={styles.aiAvatarBubble}>
          <MaterialCommunityIcons name="robot" size={14} color={COLORS.text} />
        </LinearGradient>
      )}
      <View style={[styles.msgBubble, isUser ? styles.userBubble : styles.aiBubble, { maxWidth: '80%' }]}>
        {isUser ? (
          <LinearGradient colors={COLORS.gradients.primary as any} style={styles.userBubbleGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
            <Text style={{ color: COLORS.text, fontSize: 14, lineHeight: 20 }}>{msg.text}</Text>
          </LinearGradient>
        ) : (
          <View style={styles.aiBubbleInner}>
            <Text style={{ color: COLORS.text, fontSize: 14, lineHeight: 20 }}>{msg.text}</Text>
            {msg.citations && msg.citations.length > 0 && (
              <View style={styles.citationBadge}>
                <MaterialCommunityIcons name="book-open-variant" size={10} color={COLORS.accent} />
                <Text style={styles.citationText}>{msg.citations[0].source}</Text>
              </View>
            )}
          </View>
        )}
      </View>
    </Animated.View>
  );
};

// ─── 5. UploadWidget ─────────────────────────────────────────────────────────
export const UploadWidget: React.FC<{
  onUploadSelect: (type: 'pdf' | 'url' | 'youtube') => void;
  isUploading?: boolean;
  progress?: number;
}> = ({ onUploadSelect, isUploading = false, progress = 0 }) => {
  const borderAnim = useRef(new Animated.Value(0)).current;
  const shimmerAnim = useRef(new Animated.Value(-1)).current;

  useEffect(() => {
    Animated.loop(
      Animated.timing(borderAnim, { toValue: 1, duration: 2000, useNativeDriver: false })
    ).start();
  }, []);

  useEffect(() => {
    if (isUploading) {
      Animated.loop(
        Animated.timing(shimmerAnim, { toValue: 1, duration: 1200, useNativeDriver: true })
      ).start();
    }
  }, [isUploading]);

  const uploadOptions = [
    { type: 'pdf' as const, icon: 'file-pdf-box', label: 'PDF', color: COLORS.error, gradient: COLORS.gradients.error },
    { type: 'youtube' as const, icon: 'youtube', label: 'YouTube', color: '#FF0000', gradient: ['#FF0000', '#FF6B6B'] },
    { type: 'url' as const, icon: 'link-variant', label: 'Web URL', color: COLORS.accent, gradient: COLORS.gradients.accent },
  ];

  return (
    <View style={styles.uploadCard}>
      <LinearGradient
        colors={['rgba(108,99,255,0.08)', 'rgba(34,211,238,0.05)', 'rgba(17,24,39,0)']}
        style={StyleSheet.absoluteFillObject}
      />
      <View style={styles.uploadDashedBorder} />

      {isUploading ? (
        <View style={{ width: '100%', paddingHorizontal: SPACING.md }}>
          <View style={styles.uploadProgressHeader}>
            <MaterialCommunityIcons name="brain" size={24} color={COLORS.accent} />
            <Text style={[TYPOGRAPHY.h3, { color: COLORS.text, marginLeft: 8 }]}>AI is Processing...</Text>
          </View>
          <View style={styles.progressBarTrack}>
            <LinearGradient
              colors={COLORS.gradients.accent as any}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={[styles.progressBarFill, { width: `${progress}%` }]}
            />
          </View>
          <Text style={[TYPOGRAPHY.caption, { color: COLORS.textSecondary, textAlign: 'center', marginTop: 8 }]}>
            Parsing content... {progress}%
          </Text>
        </View>
      ) : (
        <View style={styles.uploadContent}>
          <LinearGradient colors={['rgba(108,99,255,0.2)', 'rgba(34,211,238,0.1)']} style={styles.uploadIconCircle}>
            <MaterialCommunityIcons name="cloud-upload-outline" size={36} color={COLORS.primary} />
          </LinearGradient>
          <Text style={[TYPOGRAPHY.h2, { color: COLORS.text, marginTop: SPACING.md }]}>Upload Content</Text>
          <Text style={[TYPOGRAPHY.caption, { color: COLORS.textSecondary, textAlign: 'center', marginTop: 4, lineHeight: 18 }]}>
            Transform PDFs, YouTube Videos, or Web links{'\n'}into personalized AI courses
          </Text>
          <View style={styles.uploadOptionsRow}>
            {uploadOptions.map((opt) => (
              <TouchableOpacity key={opt.type} onPress={() => onUploadSelect(opt.type)} style={styles.uploadOptionBtn} activeOpacity={0.8}>
                <LinearGradient colors={opt.gradient as any} style={styles.uploadOptionGradient}>
                  <MaterialCommunityIcons name={opt.icon as any} size={24} color={COLORS.text} />
                </LinearGradient>
                <Text style={[TYPOGRAPHY.micro, { color: COLORS.textSecondary, marginTop: 6 }]}>{opt.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}
    </View>
  );
};

// ─── 6. CourseCard ───────────────────────────────────────────────────────────
export const CourseCard: React.FC<{
  course: Types.Course;
  onPress: () => void;
}> = ({ course, onPress }) => {
  const progressAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(progressAnim, {
      toValue: course.progress / 100,
      duration: 800,
      useNativeDriver: false,
    }).start();
  }, [course.progress]);

  const difficultyColors: Record<string, string[]> = {
    beginner: COLORS.gradients.success,
    intermediate: COLORS.gradients.warning,
    advanced: COLORS.gradients.error,
  };

  const difficultyColor = difficultyColors[course.difficulty.toLowerCase()] || COLORS.gradients.primary;

  return (
    <GlassCard onPress={onPress} style={styles.courseCard}>
      <LinearGradient
        colors={[difficultyColor[0] + '18', 'transparent']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.courseCardAccent}
      />
      <View style={[styles.courseCardLeftBorder, { backgroundColor: difficultyColor[0] }]} />
      <View style={styles.courseCardBody}>
        <View style={styles.courseCardTopRow}>
          <View style={[styles.difficultyBadge, { backgroundColor: difficultyColor[0] + '22' }]}>
            <Text style={[TYPOGRAPHY.micro, { color: difficultyColor[0] }]}>{course.difficulty.toUpperCase()}</Text>
          </View>
          <Text style={[TYPOGRAPHY.micro, { color: COLORS.textMuted }]}>{course.completedChapters}/{course.chaptersCount} CH</Text>
        </View>
        <Text style={[TYPOGRAPHY.h3, { color: COLORS.text, marginTop: 6 }]}>{course.title}</Text>
        <Text numberOfLines={2} style={[TYPOGRAPHY.caption, { color: COLORS.textSecondary, marginTop: 4, lineHeight: 18 }]}>
          {course.description}
        </Text>
        <View style={styles.progressTrackThin}>
          <Animated.View
            style={[
              styles.progressFillThin,
              {
                width: progressAnim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
                backgroundColor: course.progress === 100 ? COLORS.success : COLORS.accent,
              },
            ]}
          />
        </View>
        <Text style={[TYPOGRAPHY.micro, { color: COLORS.textMuted, marginTop: 4 }]}>{course.progress}% complete</Text>
      </View>
    </GlassCard>
  );
};

// ─── 7. LessonCard ───────────────────────────────────────────────────────────
export const LessonCard: React.FC<{
  lesson: Types.Lesson;
  onPress: () => void;
}> = ({ lesson, onPress }) => {
  const scaleAnim = useRef(new Animated.Value(1)).current;

  return (
    <TouchableOpacity
      onPress={onPress}
      onPressIn={() => Animated.spring(scaleAnim, { toValue: 0.98, tension: 200, friction: 8, useNativeDriver: true }).start()}
      onPressOut={() => Animated.spring(scaleAnim, { toValue: 1, tension: 120, friction: 6, useNativeDriver: true }).start()}
      activeOpacity={1}
    >
      <Animated.View style={[styles.lessonCard, SHADOWS.soft, { transform: [{ scale: scaleAnim }] }]}>
        <View style={[styles.lessonStatusDot, { backgroundColor: lesson.isCompleted ? COLORS.success : COLORS.border }]}>
          {lesson.isCompleted && <MaterialCommunityIcons name="check" size={12} color={COLORS.text} />}
        </View>
        <View style={{ flex: 1, marginLeft: SPACING.md }}>
          <Text style={[TYPOGRAPHY.bodyMedium, { color: COLORS.text }]}>{lesson.title}</Text>
          <Text style={[TYPOGRAPHY.caption, { color: COLORS.textMuted, marginTop: 2 }]}>
            {lesson.durationMinutes} min read
          </Text>
        </View>
        <View style={styles.lessonChevron}>
          <MaterialCommunityIcons name="chevron-right" size={18} color={COLORS.textMuted} />
        </View>
      </Animated.View>
    </TouchableOpacity>
  );
};

// ─── 8. ProgressCard ─────────────────────────────────────────────────────────
export const ProgressCard: React.FC<{
  streak: number;
  weeklyTarget: number;
  weeklyCompleted: number;
}> = ({ streak, weeklyTarget, weeklyCompleted }) => {
  const flameAnim = useRef(new Animated.Value(1)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(flameAnim, { toValue: 1.2, duration: 700, useNativeDriver: true }),
        Animated.timing(flameAnim, { toValue: 0.9, duration: 700, useNativeDriver: true }),
      ])
    ).start();
    Animated.timing(progressAnim, {
      toValue: Math.min(weeklyCompleted / Math.max(weeklyTarget, 1), 1),
      duration: 1000,
      useNativeDriver: false,
    }).start();
  }, []);

  const pct = Math.round((weeklyCompleted / Math.max(weeklyTarget, 1)) * 100);

  return (
    <GlassCard style={styles.progressCard}>
      <LinearGradient
        colors={['rgba(245,158,11,0.08)', 'rgba(108,99,255,0.05)', 'transparent']}
        style={StyleSheet.absoluteFillObject}
      />
      <View style={styles.progressCardContent}>
        <View style={{ flex: 1 }}>
          <Text style={[TYPOGRAPHY.label, { color: COLORS.secondary }]}>Study Streak</Text>
          <View style={styles.streakRow}>
            <Animated.View style={{ transform: [{ scale: flameAnim }] }}>
              <MaterialCommunityIcons name="fire" size={28} color={COLORS.warning} />
            </Animated.View>
            <Text style={[TYPOGRAPHY.display, { color: COLORS.text, marginLeft: 6, fontSize: 32 }]}>{streak}</Text>
            <Text style={[TYPOGRAPHY.body, { color: COLORS.textSecondary, marginLeft: 4, alignSelf: 'flex-end' }]}>days</Text>
          </View>
          <Text style={[TYPOGRAPHY.caption, { color: COLORS.textSecondary, marginTop: 4 }]}>
            {weeklyCompleted} / {weeklyTarget} mins this week
          </Text>
        </View>
        <View style={styles.weeklyRing}>
          <Text style={[TYPOGRAPHY.h2, { color: pct >= 100 ? COLORS.success : COLORS.accent }]}>{Math.min(pct, 100)}%</Text>
          <Text style={[TYPOGRAPHY.micro, { color: COLORS.textMuted, marginTop: 2 }]}>Weekly</Text>
        </View>
      </View>
      <View style={styles.progressTrackThick}>
        <Animated.View
          style={[
            styles.progressFillThick,
            {
              width: progressAnim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
            },
          ]}
        >
          <LinearGradient colors={COLORS.gradients.accent as any} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFillObject} />
        </Animated.View>
      </View>
    </GlassCard>
  );
};

// ─── 9. AnalyticsCard ────────────────────────────────────────────────────────
export const AnalyticsCard: React.FC<{
  title: string;
  value: string;
  subtitle: string;
  iconName: string;
}> = ({ title, value, subtitle, iconName }) => {
  return (
    <GlassCard style={{ flex: 1, marginHorizontal: 4 }}>
      <LinearGradient colors={['rgba(108,99,255,0.12)', 'transparent']} style={styles.analyticsIconWrap}>
        <MaterialCommunityIcons name={iconName as any} size={22} color={COLORS.accent} />
      </LinearGradient>
      <Text style={[TYPOGRAPHY.label, { color: COLORS.textSecondary, marginTop: SPACING.sm }]}>{title}</Text>
      <Text style={[TYPOGRAPHY.h1, { color: COLORS.text, marginVertical: 2 }]}>{value}</Text>
      <Text style={[TYPOGRAPHY.caption, { color: COLORS.textMuted }]}>{subtitle}</Text>
    </GlassCard>
  );
};

// ─── 10. StatisticCard ───────────────────────────────────────────────────────
export const StatisticCard: React.FC<{
  label: string;
  value: string;
  icon: string;
}> = ({ label, value, icon }) => {
  return (
    <GlassCard style={styles.statCard}>
      <View style={styles.statCardHeader}>
        <LinearGradient colors={COLORS.gradients.primary as any} style={styles.statIconBadge}>
          <MaterialCommunityIcons name={icon as any} size={16} color={COLORS.text} />
        </LinearGradient>
      </View>
      <Text style={[TYPOGRAPHY.h2, { color: COLORS.text, marginTop: SPACING.sm }]}>{value}</Text>
      <Text style={[TYPOGRAPHY.caption, { color: COLORS.textSecondary, marginTop: 2 }]}>{label}</Text>
    </GlassCard>
  );
};

// ─── 11. Flashcard ───────────────────────────────────────────────────────────
export const Flashcard: React.FC<{
  card: Types.Flashcard;
  onBoxUpdate: (correct: boolean) => void;
}> = ({ card, onBoxUpdate }) => {
  const [flipped, setFlipped] = useState(false);
  const flipAnim = useRef(new Animated.Value(0)).current;
  const translateX = useRef(new Animated.Value(0)).current;
  const cardOpacity = useRef(new Animated.Value(1)).current;
  const swipeIndicatorOpacity = useRef(new Animated.Value(0)).current;
  const shakeAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const [swipeDir, setSwipeDir] = useState<'left' | 'right' | null>(null);

  // Pulse prompt until card is flipped
  useEffect(() => {
    if (!flipped) {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.08, duration: 900, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 0.95, duration: 900, useNativeDriver: true }),
        ])
      );
      loop.start();
      return () => loop.stop();
    } else {
      pulseAnim.setValue(1);
    }
  }, [flipped]);

  // Shake card to tell user to flip first
  const triggerShake = () => {
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: 12, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -12, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 8, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -8, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 0, duration: 60, useNativeDriver: true }),
    ]).start();
  };

  const dismissCard = (correct: boolean) => {
    Animated.parallel([
      Animated.timing(translateX, { toValue: correct ? width * 1.5 : -width * 1.5, duration: 250, useNativeDriver: true }),
      Animated.timing(cardOpacity, { toValue: 0, duration: 250, useNativeDriver: true }),
    ]).start(() => {
      onBoxUpdate(correct);
      translateX.setValue(0);
      cardOpacity.setValue(1);
      swipeIndicatorOpacity.setValue(0);
      setSwipeDir(null);
      setFlipped(false);
      flipAnim.setValue(0);
    });
  };

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 12,
      onPanResponderMove: (_, g) => {
        if (!flipped) {
          // Locked — only tiny wobble
          translateX.setValue(g.dx * 0.08);
          return;
        }
        translateX.setValue(g.dx);
        if (g.dx > 30) {
          setSwipeDir('right');
          swipeIndicatorOpacity.setValue(Math.min(g.dx / 80, 1));
        } else if (g.dx < -30) {
          setSwipeDir('left');
          swipeIndicatorOpacity.setValue(Math.min(Math.abs(g.dx) / 80, 1));
        } else {
          setSwipeDir(null);
          swipeIndicatorOpacity.setValue(0);
        }
      },
      onPanResponderRelease: (_, g) => {
        if (!flipped) {
          // Snap back + shake to signal "flip first"
          Animated.spring(translateX, { toValue: 0, tension: 200, friction: 8, useNativeDriver: true }).start();
          if (Math.abs(g.dx) > 20) triggerShake();
          return;
        }
        if (g.dx > 80) dismissCard(true);
        else if (g.dx < -80) dismissCard(false);
        else {
          Animated.spring(translateX, { toValue: 0, tension: 150, friction: 8, useNativeDriver: true }).start();
          swipeIndicatorOpacity.setValue(0);
          setSwipeDir(null);
        }
      },
    })
  ).current;

  const handleFlip = () => {
    const toVal = flipped ? 0 : 1;
    setFlipped(!flipped);
    Animated.spring(flipAnim, { toValue: toVal, tension: 120, friction: 8, useNativeDriver: true }).start();
  };

  const frontRotate = flipAnim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] });
  const backRotate = flipAnim.interpolate({ inputRange: [0, 1], outputRange: ['180deg', '360deg'] });
  const frontOpacity = flipAnim.interpolate({ inputRange: [0, 0.49, 0.5, 1], outputRange: [1, 1, 0, 0] });
  const backOpacity = flipAnim.interpolate({ inputRange: [0, 0.49, 0.5, 1], outputRange: [0, 0, 1, 1] });

  const cardRotate = translateX.interpolate({ inputRange: [-150, 0, 150], outputRange: ['-12deg', '0deg', '12deg'] });

  return (
    <View style={styles.flashcardWrapper} {...panResponder.panHandlers}>
      {/* Swipe overlays — only show after card is flipped */}
      {flipped && (
        <>
          <Animated.View style={[styles.swipeHintLeft, { opacity: swipeDir === 'left' ? swipeIndicatorOpacity : new Animated.Value(0) }]}>
            <MaterialCommunityIcons name="close-circle" size={52} color={COLORS.error} />
            <Text style={{ color: COLORS.error, fontWeight: '800', fontSize: 18, marginTop: 6 }}>WRONG</Text>
          </Animated.View>
          <Animated.View style={[styles.swipeHintRight, { opacity: swipeDir === 'right' ? swipeIndicatorOpacity : new Animated.Value(0) }]}>
            <MaterialCommunityIcons name="check-circle" size={52} color={COLORS.success} />
            <Text style={{ color: COLORS.success, fontWeight: '800', fontSize: 18, marginTop: 6 }}>CORRECT</Text>
          </Animated.View>
        </>
      )}

      <TouchableOpacity onPress={handleFlip} activeOpacity={1} style={styles.flashcardTouchable}>
        <Animated.View
          style={[
            styles.flashcardContainer,
            {
              transform: [
                { translateX },
                { translateX: shakeAnim },
                { rotate: cardRotate },
                { perspective: 1200 },
              ],
              opacity: cardOpacity,
            },
          ]}
        >
          {/* FRONT */}
          <Animated.View
            style={[styles.flashCardSide, { transform: [{ rotateY: frontRotate }], opacity: frontOpacity }]}
          >
            <LinearGradient colors={['#1A2235', '#111827']} style={StyleSheet.absoluteFillObject} />
            <View style={styles.cardCornerBadge}>
              <LinearGradient colors={COLORS.gradients.primary as any} style={styles.cardCornerGradient}>
                <Text style={[TYPOGRAPHY.micro, { color: COLORS.text }]}>QUESTION</Text>
              </LinearGradient>
            </View>
            <Text style={[TYPOGRAPHY.h2, { color: COLORS.text, textAlign: 'center', lineHeight: 32, flex: 1, textAlignVertical: 'center' }]}>
              {card.front}
            </Text>
            {/* Pulsing TAP TO REVEAL prompt */}
            <Animated.View style={{ transform: [{ scale: pulseAnim }], marginBottom: 10 }}>
              <LinearGradient
                colors={['rgba(108,99,255,0.18)', 'rgba(34,211,238,0.12)']}
                style={styles.tapToFlipGradient}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
              >
                <MaterialCommunityIcons name="rotate-3d-variant" size={18} color={COLORS.accent} />
                <Text style={{ color: COLORS.accent, fontWeight: '700', marginLeft: 6, fontSize: 13, letterSpacing: 0.5 }}>
                  TAP TO REVEAL ANSWER
                </Text>
              </LinearGradient>
            </Animated.View>
          </Animated.View>

          {/* BACK */}
          <Animated.View
            style={[styles.flashCardSide, styles.flashCardBack, { transform: [{ rotateY: backRotate }], opacity: backOpacity }]}
          >
            <LinearGradient colors={['#0d1b2a', '#0f172a']} style={StyleSheet.absoluteFillObject} />
            <View style={[styles.cardCornerBadge]}>
              <LinearGradient colors={COLORS.gradients.accent as any} style={styles.cardCornerGradient}>
                <Text style={[TYPOGRAPHY.micro, { color: COLORS.textInverse }]}>ANSWER</Text>
              </LinearGradient>
            </View>
            <ScrollView
              style={{ flex: 1 }}
              contentContainerStyle={{ justifyContent: 'center', flexGrow: 1, paddingVertical: 8 }}
              showsVerticalScrollIndicator={false}
            >
              <Text style={[TYPOGRAPHY.body, { color: COLORS.text, textAlign: 'center', lineHeight: 26, fontSize: 16 }]}>
                {card.back}
              </Text>
            </ScrollView>
            {/* Judge buttons */}
            <View style={styles.sm2Buttons}>
              <TouchableOpacity onPress={() => dismissCard(false)} style={styles.sm2BtnWrong} activeOpacity={0.8}>
                <MaterialCommunityIcons name="close" size={20} color={COLORS.error} />
                <Text style={{ color: COLORS.error, fontWeight: '700', marginLeft: 4 }}>Didn't Know</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => dismissCard(true)} style={styles.sm2BtnCorrect} activeOpacity={0.8}>
                <MaterialCommunityIcons name="check" size={20} color={COLORS.success} />
                <Text style={{ color: COLORS.success, fontWeight: '700', marginLeft: 4 }}>Correct</Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
        </Animated.View>
      </TouchableOpacity>

      {/* Box level indicator */}
      <View style={styles.boxIndicator}>
        {[1, 2, 3, 4, 5].map(box => (
          <View
            key={box}
            style={[styles.boxDot, { backgroundColor: box <= card.box ? COLORS.accent : COLORS.border }]}
          />
        ))}
        <Text style={[TYPOGRAPHY.micro, { color: COLORS.textMuted, marginLeft: 8 }]}>Box {card.box}/5</Text>
      </View>
    </View>
  );
};

// ─── 12. QuizCard ────────────────────────────────────────────────────────────
export const QuizCard: React.FC<{
  question: Types.Question;
  onSelectOption: (index: number) => void;
  selectedOption?: number;
  showExplanation?: boolean;
}> = ({ question, onSelectOption, selectedOption, showExplanation = false }) => {
  const labels = ['A', 'B', 'C', 'D'];

  return (
    <GlassCard style={{ marginBottom: SPACING.md }}>
      <Text style={[TYPOGRAPHY.h3, { color: COLORS.text, marginBottom: SPACING.lg, lineHeight: 28 }]}>
        {question.questionText}
      </Text>
      {question.options.map((opt, index) => {
        const isSelected = selectedOption === index;
        const isCorrect = question.correctAnswerIndex === index;
        let borderColor = COLORS.border;
        let bgGradient: string[] = ['transparent', 'transparent'];
        let labelGradient: string[] = COLORS.gradients.dark;
        let textColor = COLORS.text;

        if (showExplanation) {
          if (isCorrect) {
            borderColor = COLORS.success;
            bgGradient = ['rgba(16,185,129,0.15)', 'rgba(16,185,129,0.05)'];
            labelGradient = COLORS.gradients.success;
            textColor = COLORS.successLight;
          } else if (isSelected) {
            borderColor = COLORS.error;
            bgGradient = ['rgba(239,68,68,0.15)', 'rgba(239,68,68,0.05)'];
            labelGradient = COLORS.gradients.error;
            textColor = COLORS.errorLight;
          }
        } else if (isSelected) {
          borderColor = COLORS.primary;
          bgGradient = ['rgba(108,99,255,0.2)', 'rgba(108,99,255,0.05)'];
          labelGradient = COLORS.gradients.primary;
        }

        return (
          <TouchableOpacity
            key={index}
            onPress={() => !showExplanation && onSelectOption(index)}
            activeOpacity={0.8}
            style={[styles.quizOption, { borderColor }]}
          >
            <LinearGradient colors={bgGradient as any} style={StyleSheet.absoluteFillObject} />
            <LinearGradient colors={labelGradient as any} style={styles.quizLabel}>
              <Text style={[TYPOGRAPHY.label, { color: COLORS.text, fontSize: 11 }]}>{labels[index]}</Text>
            </LinearGradient>
            <Text style={[TYPOGRAPHY.body, { color: textColor, flex: 1, marginLeft: SPACING.sm }]}>{opt}</Text>
            {showExplanation && isCorrect && <MaterialCommunityIcons name="check-circle" size={20} color={COLORS.success} />}
            {showExplanation && isSelected && !isCorrect && <MaterialCommunityIcons name="close-circle" size={20} color={COLORS.error} />}
          </TouchableOpacity>
        );
      })}
      {showExplanation && question.explanation && (
        <View style={styles.explanationBox}>
          <LinearGradient colors={['rgba(34,211,238,0.1)', 'rgba(108,99,255,0.05)']} style={StyleSheet.absoluteFillObject} />
          <View style={styles.explanationHeader}>
            <MaterialCommunityIcons name="lightbulb-on" size={16} color={COLORS.accent} />
            <Text style={[TYPOGRAPHY.label, { color: COLORS.accent, marginLeft: 4 }]}>Explanation</Text>
          </View>
          <Text style={[TYPOGRAPHY.caption, { color: COLORS.textSecondary, marginTop: 4, lineHeight: 18 }]}>
            {question.explanation}
          </Text>
        </View>
      )}
    </GlassCard>
  );
};

// ─── 13. AchievementBadge ────────────────────────────────────────────────────
export const AchievementBadge: React.FC<{
  achievement: Types.Achievement;
}> = ({ achievement }) => {
  const glowAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (achievement.isUnlocked) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(glowAnim, { toValue: 1, duration: 1500, useNativeDriver: true }),
          Animated.timing(glowAnim, { toValue: 0, duration: 1500, useNativeDriver: true }),
        ])
      ).start();
    }
  }, [achievement.isUnlocked]);

  return (
    <Animated.View
      style={[
        styles.badgeCard,
        !achievement.isUnlocked && { opacity: 0.35 },
        achievement.isUnlocked && {
          shadowColor: COLORS.warning,
          shadowOpacity: glowAnim,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 0 },
          elevation: 6,
        },
      ]}
    >
      <LinearGradient
        colors={achievement.isUnlocked ? ['rgba(245,158,11,0.15)', 'rgba(108,99,255,0.1)'] : ['rgba(30,42,61,0.8)', 'rgba(17,24,39,0.9)']}
        style={styles.badgeCardGradient}
      />
      <View style={styles.badgeCardBorder} />
      <LinearGradient
        colors={achievement.isUnlocked ? COLORS.gradients.goldCertificate as any : ['#334155', '#475569']}
        style={styles.badgeIconCircle}
      >
        <MaterialCommunityIcons name={achievement.iconName as any} size={28} color={COLORS.text} />
      </LinearGradient>
      <Text style={[TYPOGRAPHY.micro, { color: COLORS.text, fontWeight: '700', textAlign: 'center', marginTop: 8 }]} numberOfLines={1}>
        {achievement.title}
      </Text>
      {achievement.isUnlocked && (
        <Text style={[TYPOGRAPHY.micro, { color: COLORS.success, marginTop: 2 }]}>+{achievement.xpReward} XP</Text>
      )}
    </Animated.View>
  );
};

// ─── 14. EmptyState ──────────────────────────────────────────────────────────
export const EmptyState: React.FC<{
  title: string;
  description: string;
  iconName: string;
}> = ({ title, description, iconName }) => {
  const floatAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, { toValue: -8, duration: 1500, useNativeDriver: true }),
        Animated.timing(floatAnim, { toValue: 0, duration: 1500, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  return (
    <View style={styles.stateContainer}>
      <Animated.View style={{ transform: [{ translateY: floatAnim }] }}>
        <LinearGradient colors={['rgba(108,99,255,0.15)', 'rgba(34,211,238,0.08)']} style={styles.emptyStateIconBg}>
          <MaterialCommunityIcons name={iconName as any} size={52} color={COLORS.textMuted} />
        </LinearGradient>
      </Animated.View>
      <Text style={[TYPOGRAPHY.h2, { color: COLORS.text, marginTop: SPACING.lg, textAlign: 'center' }]}>{title}</Text>
      <Text style={[TYPOGRAPHY.body, { color: COLORS.textSecondary, textAlign: 'center', marginTop: SPACING.sm, lineHeight: 22 }]}>
        {description}
      </Text>
    </View>
  );
};

// ─── 15. ErrorState ──────────────────────────────────────────────────────────
export const ErrorState: React.FC<{
  message: string;
  onRetry: () => void;
}> = ({ message, onRetry }) => (
  <View style={styles.stateContainer}>
    <LinearGradient colors={['rgba(239,68,68,0.15)', 'rgba(239,68,68,0.05)']} style={styles.errorIconBg}>
      <MaterialCommunityIcons name="alert-circle-outline" size={48} color={COLORS.error} />
    </LinearGradient>
    <Text style={[TYPOGRAPHY.h2, { color: COLORS.text, marginTop: SPACING.lg }]}>Something went wrong</Text>
    <Text style={[TYPOGRAPHY.body, { color: COLORS.textSecondary, textAlign: 'center', marginVertical: SPACING.sm }]}>
      {message}
    </Text>
    <GradientButton title="Try Again" onPress={onRetry} icon="refresh" variant="primary" />
  </View>
);

// ─── 16. LoadingState ────────────────────────────────────────────────────────
export const LoadingState: React.FC<{ label?: string }> = ({ label = 'Loading...' }) => {
  const rotAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(0.8)).current;

  useEffect(() => {
    Animated.loop(
      Animated.timing(rotAnim, { toValue: 1, duration: 1200, useNativeDriver: true })
    ).start();
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.1, duration: 600, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 0.8, duration: 600, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  const spin = rotAnim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  return (
    <View style={[styles.stateContainer, { backgroundColor: COLORS.background }]}>
      <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
        <LinearGradient colors={COLORS.gradients.hero as any} style={styles.loadingIconBg}>
          <Animated.View style={{ transform: [{ rotate: spin }] }}>
            <MaterialCommunityIcons name="atom" size={36} color={COLORS.text} />
          </Animated.View>
        </LinearGradient>
      </Animated.View>
      <Text style={[TYPOGRAPHY.body, { color: COLORS.textSecondary, marginTop: SPACING.lg, textAlign: 'center' }]}>
        {label}
      </Text>
    </View>
  );
};

// ─── 17. SkeletonLoader ──────────────────────────────────────────────────────
export const SkeletonLoader: React.FC = () => {
  const shimmerAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.timing(shimmerAnim, { toValue: 1, duration: 1200, useNativeDriver: true })
    ).start();
  }, []);

  const translateX = shimmerAnim.interpolate({ inputRange: [0, 1], outputRange: [-width, width] });

  const SkeletonBar = ({ w, h }: { w: string; h: number }) => (
    <View style={[styles.skeletonBar, { width: w as any, height: h, overflow: 'hidden' }]}>
      <Animated.View style={[styles.shimmerOverlay, { transform: [{ translateX }] }]} />
    </View>
  );

  return (
    <View style={{ padding: SPACING.md, gap: SPACING.md }}>
      {[1, 2, 3].map(i => (
        <View key={i} style={[styles.skeletonCard]}>
          <SkeletonBar w="45%" h={16} />
          <SkeletonBar w="90%" h={12} />
          <SkeletonBar w="75%" h={12} />
          <SkeletonBar w="100%" h={6} />
        </View>
      ))}
    </View>
  );
};

// ─── 18. AppHeader ───────────────────────────────────────────────────────────
export const AppHeader: React.FC<{
  title: string;
  showBack?: boolean;
  onBack?: () => void;
  rightAction?: React.ReactNode;
}> = ({ title, showBack = false, onBack, rightAction }) => {
  return (
    <View style={styles.header}>
      <LinearGradient
        colors={['rgba(8,12,24,0.98)', 'rgba(8,12,24,0.92)']}
        style={StyleSheet.absoluteFillObject}
      />
      <View style={styles.headerBorderBottom} />
      {showBack ? (
        <TouchableOpacity onPress={onBack} style={styles.headerBackBtn} activeOpacity={0.7}>
          <MaterialCommunityIcons name="arrow-left" size={22} color={COLORS.text} />
        </TouchableOpacity>
      ) : (
        <View style={styles.headerLogoWrap}>
          <LinearGradient colors={COLORS.gradients.primary as any} style={styles.headerLogoBg}>
            <MaterialCommunityIcons name="brain" size={18} color={COLORS.text} />
          </LinearGradient>
        </View>
      )}
      <Text style={styles.headerTitle} numberOfLines={1}>{title}</Text>
      {rightAction ? rightAction : <View style={{ width: 44 }} />}
    </View>
  );
};

// ─── 19. SearchBar ───────────────────────────────────────────────────────────
export const SearchBar: React.FC<{
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
}> = ({ value, onChangeText, placeholder = 'Search courses...' }) => {
  const borderAnim = useRef(new Animated.Value(0)).current;
  const [focused, setFocused] = useState(false);

  const handleFocus = () => {
    setFocused(true);
    Animated.timing(borderAnim, { toValue: 1, duration: 200, useNativeDriver: false }).start();
  };
  const handleBlur = () => {
    setFocused(false);
    Animated.timing(borderAnim, { toValue: 0, duration: 200, useNativeDriver: false }).start();
  };

  const borderColor = borderAnim.interpolate({ inputRange: [0, 1], outputRange: [COLORS.border, COLORS.primary] });

  return (
    <Animated.View style={[styles.searchBar, { borderColor }]}>
      <MaterialCommunityIcons name="magnify" size={20} color={focused ? COLORS.primary : COLORS.textMuted} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={COLORS.textMuted}
        style={styles.searchBarInput}
        onFocus={handleFocus}
        onBlur={handleBlur}
      />
      {value.length > 0 && (
        <TouchableOpacity onPress={() => onChangeText('')}>
          <MaterialCommunityIcons name="close-circle" size={18} color={COLORS.textMuted} />
        </TouchableOpacity>
      )}
    </Animated.View>
  );
};

// ─── 20. ProgressRing ────────────────────────────────────────────────────────
export const ProgressRing: React.FC<{
  percentage: number;
  size?: number;
}> = ({ percentage, size = 60 }) => {
  return (
    <LinearGradient
      colors={COLORS.gradients.accent as any}
      style={[styles.progressRing, { width: size, height: size, borderRadius: size / 2 }]}
    >
      <View style={[styles.progressRingInner, { width: size - 6, height: size - 6, borderRadius: (size - 6) / 2 }]}>
        <Text style={{ color: COLORS.accent, fontWeight: '800', fontSize: 13 }}>{percentage}%</Text>
      </View>
    </LinearGradient>
  );
};

// ─── 21. ChartWidgets ────────────────────────────────────────────────────────
export const ChartWidgets: React.FC<{
  data: Types.DailyActivity[];
}> = ({ data }) => {
  const barAnims = useRef(data.map(() => new Animated.Value(0))).current;
  const maxVal = Math.max(...data.map(d => d.minutes), 1);

  useEffect(() => {
    const animations = data.map((item, idx) =>
      Animated.timing(barAnims[idx], {
        toValue: (item.minutes / maxVal),
        duration: 600 + idx * 100,
        useNativeDriver: false,
      })
    );
    Animated.stagger(80, animations).start();
  }, [data]);

  return (
    <GlassCard style={{ marginTop: SPACING.md }}>
      <View style={styles.chartHeader}>
        <Text style={[TYPOGRAPHY.h3, { color: COLORS.text }]}>Weekly Study Hours</Text>
        <LinearGradient colors={COLORS.gradients.accent as any} style={styles.chartBadge}>
          <Text style={[TYPOGRAPHY.micro, { color: COLORS.textInverse }]}>7-Day</Text>
        </LinearGradient>
      </View>
      <View style={styles.chartContainer}>
        {data.map((item, idx) => (
          <View key={idx} style={styles.chartCol}>
            <Text style={[TYPOGRAPHY.micro, { color: COLORS.textMuted, marginBottom: 4 }]}>
              {item.minutes > 0 ? item.minutes + 'm' : ''}
            </Text>
            <View style={styles.barWrap}>
              <Animated.View
                style={[
                  styles.chartBar,
                  {
                    height: barAnims[idx].interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
                  },
                ]}
              >
                <LinearGradient
                  colors={item.minutes > 0 ? COLORS.gradients.accent as any : [COLORS.surface, COLORS.surface]}
                  style={StyleSheet.absoluteFillObject}
                />
              </Animated.View>
            </View>
            <Text style={[TYPOGRAPHY.micro, { color: COLORS.textSecondary, marginTop: 4 }]}>{item.day}</Text>
          </View>
        ))}
      </View>
    </GlassCard>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  // GlassCard
  glassCard: {
    backgroundColor: COLORS.glassBackground,
    borderRadius: SPACING.borderRadius.lg,
    overflow: 'hidden',
    position: 'relative',
  },
  glassCardBorder: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    borderRadius: SPACING.borderRadius.lg,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    // No zIndex — purely decorative, pointerEvents="none" set on the element
  },
  glassInner: {
    padding: SPACING.md,
  },

  // GradientButton
  gradientBtn: {
    borderRadius: SPACING.borderRadius.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.lg,
  },
  gradientBtnText: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.3,
  },

  // AvatarTeacher
  avatarContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  avatarRing: {
    position: 'absolute',
    borderWidth: 2,
    borderStyle: 'solid',
  },
  avatarImage: {
    backgroundColor: COLORS.surface,
  },
  waveformContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: SPACING.md,
    height: 32,
    gap: 4,
  },
  waveBar: {
    width: 5,
    height: 28,
    borderRadius: 3,
  },

  // AITutorWidget
  chatScrollArea: {
    flex: 1,
    backgroundColor: COLORS.background,
    borderRadius: SPACING.borderRadius.lg,
  },
  chatEmptyState: {
    alignItems: 'center',
    paddingVertical: SPACING.xxl,
  },
  chatEmptyIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  aiIconSmall: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(34,211,238,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  suggestionsRow: {
    marginBottom: SPACING.sm,
    flexGrow: 0,
  },
  suggestionChip: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: SPACING.borderRadius.full,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs + 2,
    marginRight: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  suggestionText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '500',
  },
  msgRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginVertical: 3,
  },
  msgRowUser: {
    justifyContent: 'flex-end',
  },
  msgRowAI: {
    justifyContent: 'flex-start',
  },
  aiAvatarBubble: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 6,
    marginBottom: 4,
  },
  msgBubble: {
    borderRadius: SPACING.borderRadius.lg,
    overflow: 'hidden',
  },
  userBubble: {
    alignSelf: 'flex-end',
    borderBottomRightRadius: 4,
  },
  userBubbleGradient: {
    padding: SPACING.sm + 2,
    paddingHorizontal: SPACING.md,
  },
  aiBubble: {
    alignSelf: 'flex-start',
    borderBottomLeftRadius: 4,
  },
  aiBubbleInner: {
    padding: SPACING.sm + 2,
    paddingHorizontal: SPACING.md,
    backgroundColor: COLORS.surfaceElevated,
  },
  citationBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
    backgroundColor: 'rgba(34,211,238,0.1)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: SPACING.borderRadius.full,
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: 'rgba(34,211,238,0.2)',
  },
  citationText: {
    color: COLORS.accent,
    fontSize: 10,
    marginLeft: 4,
    fontWeight: '600',
  },
  typingDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.accent,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.xs,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    gap: SPACING.sm,
    marginTop: SPACING.sm,
  },
  textInputContainer: {
    flex: 1,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: SPACING.borderRadius.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    minHeight: 44,
    justifyContent: 'center',
  },
  textInput: {
    color: COLORS.text,
    fontSize: 15,
    maxHeight: 100,
  },
  sendButton: {
    marginBottom: 2,
  },
  sendButtonGradient: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // UploadWidget
  uploadCard: {
    borderRadius: SPACING.borderRadius.xl,
    overflow: 'hidden',
    backgroundColor: COLORS.glassBackground,
    padding: SPACING.lg,
    alignItems: 'center',
    position: 'relative',
    minHeight: 200,
    justifyContent: 'center',
  },
  uploadDashedBorder: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    borderRadius: SPACING.borderRadius.xl,
    borderWidth: 2,
    borderColor: COLORS.glassBorderActive,
    borderStyle: 'dashed',
  },
  uploadContent: {
    alignItems: 'center',
    width: '100%',
  },
  uploadIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadOptionsRow: {
    flexDirection: 'row',
    marginTop: SPACING.lg,
    gap: SPACING.lg,
  },
  uploadOptionBtn: {
    alignItems: 'center',
  },
  uploadOptionGradient: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadProgressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.md,
  },
  progressBarTrack: {
    height: 8,
    backgroundColor: COLORS.border,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 4,
  },

  // CourseCard
  courseCard: {
    marginBottom: SPACING.md,
    overflow: 'hidden',
  },
  courseCardAccent: {
    position: 'absolute',
    top: 0, left: 0, bottom: 0,
    width: '100%',
  },
  courseCardLeftBorder: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
    borderTopLeftRadius: SPACING.borderRadius.lg,
    borderBottomLeftRadius: SPACING.borderRadius.lg,
  },
  courseCardBody: {
    padding: SPACING.md,
    paddingLeft: SPACING.md + 8,
  },
  courseCardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  difficultyBadge: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 3,
    borderRadius: SPACING.borderRadius.full,
  },
  progressTrackThin: {
    height: 4,
    backgroundColor: COLORS.border,
    borderRadius: 2,
    overflow: 'hidden',
    marginTop: SPACING.sm,
  },
  progressFillThin: {
    height: '100%',
    borderRadius: 2,
  },

  // LessonCard
  lessonCard: {
    backgroundColor: COLORS.glassBackground,
    borderRadius: SPACING.borderRadius.md,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
  },
  lessonStatusDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lessonChevron: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // ProgressCard
  progressCard: {
    overflow: 'hidden',
  },
  progressCardContent: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACING.md,
  },
  streakRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  weeklyRing: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 3,
    borderColor: COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(34,211,238,0.05)',
  },
  progressTrackThick: {
    height: 8,
    backgroundColor: COLORS.border,
    borderRadius: 4,
    overflow: 'hidden',
    marginHorizontal: SPACING.md,
    marginBottom: SPACING.md,
  },
  progressFillThick: {
    height: '100%',
    borderRadius: 4,
    overflow: 'hidden',
  },

  // StatisticCard
  statCard: {
    width: width * 0.44,
    margin: 6,
  },
  statCardHeader: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  statIconBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // AnalyticsCard
  analyticsIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Flashcard
  flashcardWrapper: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  flashcardTouchable: {
    width: '100%',
    alignItems: 'center',
  },
  flashcardContainer: {
    width: width - SPACING.xl * 2,
    height: 340,
    position: 'relative',
  },
  flashCardSide: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    borderRadius: SPACING.borderRadius.xxl,
    padding: SPACING.xl,
    justifyContent: 'space-between',
    backfaceVisibility: 'hidden',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
  },
  flashCardBack: {},
  cardCornerBadge: {
    alignSelf: 'flex-start',
  },
  cardCornerGradient: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 4,
    borderRadius: SPACING.borderRadius.sm,
  },
  tapHintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sm2Buttons: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  sm2BtnWrong: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: COLORS.error,
    borderRadius: SPACING.borderRadius.md,
    paddingVertical: SPACING.sm,
    backgroundColor: 'rgba(239,68,68,0.08)',
  },
  sm2BtnCorrect: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: COLORS.success,
    borderRadius: SPACING.borderRadius.md,
    paddingVertical: SPACING.sm,
    backgroundColor: 'rgba(16,185,129,0.08)',
  },
  swipeHintLeft: {
    position: 'absolute',
    left: 20,
    top: '30%',
    alignItems: 'center',
    zIndex: 10,
  },
  swipeHintRight: {
    position: 'absolute',
    right: 20,
    top: '30%',
    alignItems: 'center',
    zIndex: 10,
  },
  boxIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: SPACING.lg,
  },
  boxDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginHorizontal: 3,
  },

  // QuizCard
  quizOption: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: SPACING.borderRadius.md,
    borderWidth: 1.5,
    marginVertical: 5,
    overflow: 'hidden',
    minHeight: 52,
  },
  quizLabel: {
    width: 36,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 52,
    paddingHorizontal: SPACING.sm,
  },
  explanationBox: {
    marginTop: SPACING.md,
    padding: SPACING.md,
    borderRadius: SPACING.borderRadius.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(34,211,238,0.2)',
  },
  explanationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  // AchievementBadge
  badgeCard: {
    width: width * 0.28,
    marginHorizontal: 6,
    height: 150,
    borderRadius: SPACING.borderRadius.lg,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.sm,
    position: 'relative',
  },
  badgeCardGradient: {
    ...StyleSheet.absoluteFillObject,
  },
  badgeCardBorder: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    borderRadius: SPACING.borderRadius.lg,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
  },
  badgeIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // EmptyState
  stateContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.xl,
  },
  emptyStateIconBg: {
    width: 100,
    height: 100,
    borderRadius: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorIconBg: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // LoadingState
  loadingIconBg: {
    width: 88,
    height: 88,
    borderRadius: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // SkeletonLoader
  skeletonCard: {
    backgroundColor: COLORS.glassBackground,
    borderRadius: SPACING.borderRadius.lg,
    padding: SPACING.md,
    gap: 10,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
  },
  skeletonBar: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: 6,
    overflow: 'hidden',
  },
  shimmerOverlay: {
    position: 'absolute',
    top: 0, left: 0, bottom: 0,
    width: 80,
    backgroundColor: 'rgba(255,255,255,0.07)',
  },

  // AppHeader
  header: {
    height: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.sm,
    position: 'relative',
  },
  headerBorderBottom: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: COLORS.border,
  },
  headerBackBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerLogoWrap: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerLogoBg: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: '700',
    flex: 1,
    textAlign: 'center',
    letterSpacing: -0.2,
  },

  // SearchBar
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    paddingHorizontal: SPACING.md,
    height: 50,
    borderRadius: SPACING.borderRadius.full,
    marginBottom: SPACING.md,
    borderWidth: 1.5,
    gap: SPACING.sm,
  },
  searchBarInput: {
    color: COLORS.text,
    flex: 1,
    height: '100%',
    fontSize: 15,
  },

  // ProgressRing
  progressRing: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressRingInner: {
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // ChartWidgets
  chartHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  chartBadge: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 4,
    borderRadius: SPACING.borderRadius.full,
  },
  chartContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: 130,
  },
  chartCol: {
    flex: 1,
    alignItems: 'center',
  },
  barWrap: {
    height: 90,
    width: 14,
    justifyContent: 'flex-end',
    borderRadius: 7,
    overflow: 'hidden',
    backgroundColor: COLORS.border,
  },
  chartBar: {
    width: '100%',
    borderRadius: 7,
    overflow: 'hidden',
  },

  // Flashcard extras
  tapToFlipGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(34,211,238,0.2)',
  },
});
