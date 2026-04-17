import React, {useEffect, useState} from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../../components/theme';
import { api } from '../../data/api';

export default function InboxScreen({route}) {
  const user = route.params?.user;
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedMessage, setSelectedMessage] = useState(null);

  useEffect(() => {
    fetchMessages();
  }, []);

  const fetchMessages = async () => {
    try {
      const submissions = await api.getSubmissions(user.token);
      const mySubmissions = submissions.filter((s) => s.person_id === user.id);

      const generatedMessages = mySubmissions.map((submission) => ({
        id: submission.id,
        type: submission.status,
        title: getMessageTitle(submission.status, submission),
        body: getMessageBody(submission.status, submission),
        timestamp: submission.reviewed_at || submission.submitted_at || submission.created_at,
        read: false,
        orientation: submission.orientations?.name,
      }));

      generatedMessages.sort((a, b) => new Date (b.timestamp) - new Date(a.timestamp));

      setMessages(generatedMessages);
    } catch (error) {
      console.error('Error fetching messages:', error);
      Alert.alert('Error', 'Could not load messages');
    } finally {
      setLoading(false);
    }
  };

  const getMessageTitle = (status, submission) => {
    switch (status) {
      case 'approved':
        return 'Orientation Approved!';
      case 'pending':
        return 'Submission Under Review';
      case 'rejected':
        return 'Submission Needs Revision';
      default:
        return 'New Message';
    }
  };

  const getMessageBody = (status, submission) => {
    const orientationName = submission.orientations?.name || 'Orientation';
    switch (status) {
      case 'approved':
        return `Congratulations! Your ${orientationName} has been approved. Your QR Code is now available in "My QR" tab.`;
      case 'pending':
        return `Your ${orientationName} submission is being reviewed by the admin team. You will be notified once it's approved.`;
      case 'rejected':
        return `Your ${orientationName} submission needs revision. Please review the orientation materials and resubmit.`;
      default:
        return 'You have a new message.';
    }
  };

  const getMessageIcon = (type) => {
    switch(type) {
      case 'approved':
        return { name: 'checkmark-circle', color: theme.colors.green };
      case 'pending':
        return { name: 'time', color: '#E4A000'};
      case 'rejected':
        return { name: 'close-circle', color: theme.colors.red };
      default:
        return { name: 'mail', color: theme.colors.primary }; 
    } 
  };

  const handleMessagePress = (message) => {
    setSelectedMessage(message);

    setMessages((prev) =>
      prev.map((m) => (m.id === message.id? {...m, read: true } : m))
    );
  };

  const closeMessage = () => {
    setSelectedMessage(null);
  };

  const unreadCount=messages.filter((m) => !m.read).length;

  if (loading) {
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
              <TouchableOpacity
                style={styles.actionButton}
                onPress={() => {
                  closeMessage();
                  // Navigate to My QR tab (you'll need to add navigation prop)
                  // navigation.navigate('My QR');
                }}
              >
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
 
      <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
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
                  <Text style={[styles.messageTitle, !message.read && styles.messageUnread]}>
                    {message.title}
                  </Text>
                  <Text style={styles.messageBody} numberOfLines={2}>
                    {message.body}
                  </Text>
                  <Text style={styles.messageTime}>
                    {new Date(message.timestamp).toLocaleDateString()}
                  </Text>
                </View>
 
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
  safe: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  header: {
    backgroundColor: theme.colors.primary,
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.lg,
    paddingBottom: theme.spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  headerTitle: {
    fontSize: theme.fontSize.heading,
    fontWeight: '700',
    color: theme.colors.white,
    flex: 1,
  },
  backButton: {
    padding: 4,
  },
  unreadBadge: {
    backgroundColor: theme.colors.red,
    borderRadius: 12,
    minWidth: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  unreadText: {
    color: theme.colors.white,
    fontSize: theme.fontSize.small,
    fontWeight: '700',
  },
  body: {
    flex: 1,
    padding: theme.spacing.md,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.md,
  },
  loadingText: {
    fontSize: theme.fontSize.body,
    color: theme.colors.textMuted,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: theme.spacing.xl,
    marginTop: 60,
  },
  emptyTitle: {
    fontSize: theme.fontSize.title,
    fontWeight: '700',
    color: theme.colors.textDark,
    marginTop: theme.spacing.md,
    marginBottom: theme.spacing.xs,
  },
  emptyText: {
    fontSize: theme.fontSize.body,
    color: theme.colors.textMuted,
    textAlign: 'center',
    lineHeight: 22,
  },
  messageCard: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    marginBottom: theme.spacing.sm,
    borderWidth: 0.5,
    borderColor: theme.colors.border,
  },
  
})