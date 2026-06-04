// ============================================================
// app/(visitor)/inbox.js
// Visitor "Inbox" tab — derived feed of submission status
// messages (approved/pending/rejected). Tapping an approved
// message jumps to the My QR tab.
// ============================================================

import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../../src/components/theme';
import { api } from '../../src/data/api';
import { useAuth } from '../../src/auth/AuthContext';

export default function InboxScreen() {
  const { user } = useAuth();
  const router = useRouter();

  const [messages,        setMessages]        = useState([]);
  const [loading,         setLoading]         = useState(true);
  const [refreshing,      setRefreshing]      = useState(false);
  const [selectedMessage, setSelectedMessage] = useState(null);

  const personId = user?.person_id;
  const token    = user?.token;

  const fetchMessages = useCallback(async ({ silent = false } = {}) => {
    if (!personId) {
      setLoading(false);
      return;
    }
    if (!silent) setLoading(true);
    try {
      const submissions = await api.getSubmissions(token);
      const mySubmissions = submissions.filter((s) => s.person_id === personId);
      const generatedMessages = mySubmissions.map((submission) => ({
        id:          submission.id,
        type:        submission.status,
        title:       getMessageTitle(submission.status),
        body:        getMessageBody(submission.status, submission),
        timestamp:   submission.reviewed_at || submission.submitted_at || submission.created_at,
        read:        false,
        orientation: submission.orientations?.name,
      }));
      generatedMessages.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
      setMessages(generatedMessages);
    } catch (error) {
      console.error('Error fetching messages:', error);
      Alert.alert('Error', 'Could not load messages');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [personId, token]);

  useEffect(() => { fetchMessages(); }, [fetchMessages]);

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    fetchMessages({ silent: true });
  }, [fetchMessages]);

  const getMessageTitle = (status) => {
    switch (status) {
      case 'approved': return 'Orientation Approved';
      case 'pending':  return 'Submission Under Review';
      case 'rejected': return 'Submission Needs Revision';
      default:         return 'New Message';
    }
  };

  const getMessageBody = (status, submission) => {
    const orientationName = submission.orientations?.name || 'Orientation';
    switch (status) {
      case 'approved':
        return `Congratulations! Your ${orientationName} has been approved. Your QR Code is now available in the "My QR" tab.`;
      case 'pending':
        return `Your ${orientationName} submission is being reviewed by the admin team. You will be notified once it's approved.`;
      case 'rejected':
        return `Your ${orientationName} submission needs revision. Please review the orientation materials and resubmit.`;
      default:
        return 'You have a new message.';
    }
  };

  const getMessageIcon = (type) => {
    switch (type) {
      case 'approved': return { name: 'checkmark-circle', color: theme.colors.green };
      case 'pending':  return { name: 'time',             color: '#E4A000' };
      case 'rejected': return { name: 'close-circle',     color: theme.colors.red };
      default:         return { name: 'mail',             color: theme.colors.primary };
    }
  };

  const handleMessagePress = (message) => {
    setSelectedMessage(message);
    setMessages((prev) =>
      prev.map((m) => (m.id === message.id ? { ...m, read: true } : m))
    );
  };

  const closeMessage = () => setSelectedMessage(null);

  const handleViewQR = () => {
    closeMessage();
    router.push('/(visitor)/');
  };

  const unreadCount = messages.filter((m) => !m.read).length;

  if (loading && !refreshing) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Inbox</Text>
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text style={styles.loadingText}>Loading messages...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (selectedMessage) {
    const icon = getMessageIcon(selectedMessage.type);
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <TouchableOpacity onPress={closeMessage} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color={theme.colors.white} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Message</Text>
        </View>
        <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
          <View style={styles.messageDetailCard}>
            <View style={[styles.messageDetailIcon, { backgroundColor: icon.color + '20' }]}>
              <Ionicons name={icon.name} size={48} color={icon.color} />
            </View>
            <Text style={styles.messageDetailTitle}>{selectedMessage.title}</Text>
            <Text style={styles.messageDetailTime}>
              {new Date(selectedMessage.timestamp).toLocaleString()}
            </Text>
            <View style={styles.divider} />
            <Text style={styles.messageDetailBody}>{selectedMessage.body}</Text>
            {selectedMessage.orientation && (
              <View style={styles.orientationBadge}>
                <Ionicons name="school" size={16} color={theme.colors.primary} />
                <Text style={styles.orientationText}>{selectedMessage.orientation}</Text>
              </View>
            )}
            {selectedMessage.type === 'approved' && (
              <TouchableOpacity style={styles.actionButton} onPress={handleViewQR}>
                <Ionicons name="qr-code" size={20} color={theme.colors.white} />
                <Text style={styles.actionButtonText}>View My QR Code</Text>
              </TouchableOpacity>
            )}
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Inbox</Text>
        {unreadCount > 0 && (
          <View style={styles.unreadBadge}>
            <Text style={styles.unreadText}>{unreadCount}</Text>
          </View>
        )}
      </View>
      <ScrollView
        style={styles.body}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={theme.colors.primary}
          />
        }
      >
        {messages.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="mail-outline" size={80} color={theme.colors.textMuted} />
            <Text style={styles.emptyTitle}>No Messages</Text>
            <Text style={styles.emptyText}>
              You'll receive notifications here about your orientation submissions.
            </Text>
          </View>
        ) : (
          messages.map((message) => {
            const icon = getMessageIcon(message.type);
            return (
              <TouchableOpacity
                key={message.id}
                style={[styles.messageCard, !message.read && styles.messageCardUnread]}
                onPress={() => handleMessagePress(message)}
              >
                <View style={[styles.messageIcon, { backgroundColor: icon.color + '20' }]}>
                  <Ionicons name={icon.name} size={24} color={icon.color} />
                </View>
                <View style={styles.messageInfo}>
                  <Text style={[styles.messageTitle, !message.read && styles.messageTitleUnread]}>
                    {message.title}
                  </Text>
                  <Text style={styles.messageBody} numberOfLines={2}>{message.body}</Text>
                  <Text style={styles.messageTime}>
                    {new Date(message.timestamp).toLocaleDateString()}
                  </Text>
                </View>
                {!message.read && <View style={styles.unreadDot} />}
                <Ionicons name="chevron-forward" size={20} color={theme.colors.textMuted} />
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe:                { flex: 1, backgroundColor: theme.colors.background },
  header:              { backgroundColor: theme.colors.primary, paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.lg, paddingBottom: theme.spacing.md, flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md },
  headerTitle:         { fontSize: theme.fontSize.heading, fontWeight: '700', color: theme.colors.white, flex: 1 },
  backButton:          { padding: 4 },
  unreadBadge:         { backgroundColor: theme.colors.red, borderRadius: 12, minWidth: 24, height: 24, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  unreadText:          { color: theme.colors.white, fontSize: theme.fontSize.small, fontWeight: '700' },
  body:                { flex: 1, padding: theme.spacing.md },
  loadingContainer:    { flex: 1, alignItems: 'center', justifyContent: 'center', gap: theme.spacing.md },
  loadingText:         { fontSize: theme.fontSize.body, color: theme.colors.textMuted },
  emptyContainer:      { alignItems: 'center', justifyContent: 'center', padding: theme.spacing.xl, marginTop: 60 },
  emptyTitle:          { fontSize: theme.fontSize.title, fontWeight: '700', color: theme.colors.textDark, marginTop: theme.spacing.md, marginBottom: theme.spacing.xs },
  emptyText:           { fontSize: theme.fontSize.body, color: theme.colors.textMuted, textAlign: 'center', lineHeight: 22 },
  messageCard:         { backgroundColor: theme.colors.white, borderRadius: theme.radius.md, padding: theme.spacing.md, flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, marginBottom: theme.spacing.sm, borderWidth: 0.5, borderColor: theme.colors.border },
  messageCardUnread:   { borderLeftWidth: 4, borderLeftColor: theme.colors.primary },
  messageIcon:         { width: 48, height: 48, borderRadius: theme.radius.sm, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  messageInfo:         { flex: 1 },
  messageTitle:        { fontSize: theme.fontSize.body, fontWeight: '600', color: theme.colors.textDark, marginBottom: 4 },
  messageTitleUnread:  { fontWeight: '700' },
  messageBody:         { fontSize: theme.fontSize.small, color: theme.colors.textMuted, lineHeight: 18, marginBottom: 4 },
  messageTime:         { fontSize: theme.fontSize.small, color: theme.colors.textMuted },
  unreadDot:           { width: 8, height: 8, borderRadius: 4, backgroundColor: theme.colors.primary, flexShrink: 0 },
  messageDetailCard:   { backgroundColor: theme.colors.white, borderRadius: theme.radius.lg, padding: theme.spacing.lg, margin: theme.spacing.xs, alignItems: 'center', borderWidth: 0.5, borderColor: theme.colors.border },
  messageDetailIcon:   { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center', marginBottom: theme.spacing.md },
  messageDetailTitle:  { fontSize: theme.fontSize.title, fontWeight: '700', color: theme.colors.textDark, textAlign: 'center', marginBottom: theme.spacing.xs },
  messageDetailTime:   { fontSize: theme.fontSize.small, color: theme.colors.textMuted, marginBottom: theme.spacing.md },
  divider:             { height: 1, backgroundColor: theme.colors.border, alignSelf: 'stretch', marginVertical: theme.spacing.md },
  messageDetailBody:   { fontSize: theme.fontSize.body, color: theme.colors.textDark, lineHeight: 22, textAlign: 'center', marginBottom: theme.spacing.lg },
  orientationBadge:    { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm, backgroundColor: theme.colors.lightBlue, paddingHorizontal: theme.spacing.md, paddingVertical: theme.spacing.sm, borderRadius: theme.radius.md, marginBottom: theme.spacing.lg },
  orientationText:     { fontSize: theme.fontSize.body, fontWeight: '600', color: theme.colors.primary },
  actionButton:        { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm, backgroundColor: theme.colors.primary, paddingHorizontal: theme.spacing.lg, paddingVertical: theme.spacing.md, borderRadius: theme.radius.md, alignSelf: 'stretch', justifyContent: 'center' },
  actionButtonText:    { fontSize: theme.fontSize.body, fontWeight: '700', color: theme.colors.white },
});
