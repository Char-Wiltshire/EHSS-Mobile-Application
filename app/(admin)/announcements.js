// app/(admin)/announcements.js
// ============================================================
// CHANGES FROM PREVIOUS VERSION:
//   - Added pull-to-refresh via RefreshControl.
//   - Loading overlay suppressed during refresh
//     (loading && !refreshing guard).
//   - All other logic and styles preserved exactly.
// ============================================================

import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Modal,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../../src/components/theme';
import { api } from '../../src/data/api';
import { useAuth } from '../../src/auth/AuthContext';

export default function Announcements() {
  const { user } = useAuth();
  const token = user?.token;

  const [announcements, setAnnouncements] = useState([]);
  const [loading,       setLoading]       = useState(true);
  const [refreshing,    setRefreshing]    = useState(false);
  const [modalVisible,  setModalVisible]  = useState(false);
  const [deletingId,    setDeletingId]    = useState(null);
  const [formData,      setFormData]      = useState({ title: '', body: '' });

  const isAdmin = user?.role === 'admin';

  const fetchAnnouncements = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const data = await api.getAnnouncements(token);
      setAnnouncements(data);
    } catch (error) {
      console.error('[Announcements] Error fetching data:', error);
      Alert.alert('Error', 'Could not load announcements');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token]);

  useEffect(() => { fetchAnnouncements(); }, [fetchAnnouncements]);

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    fetchAnnouncements({ silent: true });
  }, [fetchAnnouncements]);

  // ── Create ────────────────────────────────────────────────

  const openCreateModal = () => {
    setFormData({ title: '', body: '' });
    setModalVisible(true);
  };

  const handleCreate = async () => {
    if (!formData.title.trim() || !formData.body.trim()) {
      Alert.alert('Missing Fields', 'Please fill in both title and message.');
      return;
    }
    try {
      await api.createAnnouncement(
        { title: formData.title.trim(), body: formData.body.trim(), createdBy: user.id },
        token
      );
      Alert.alert('Success', 'Announcement posted successfully.');
      setModalVisible(false);
      fetchAnnouncements({ silent: true });
    } catch (error) {
      console.error('[Announcements] Error creating announcement:', error);
      Alert.alert('Error', 'Could not post announcement.');
    }
  };

  // ── Delete ────────────────────────────────────────────────

  const handleDelete = (announcement) => {
    Alert.alert(
      'Delete Announcement',
      `Delete "${announcement.title}"?\n\nThis cannot be undone and will be removed for all users.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => confirmDelete(announcement.id) },
      ]
    );
  };

  const confirmDelete = async (announcementId) => {
    setDeletingId(announcementId);
    try {
      await api.deleteAnnouncement(announcementId, token);
      setAnnouncements((prev) => prev.filter((a) => a.id !== announcementId));
    } catch (error) {
      console.error('[Announcements] Error deleting announcement:', error);
      Alert.alert('Error', 'Could not delete announcement. Please try again.');
      fetchAnnouncements({ silent: true });
    } finally {
      setDeletingId(null);
    }
  };

  // ── Helpers ───────────────────────────────────────────────

  const getTimeAgo = (timestamp) => {
    const now       = new Date();
    const then      = new Date(timestamp);
    const diffMs    = now - then;
    const diffMins  = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays  = Math.floor(diffMs / 86400000);
    if (diffMins < 1)   return 'Just now';
    if (diffMins < 60)  return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7)   return `${diffDays}d ago`;
    return then.toLocaleDateString();
  };

  // ── Loading ───────────────────────────────────────────────

  if (loading && !refreshing) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Announcements</Text>
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text style={styles.loadingText}>Loading announcements...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Announcements</Text>
        <Text style={styles.headerSub}>{announcements.length} Total</Text>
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
        {announcements.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="megaphone-outline" size={80} color={theme.colors.textMuted} />
            <Text style={styles.emptyTitle}>No Announcements</Text>
            <Text style={styles.emptyText}>
              {isAdmin
                ? 'Create announcements to notify all users'
                : 'No announcements from the admin team yet'}
            </Text>
          </View>
        ) : (
          announcements.map((announcement) => (
            <View key={announcement.id} style={styles.announcementCard}>
              <View style={styles.announcementIcon}>
                <Ionicons name="megaphone" size={24} color={theme.colors.red} />
              </View>
              <View style={styles.announcementContent}>
                <View style={styles.announcementTitleRow}>
                  <Text style={styles.announcementTitle} numberOfLines={1}>
                    {announcement.title}
                  </Text>
                  {isAdmin && (
                    deletingId === announcement.id ? (
                      <ActivityIndicator size="small" color={theme.colors.red} />
                    ) : (
                      <TouchableOpacity
                        onPress={() => handleDelete(announcement)}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        style={styles.deleteButton}
                      >
                        <Ionicons name="trash-outline" size={18} color={theme.colors.red} />
                      </TouchableOpacity>
                    )
                  )}
                </View>
                <Text style={styles.announcementBody}>{announcement.body}</Text>
                <View style={styles.announcementMeta}>
                  <View style={styles.announcementMetaItem}>
                    <Ionicons name="time-outline" size={14} color={theme.colors.textMuted} />
                    <Text style={styles.announcementMetaText}>{getTimeAgo(announcement.created_at)}</Text>
                  </View>
                </View>
              </View>
            </View>
          ))
        )}
        <View style={{ height: theme.spacing.xl }} />
      </ScrollView>

      {isAdmin && (
        <TouchableOpacity style={styles.fab} onPress={openCreateModal}>
          <Ionicons name="add" size={28} color={theme.colors.white} />
        </TouchableOpacity>
      )}

      <Modal visible={modalVisible} animationType="slide" onRequestClose={() => setModalVisible(false)}>
        <SafeAreaView style={styles.modalSafe}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setModalVisible(false)}>
              <Ionicons name="close" size={28} color={theme.colors.white} />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>New Announcement</Text>
            <TouchableOpacity onPress={handleCreate}>
              <Text style={styles.saveButton}>Post</Text>
            </TouchableOpacity>
          </View>
          <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
            <View style={styles.formGroup}>
              <Text style={styles.label}>Title *</Text>
              <TextInput
                style={styles.input}
                placeholder="Announcement title..."
                placeholderTextColor={theme.colors.textMuted}
                value={formData.title}
                onChangeText={(text) => setFormData({ ...formData, title: text })}
              />
            </View>
            <View style={styles.formGroup}>
              <Text style={styles.label}>Message *</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Write your announcement message here..."
                placeholderTextColor={theme.colors.textMuted}
                value={formData.body}
                onChangeText={(text) => setFormData({ ...formData, body: text })}
                multiline
                numberOfLines={8}
                textAlignVertical="top"
              />
            </View>
            <View style={styles.infoBox}>
              <Ionicons name="information-circle" size={20} color={theme.colors.primary} />
              <Text style={styles.infoText}>This announcement will be visible to all app users</Text>
            </View>
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe:                   { flex: 1, backgroundColor: theme.colors.background },
  header:                 { backgroundColor: theme.colors.primary, paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.lg, paddingBottom: theme.spacing.md },
  headerTitle:            { fontSize: theme.fontSize.heading, fontWeight: '700', color: theme.colors.white },
  headerSub:              { fontSize: theme.fontSize.small, color: '#B5D4F4', marginTop: 2 },
  body:                   { flex: 1, padding: theme.spacing.md },
  loadingContainer:       { flex: 1, alignItems: 'center', justifyContent: 'center', gap: theme.spacing.md },
  loadingText:            { fontSize: theme.fontSize.body, color: theme.colors.textMuted },
  emptyContainer:         { alignItems: 'center', justifyContent: 'center', padding: theme.spacing.xl, marginTop: 60 },
  emptyTitle:             { fontSize: theme.fontSize.title, fontWeight: '700', color: theme.colors.textDark, marginTop: theme.spacing.md, marginBottom: theme.spacing.xs },
  emptyText:              { fontSize: theme.fontSize.body, color: theme.colors.textMuted, textAlign: 'center' },
  announcementCard:       { backgroundColor: theme.colors.white, borderRadius: theme.radius.md, padding: theme.spacing.md, flexDirection: 'row', gap: theme.spacing.md, marginBottom: theme.spacing.sm, borderWidth: 0.5, borderColor: theme.colors.border, borderLeftWidth: 4, borderLeftColor: theme.colors.red },
  announcementIcon:       { width: 48, height: 48, borderRadius: theme.radius.sm, backgroundColor: theme.colors.red + '20', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  announcementContent:    { flex: 1 },
  announcementTitleRow:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: theme.spacing.xs, gap: theme.spacing.sm },
  announcementTitle:      { fontSize: theme.fontSize.subtitle, fontWeight: '700', color: theme.colors.textDark, flex: 1 },
  deleteButton:           { padding: 4, flexShrink: 0 },
  announcementBody:       { fontSize: theme.fontSize.body, color: theme.colors.textDark, lineHeight: 20, marginBottom: theme.spacing.sm },
  announcementMeta:       { flexDirection: 'row', gap: theme.spacing.md },
  announcementMetaItem:   { flexDirection: 'row', alignItems: 'center', gap: 4 },
  announcementMetaText:   { fontSize: theme.fontSize.small, color: theme.colors.textMuted },
  fab:                    { position: 'absolute', bottom: theme.spacing.lg, right: theme.spacing.lg, width: 56, height: 56, borderRadius: 28, backgroundColor: theme.colors.red, alignItems: 'center', justifyContent: 'center', elevation: 4, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.25, shadowRadius: 4 },
  modalSafe:              { flex: 1, backgroundColor: theme.colors.background },
  modalHeader:            { backgroundColor: theme.colors.primary, paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.lg, paddingBottom: theme.spacing.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  modalTitle:             { fontSize: theme.fontSize.subtitle, fontWeight: '700', color: theme.colors.white },
  saveButton:             { fontSize: theme.fontSize.body, fontWeight: '700', color: theme.colors.white },
  modalBody:              { flex: 1, padding: theme.spacing.md },
  formGroup:              { marginBottom: theme.spacing.md },
  label:                  { fontSize: theme.fontSize.body, fontWeight: '600', color: theme.colors.textDark, marginBottom: theme.spacing.xs },
  input:                  { backgroundColor: theme.colors.white, borderRadius: theme.radius.sm, borderWidth: 1, borderColor: theme.colors.border, paddingHorizontal: theme.spacing.md, paddingVertical: theme.spacing.sm + 4, fontSize: theme.fontSize.body, color: theme.colors.textDark },
  textArea:               { minHeight: 150, paddingTop: theme.spacing.md },
  infoBox:                { flexDirection: 'row', alignItems: 'flex-start', gap: theme.spacing.sm, backgroundColor: theme.colors.lightBlue, padding: theme.spacing.md, borderRadius: theme.radius.md, marginTop: theme.spacing.md },
  infoText:               { flex: 1, fontSize: theme.fontSize.small, color: theme.colors.primary, lineHeight: 18 },
});
