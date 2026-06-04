// app/(admin)/batches.js

import React, { useEffect, useState } from 'react';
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
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../../src/theme';
import { api } from '../../src/data/api';
import { useAuth } from '../../src/auth/AuthContext';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function Batches() {
  const { user } = useAuth();
  const token = user?.token;

  const [batches, setBatches] = useState([]);
  const [orientations, setOrientations] = useState([]);
  const [people, setPeople] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [attendeesModalVisible, setAttendeesModalVisible] = useState(false);
  const [selectedBatch, setSelectedBatch] = useState(null);
  const [batchAttendees, setBatchAttendees] = useState([]);

  // Form state
  const [formData, setFormData] = useState({
    orientationId: '',
    name: '',
    date: new Date().toISOString().split('T')[0],
    attendeeIds: [],
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [batchesData, orientationsData, peopleData] = await Promise.all([
        api.getBatches(token),
        api.getOrientation(token),
        api.getPeople(token),
      ]);

      setBatches(batchesData);
      setOrientations(orientationsData);
      setPeople(peopleData);
    } catch (error) {
      console.error('[Batches] Error fetching data:', error);
      Alert.alert('Error', 'Could not load batches');
    } finally {
      setLoading(false);
    }
  };

  const openAddModal = () => {
    setFormData({
      orientationId: orientations.length > 0 ? orientations[0].id : '',
      name: '',
      date: new Date().toISOString().split('T')[0],
      attendeeIds: [],
    });
    setModalVisible(true);
  };

  const handleCreateBatch = async () => {
    if (!formData.orientationId || !formData.name || !formData.date) {
      Alert.alert('Missing Fields', 'Please fill in all required fields');
      return;
    }

    try {
      await api.createBatch(
        {
          orientationId: formData.orientationId,
          name: formData.name,
          date: formData.date,
          authorizedBy: user?.id,
          attendeeIds: formData.attendeeIds,
        },
        token
      );

      Alert.alert('Success', 'Batch created successfully');
      setModalVisible(false);
      fetchData();
    } catch (error) {
      console.error('[Batches] Error creating batch:', error);
      Alert.alert('Error', 'Could not create batch');
    }
  };

  const viewAttendees = async (batch) => {
    setSelectedBatch(batch);
    try {
      const attendees = await api.getBatchAttendees(batch.id, token);
      setBatchAttendees(attendees);
      setAttendeesModalVisible(true);
    } catch (error) {
      console.error('[Batches] Error fetching attendees:', error);
      Alert.alert('Error', 'Could not load attendees');
    }
  };

  const toggleAttendee = (personId) => {
    setFormData((prev) => ({
      ...prev,
      attendeeIds: prev.attendeeIds.includes(personId)
        ? prev.attendeeIds.filter((id) => id !== personId)
        : [...prev.attendeeIds, personId],
    }));
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Batches</Text>
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text style={styles.loadingText}>Loading batches...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Batches</Text>
        <Text style={styles.headerSub}>{batches.length} Training Batches</Text>
      </View>

      <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
        {batches.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="documents-outline" size={80} color={theme.colors.textMuted} />
            <Text style={styles.emptyTitle}>No Batches Yet</Text>
            <Text style={styles.emptyText}>
              Create batches to group people for orientation sessions
            </Text>
          </View>
        ) : (
          batches.map((batch) => (
            <View key={batch.id} style={styles.batchCard}>
              <View style={styles.batchHeader}>
                <View style={styles.batchIcon}>
                  <Ionicons name="people" size={24} color={theme.colors.primary} />
                </View>
                <View style={styles.batchInfo}>
                  <Text style={styles.batchName}>{batch.name}</Text>
                  <Text style={styles.batchOrientation}>
                    {batch.orientations?.name || 'N/A'}
                  </Text>
                </View>
              </View>

              <View style={styles.batchMeta}>
                <View style={styles.batchMetaItem}>
                  <Ionicons name="calendar" size={16} color={theme.colors.textMuted} />
                  <Text style={styles.batchMetaText}>
                    {new Date(batch.date).toLocaleDateString()}
                  </Text>
                </View>

                <TouchableOpacity
                  style={styles.viewAttendeesButton}
                  onPress={() => viewAttendees(batch)}
                >
                  <Ionicons name="people-outline" size={16} color={theme.colors.primary} />
                  <Text style={styles.viewAttendeesText}>View Attendees</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
      </ScrollView>

      {/* Add Button */}
      <TouchableOpacity style={styles.fab} onPress={openAddModal}>
        <Ionicons name="add" size={28} color={theme.colors.white} />
      </TouchableOpacity>

      {/* Create Batch Modal */}
      <Modal visible={modalVisible} animationType="slide" onRequestClose={() => setModalVisible(false)}>
        <SafeAreaView style={styles.modalSafe}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setModalVisible(false)}>
              <Ionicons name="close" size={28} color={theme.colors.white} />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Create Batch</Text>
            <TouchableOpacity onPress={handleCreateBatch}>
              <Text style={styles.saveButton}>Create</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
            <View style={styles.formGroup}>
              <Text style={styles.label}>Batch Name *</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g., Q1 2024 Visitor Group"
                placeholderTextColor={theme.colors.textMuted}
                value={formData.name}
                onChangeText={(text) => setFormData({ ...formData, name: text })}
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Orientation *</Text>
              <View style={styles.pickerContainer}>
                {orientations.map((orientation) => (
                  <TouchableOpacity
                    key={orientation.id}
                    style={[
                      styles.pickerOption,
                      formData.orientationId === orientation.id && styles.pickerOptionActive,
                    ]}
                    onPress={() => setFormData({ ...formData, orientationId: orientation.id })}
                  >
                    <Text
                      style={[
                        styles.pickerOptionText,
                        formData.orientationId === orientation.id &&
                          styles.pickerOptionTextActive,
                      ]}
                    >
                      {orientation.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Date *</Text>
              <TextInput
                style={styles.input}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={theme.colors.textMuted}
                value={formData.date}
                onChangeText={(text) => setFormData({ ...formData, date: text })}
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>
                Attendees ({formData.attendeeIds.length} selected)
              </Text>
              <View style={styles.attendeesList}>
                {people.map((person) => (
                  <TouchableOpacity
                    key={person.id}
                    style={[
                      styles.attendeeOption,
                      formData.attendeeIds.includes(person.id) &&
                        styles.attendeeOptionActive,
                    ]}
                    onPress={() => toggleAttendee(person.id)}
                  >
                    <View style={styles.attendeeInfo}>
                      <Text style={styles.attendeeName}>{person.name}</Text>
                      <Text style={styles.attendeeType}>{person.type}</Text>
                    </View>
                    {formData.attendeeIds.includes(person.id) && (
                      <Ionicons
                        name="checkmark-circle"
                        size={24}
                        color={theme.colors.green}
                      />
                    )}
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* View Attendees Modal */}
      <Modal
        visible={attendeesModalVisible}
        animationType="slide"
        onRequestClose={() => setAttendeesModalVisible(false)}
      >
        <SafeAreaView style={styles.modalSafe}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setAttendeesModalVisible(false)}>
              <Ionicons name="close" size={28} color={theme.colors.white} />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Batch Attendees</Text>
            <View style={{ width: 28 }} />
          </View>

          <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
            {selectedBatch && (
              <View style={styles.batchInfoCard}>
                <Text style={styles.batchInfoName}>{selectedBatch.name}</Text>
                <Text style={styles.batchInfoOrientation}>
                  {selectedBatch.orientations?.name}
                </Text>
                <Text style={styles.batchInfoDate}>
                  {new Date(selectedBatch.date).toLocaleDateString()}
                </Text>
              </View>
            )}

            {batchAttendees.length === 0 ? (
              <View style={styles.emptyContainer}>
                <Ionicons name="people-outline" size={60} color={theme.colors.textMuted} />
                <Text style={styles.emptyTitle}>No Attendees</Text>
                <Text style={styles.emptyText}>
                  No one has been assigned to this batch yet
                </Text>
              </View>
            ) : (
              batchAttendees.map((attendee) => (
                <View key={attendee.id} style={styles.attendeeCard}>
                  <View style={styles.attendeeAvatar}>
                    <Text style={styles.attendeeAvatarText}>
                      {attendee.people?.name
                        .split(' ')
                        .map((n) => n[0])
                        .join('')
                        .toUpperCase()
                        .slice(0, 2)}
                    </Text>
                  </View>
                  <View style={styles.attendeeDetails}>
                    <Text style={styles.attendeeCardName}>
                      {attendee.people?.name}
                    </Text>
                    <Text style={styles.attendeeCardEmail}>
                      {attendee.people?.email}
                    </Text>
                    <Text style={styles.attendeeCardId}>
                      ID: {attendee.people?.id_number || 'N/A'}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.attendeeTypeBadge,
                      {
                        backgroundColor:
                          attendee.people?.type === 'employee'
                            ? theme.colors.primary + '20'
                            : theme.colors.green + '20',
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.attendeeTypeBadgeText,
                        {
                          color:
                            attendee.people?.type === 'employee'
                              ? theme.colors.primary
                              : theme.colors.green,
                        },
                      ]}
                    >
                      {attendee.people?.type}
                    </Text>
                  </View>
                </View>
              ))
            )}
          </ScrollView>
        </SafeAreaView>
      </Modal>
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
  },
  headerTitle: {
    fontSize: theme.fontSize.heading,
    fontWeight: '700',
    color: theme.colors.white,
  },
  headerSub: {
    fontSize: theme.fontSize.small,
    color: theme.colors.headerSub,
    marginTop: 2,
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
  batchCard: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.sm,
    borderWidth: 0.5,
    borderColor: theme.colors.border,
  },
  batchHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    marginBottom: theme.spacing.md,
  },
  batchIcon: {
    width: 48,
    height: 48,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  batchInfo: {
    flex: 1,
  },
  batchName: {
    fontSize: theme.fontSize.subtitle,
    fontWeight: '700',
    color: theme.colors.textDark,
    marginBottom: 2,
  },
  batchOrientation: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
  },
  batchMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  batchMetaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  batchMetaText: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
  },
  viewAttendeesButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 6,
    backgroundColor: theme.colors.lightBlue,
    borderRadius: theme.radius.sm,
  },
  viewAttendeesText: {
    fontSize: theme.fontSize.small,
    fontWeight: '600',
    color: theme.colors.primary,
  },
  fab: {
    position: 'absolute',
    bottom: theme.spacing.lg,
    right: theme.spacing.lg,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: theme.colors.red,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  modalSafe: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  modalHeader: {
    backgroundColor: theme.colors.primary,
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.lg,
    paddingBottom: theme.spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {
    fontSize: theme.fontSize.subtitle,
    fontWeight: '700',
    color: theme.colors.white,
  },
  saveButton: {
    fontSize: theme.fontSize.body,
    fontWeight: '700',
    color: theme.colors.white,
  },
  modalBody: {
    flex: 1,
    padding: theme.spacing.md,
  },
  formGroup: {
    marginBottom: theme.spacing.md,
  },
  label: {
    fontSize: theme.fontSize.body,
    fontWeight: '600',
    color: theme.colors.textDark,
    marginBottom: theme.spacing.xs,
  },
  input: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm + 4,
    fontSize: theme.fontSize.body,
    color: theme.colors.textDark,
  },
  pickerContainer: {
    gap: theme.spacing.sm,
  },
  pickerOption: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.md,
  },
  pickerOptionActive: {
    backgroundColor: theme.colors.lightBlue,
    borderColor: theme.colors.primary,
  },
  pickerOptionText: {
    fontSize: theme.fontSize.body,
    color: theme.colors.textMuted,
  },
  pickerOptionTextActive: {
    fontWeight: '600',
    color: theme.colors.primary,
  },
  attendeesList: {
    gap: theme.spacing.sm,
  },
  attendeeOption: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  attendeeOptionActive: {
    borderColor: theme.colors.green,
    backgroundColor: theme.colors.green + '10',
  },
  attendeeInfo: {
    flex: 1,
  },
  attendeeName: {
    fontSize: theme.fontSize.body,
    fontWeight: '600',
    color: theme.colors.textDark,
    marginBottom: 2,
  },
  attendeeType: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
    textTransform: 'capitalize',
  },
  batchInfoCard: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.radius.md,
    padding: theme.spacing.lg,
    marginBottom: theme.spacing.md,
    borderWidth: 0.5,
    borderColor: theme.colors.border,
    alignItems: 'center',
  },
  batchInfoName: {
    fontSize: theme.fontSize.title,
    fontWeight: '700',
    color: theme.colors.textDark,
    marginBottom: 4,
  },
  batchInfoOrientation: {
    fontSize: theme.fontSize.body,
    color: theme.colors.primary,
    fontWeight: '600',
    marginBottom: 4,
  },
  batchInfoDate: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
  },
  attendeeCard: {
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
  attendeeAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: theme.colors.lightBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  attendeeAvatarText: {
    fontSize: theme.fontSize.subtitle,
    fontWeight: '700',
    color: theme.colors.primary,
  },
  attendeeDetails: {
    flex: 1,
  },
  attendeeCardName: {
    fontSize: theme.fontSize.body,
    fontWeight: '700',
    color: theme.colors.textDark,
    marginBottom: 2,
  },
  attendeeCardEmail: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
    marginBottom: 2,
  },
  attendeeCardId: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
  },
  attendeeTypeBadge: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 4,
    borderRadius: theme.radius.sm,
  },
  attendeeTypeBadgeText: {
    fontSize: theme.fontSize.small,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
});
