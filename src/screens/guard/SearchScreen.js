import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../../components/theme';
import { api } from '../../data/api';

export default function SearchScreen({ route }) {
  const user = route.params?.user;
  const token = route.params?.token;

  const [people, setPeople] = useState([]);
  const [filteredPeople, setFilteredPeople] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedPerson, setSelectedPerson] = useState(null);
  const [personSubmissions, setPersonSubmissions] = useState([]);
  const [detailModalVisible, setDetailModalVisible] = useState(false);

  useEffect(() => {
    fetchPeople();
  }, []);

  useEffect(() => {
    filterPeople();
  }, [searchQuery, people]);

  const fetchPeople = async () => {
    try {
      const data = await api.getPeople(token);
      setPeople(data);
    } catch (error) {
      console.error('Error fetching people:', error);
      Alert.alert('Error', 'Could not load people');
    } finally {
      setLoading(false);
    }
  };

  const filterPeople = () => {
    if (!searchQuery) {
      setFilteredPeople([]);
      return;
    }

    const filtered = people.filter(
      (person) =>
        person.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        person.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
        person.id_number?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        person.company?.toLowerCase().includes(searchQuery.toLowerCase())
    );

    setFilteredPeople(filtered);
  };

  const viewPersonDetails = async (person) => {
    setSelectedPerson(person);

    try {
      // Fetch submissions for this person
      const submissions = await api.getSubmissions(token);
      const personSubs = submissions.filter((s) => s.person_id === person.id);
      setPersonSubmissions(personSubs);
      setDetailModalVisible(true);
    } catch (error) {
      console.error('Error fetching person details:', error);
      Alert.alert('Error', 'Could not load person details');
    }
  };

  const grantManualEntry = async () => {
    Alert.alert(
      'Grant Manual Entry',
      `Allow ${selectedPerson.name} to enter without QR code?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Allow',
          style: 'default',
          onPress: async () => {
            try {
              await api.logEntry(
                {
                  personId: selectedPerson.id,
                  batchId: null,
                  guardId: user.id,
                  result: 'authorized',
                  notes: 'Manual entry by guard',
                },
                token
              );

              Alert.alert('Success', 'Entry logged successfully');
              setDetailModalVisible(false);
            } catch (error) {
              console.error('Error logging entry:', error);
              Alert.alert('Error', 'Could not log entry');
            }
          },
        },
      ]
    );
  };

  const getInitials = (name) => {
    if (!name) return '?';
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const getTypeColor = (type) => {
    return type === 'employee' ? theme.colors.primary : theme.colors.green;
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'approved':
        return theme.colors.green;
      case 'pending':
        return '#E4A000';
      case 'rejected':
        return theme.colors.red;
      default:
        return theme.colors.textMuted;
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Search</Text>
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text style={styles.loadingText}>Loading people...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Search People</Text>
        <Text style={styles.headerSub}>Find and verify visitors & employees</Text>
      </View>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <Ionicons name="search" size={20} color={theme.colors.textMuted} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search by name, email, ID, or company..."
          placeholderTextColor={theme.colors.textMuted}
          value={searchQuery}
          onChangeText={setSearchQuery}
          autoFocus
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={20} color={theme.colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
        {!searchQuery ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="search-outline" size={80} color={theme.colors.textMuted} />
            <Text style={styles.emptyTitle}>Search for People</Text>
            <Text style={styles.emptyText}>
              Enter a name, email, ID number, or company to find people
            </Text>
          </View>
        ) : filteredPeople.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="people-outline" size={80} color={theme.colors.textMuted} />
            <Text style={styles.emptyTitle}>No Results</Text>
            <Text style={styles.emptyText}>
              No people found matching "{searchQuery}"
            </Text>
          </View>
        ) : (
          filteredPeople.map((person) => (
            <TouchableOpacity
              key={person.id}
              style={styles.personCard}
              onPress={() => viewPersonDetails(person)}
            >
              <View
                style={[
                  styles.avatar,
                  { backgroundColor: getTypeColor(person.type) + '20' },
                ]}
              >
                <Text
                  style={[styles.avatarText, { color: getTypeColor(person.type) }]}
                >
                  {getInitials(person.name)}
                </Text>
              </View>

              <View style={styles.personInfo}>
                <Text style={styles.personName}>{person.name}</Text>
                <Text style={styles.personEmail}>{person.email}</Text>
                {person.id_number && (
                  <Text style={styles.personId}>ID: {person.id_number}</Text>
                )}
                {person.company && (
                  <Text style={styles.personCompany}>{person.company}</Text>
                )}
              </View>

              <View style={styles.personMeta}>
                <View
                  style={[
                    styles.typeBadge,
                    { backgroundColor: getTypeColor(person.type) + '20' },
                  ]}
                >
                  <Text
                    style={[styles.typeText, { color: getTypeColor(person.type) }]}
                  >
                    {person.type}
                  </Text>
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={20}
                  color={theme.colors.textMuted}
                />
              </View>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>

      {/* Person Detail Modal */}
      <Modal
        visible={detailModalVisible}
        animationType="slide"
        onRequestClose={() => setDetailModalVisible(false)}
      >
        <SafeAreaView style={styles.modalSafe}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setDetailModalVisible(false)}>
              <Ionicons name="close" size={28} color={theme.colors.white} />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Person Details</Text>
            <View style={{ width: 28 }} />
          </View>

          <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
            {selectedPerson && (
              <>
                {/* Person Info */}
                <View style={styles.personDetailCard}>
                  <View
                    style={[
                      styles.avatarLarge,
                      {
                        backgroundColor:
                          getTypeColor(selectedPerson.type) + '20',
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.avatarLargeText,
                        { color: getTypeColor(selectedPerson.type) },
                      ]}
                    >
                      {getInitials(selectedPerson.name)}
                    </Text>
                  </View>

                  <Text style={styles.personDetailName}>{selectedPerson.name}</Text>
                  <View
                    style={[
                      styles.personDetailTypeBadge,
                      {
                        backgroundColor:
                          getTypeColor(selectedPerson.type) + '20',
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.personDetailTypeText,
                        { color: getTypeColor(selectedPerson.type) },
                      ]}
                    >
                      {selectedPerson.type}
                    </Text>
                  </View>
                </View>

                {/* Contact Info */}
                <View style={styles.infoSection}>
                  <Text style={styles.sectionTitle}>Contact Information</Text>
                  <View style={styles.infoRow}>
                    <Ionicons name="mail" size={20} color={theme.colors.primary} />
                    <Text style={styles.infoText}>{selectedPerson.email}</Text>
                  </View>
                  {selectedPerson.id_number && (
                    <View style={styles.infoRow}>
                      <Ionicons
                        name="card"
                        size={20}
                        color={theme.colors.primary}
                      />
                      <Text style={styles.infoText}>{selectedPerson.id_number}</Text>
                    </View>
                  )}
                  {selectedPerson.company && (
                    <View style={styles.infoRow}>
                      <Ionicons
                        name="business"
                        size={20}
                        color={theme.colors.primary}
                      />
                      <Text style={styles.infoText}>{selectedPerson.company}</Text>
                    </View>
                  )}
                  {selectedPerson.department && (
                    <View style={styles.infoRow}>
                      <Ionicons
                        name="briefcase"
                        size={20}
                        color={theme.colors.primary}
                      />
                      <Text style={styles.infoText}>{selectedPerson.department}</Text>
                    </View>
                  )}
                </View>

                {/* Orientations */}
                <View style={styles.infoSection}>
                  <Text style={styles.sectionTitle}>
                    Orientations ({personSubmissions.length})
                  </Text>
                  {personSubmissions.length === 0 ? (
                    <Text style={styles.noDataText}>
                      No orientations completed yet
                    </Text>
                  ) : (
                    personSubmissions.map((submission) => (
                      <View key={submission.id} style={styles.submissionCard}>
                        <View style={styles.submissionInfo}>
                          <Text style={styles.submissionName}>
                            {submission.orientations?.name || 'N/A'}
                          </Text>
                          <Text style={styles.submissionDate}>
                            {submission.submitted_at
                              ? new Date(submission.submitted_at).toLocaleDateString()
                              : 'Not submitted'}
                          </Text>
                        </View>
                        <View
                          style={[
                            styles.submissionStatusBadge,
                            {
                              backgroundColor:
                                getStatusColor(submission.status) + '20',
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.submissionStatusText,
                              { color: getStatusColor(submission.status) },
                            ]}
                          >
                            {submission.status}
                          </Text>
                        </View>
                      </View>
                    ))
                  )}
                </View>

                {/* Manual Entry Button */}
                <TouchableOpacity
                  style={styles.manualEntryButton}
                  onPress={grantManualEntry}
                >
                  <Ionicons name="log-in" size={20} color={theme.colors.white} />
                  <Text style={styles.manualEntryText}>Grant Manual Entry</Text>
                </TouchableOpacity>
              </>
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
    color: '#B5D4F4',
    marginTop: 2,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.white,
    marginHorizontal: theme.spacing.md,
    marginTop: theme.spacing.md,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.md,
    borderWidth: 0.5,
    borderColor: theme.colors.border,
    gap: theme.spacing.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: theme.fontSize.body,
    color: theme.colors.textDark,
  },
  body: {
    flex: 1,
    paddingHorizontal: theme.spacing.md,
    paddingTop: theme.spacing.md,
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
  personCard: {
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
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: theme.fontSize.subtitle,
    fontWeight: '700',
  },
  personInfo: {
    flex: 1,
  },
  personName: {
    fontSize: theme.fontSize.body,
    fontWeight: '700',
    color: theme.colors.textDark,
    marginBottom: 2,
  },
  personEmail: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
    marginBottom: 2,
  },
  personId: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
  },
  personCompany: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
    fontStyle: 'italic',
  },
  personMeta: {
    alignItems: 'flex-end',
    gap: theme.spacing.xs,
  },
  typeBadge: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 4,
    borderRadius: theme.radius.sm,
  },
  typeText: {
    fontSize: theme.fontSize.small,
    fontWeight: '600',
    textTransform: 'capitalize',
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
  modalBody: {
    flex: 1,
    padding: theme.spacing.md,
  },
  personDetailCard: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.lg,
    alignItems: 'center',
    marginBottom: theme.spacing.md,
    borderWidth: 0.5,
    borderColor: theme.colors.border,
  },
  avatarLarge: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: theme.spacing.md,
  },
  avatarLargeText: {
    fontSize: 32,
    fontWeight: '700',
  },
  personDetailName: {
    fontSize: theme.fontSize.title,
    fontWeight: '700',
    color: theme.colors.textDark,
    marginBottom: theme.spacing.xs,
  },
  personDetailTypeBadge: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.radius.sm,
  },
  personDetailTypeText: {
    fontSize: theme.fontSize.body,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  infoSection: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.md,
    borderWidth: 0.5,
    borderColor: theme.colors.border,
  },
  sectionTitle: {
    fontSize: theme.fontSize.subtitle,
    fontWeight: '700',
    color: theme.colors.textDark,
    marginBottom: theme.spacing.sm,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
  },
  infoText: {
    flex: 1,
    fontSize: theme.fontSize.body,
    color: theme.colors.textDark,
  },
  noDataText: {
    fontSize: theme.fontSize.body,
    color: theme.colors.textMuted,
    textAlign: 'center',
    paddingVertical: theme.spacing.md,
  },
  submissionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: theme.spacing.sm,
    borderBottomWidth: 0.5,
    borderBottomColor: theme.colors.border,
  },
  submissionInfo: {
    flex: 1,
  },
  submissionName: {
    fontSize: theme.fontSize.body,
    fontWeight: '600',
    color: theme.colors.textDark,
    marginBottom: 2,
  },
  submissionDate: {
    fontSize: theme.fontSize.small,
    color: theme.colors.textMuted,
  },
  submissionStatusBadge: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 4,
    borderRadius: theme.radius.sm,
  },
  submissionStatusText: {
    fontSize: theme.fontSize.small,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  manualEntryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.green,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.radius.md,
    marginTop: theme.spacing.md,
  },
  manualEntryText: {
    fontSize: theme.fontSize.subtitle,
    fontWeight: '700',
    color: theme.colors.white,
  },
});