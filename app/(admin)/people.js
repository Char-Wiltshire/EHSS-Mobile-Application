// app/(admin)/people.js
// ============================================================
// CHANGES:
//   - Filter tabs: replaced horizontal ScrollView with a compact
//     2×2 grid layout — label + count badge, tight padding
//   - Added delete person: trash icon in modal header +
//     "Remove Person" button at bottom of edit form,
//     both show a confirmation alert before deleting
//   - Added 'contractor' type (already in DB schema)
//   - Contractor uses amber (#E4A000) for visual distinction
// ============================================================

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
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../../src/components/theme';
import { api } from '../../src/data/api';
import { useAuth } from '../../src/auth/AuthContext';

// ── Single source of truth for type colours ───────────────────
const TYPE_COLORS = {
  employee:   theme.colors.primary,
  contractor: '#E4A000',
  visitor:    theme.colors.green,
};
const getTypeColor = (type) => TYPE_COLORS[type] || theme.colors.textMuted;

export default function People() {
  const { user } = useAuth();
  const token = user?.token;

  const [people,         setPeople]         = useState([]);
  const [filteredPeople, setFilteredPeople] = useState([]);
  const [loading,        setLoading]        = useState(true);
  const [searchQuery,    setSearchQuery]    = useState('');
  const [selectedFilter, setSelectedFilter] = useState('all');
  const [modalVisible,   setModalVisible]   = useState(false);
  const [editingPerson,  setEditingPerson]  = useState(null);
  const [deleting,       setDeleting]       = useState(false);

  const [formData, setFormData] = useState({
    name:       '',
    email:      '',
    id_number:  '',
    type:       'visitor',
    department: '',
    company:    '',
  });

  useEffect(() => { fetchPeople(); }, []);
  useEffect(() => { filterPeople(); }, [searchQuery, selectedFilter, people]);

  const fetchPeople = async () => {
    try {
      const data = await api.getPeople(token);
      setPeople(data);
    } catch (error) {
      console.error('[People] Error fetching data:', error);
      Alert.alert('Error', 'Could not load people');
    } finally {
      setLoading(false);
    }
  };

  const filterPeople = () => {
    let filtered = [...people];
    if (selectedFilter !== 'all') {
      filtered = filtered.filter((p) => p.type === selectedFilter);
    }
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.email.toLowerCase().includes(q) ||
          p.id_number?.toLowerCase().includes(q)
      );
    }
    setFilteredPeople(filtered);
  };

  // ── Modal handlers ────────────────────────────────────────

  const openAddModal = () => {
    setEditingPerson(null);
    setFormData({ name: '', email: '', id_number: '', type: 'visitor', department: '', company: '' });
    setModalVisible(true);
  };

  const openEditModal = (person) => {
    setEditingPerson(person);
    setFormData({
      name:       person.name,
      email:      person.email,
      id_number:  person.id_number  || '',
      type:       person.type,
      department: person.department || '',
      company:    person.company    || '',
    });
    setModalVisible(true);
  };

  const handleSave = async () => {
    if (!formData.name || !formData.email || !formData.type) {
      Alert.alert('Missing Fields', 'Please fill in name, email, and type.');
      return;
    }
    try {
      if (editingPerson) {
        await api.updatePerson(editingPerson.id, formData, token);
        Alert.alert('Success', 'Person updated successfully');
      } else {
        await api.addPerson(formData, token);
        Alert.alert('Success', 'Person added successfully');
      }
      setModalVisible(false);
      fetchPeople();
    } catch (error) {
      console.error('[People] Error saving person:', error);
      Alert.alert('Error', 'Could not save person');
    }
  };

  // ── Delete handler ────────────────────────────────────────

  const handleDelete = () => {
    Alert.alert(
      'Remove Person',
      `Are you sure you want to remove ${editingPerson.name} from the system?\n\nThis will also remove their orientation submissions and batch assignments. This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Remove', style: 'destructive', onPress: confirmDelete },
      ]
    );
  };

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await api.deletePerson(editingPerson.id, token);
      setModalVisible(false);
      fetchPeople();
      Alert.alert('Removed', `${editingPerson.name} has been removed from the system.`);
    } catch (error) {
      console.error('[People] Error deleting person:', error);
      Alert.alert('Error', 'Could not remove this person. Please try again.');
    } finally {
      setDeleting(false);
    }
  };

  // ── Helpers ───────────────────────────────────────────────

  const getInitials = (name) => {
    if (!name) return '?';
    return name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2);
  };

  // ── Filter tab config ─────────────────────────────────────
  const FILTER_TABS = [
    { key: 'all',        label: 'All',         count: people.length },
    { key: 'employee',   label: 'Employees',   count: people.filter((p) => p.type === 'employee').length },
    { key: 'contractor', label: 'Contractors', count: people.filter((p) => p.type === 'contractor').length },
    { key: 'visitor',    label: 'Visitors',    count: people.filter((p) => p.type === 'visitor').length },
  ];

  // ── Loading ───────────────────────────────────────────────

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>People</Text>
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
        <Text style={styles.headerTitle}>People</Text>
        <Text style={styles.headerSub}>{people.length} Total</Text>
      </View>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <Ionicons name="search" size={18} color={theme.colors.textMuted} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search by name, email, or ID..."
          placeholderTextColor={theme.colors.textMuted}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={18} color={theme.colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      {/* ── Compact Filter Grid (2 rows × 2 columns) ──────────
          Each tab: label on left, count badge on right.
          paddingVertical is kept tight (6px) so the block
          stays slim and doesn't dominate the screen.
      ───────────────────────────────────────────────────── */}
      <View style={styles.filterGrid}>
        <View style={styles.filterRow}>
          {FILTER_TABS.slice(0, 2).map((tab) => (
            <TouchableOpacity
              key={tab.key}
              style={[styles.filterTab, selectedFilter === tab.key && styles.filterTabActive]}
              onPress={() => setSelectedFilter(tab.key)}
            >
              <Text style={[styles.filterText, selectedFilter === tab.key && styles.filterTextActive]}>
                {tab.label}
              </Text>
              <View style={[
                styles.filterCountBadge,
                selectedFilter === tab.key && styles.filterCountBadgeActive,
              ]}>
                <Text style={[
                  styles.filterCountText,
                  selectedFilter === tab.key && styles.filterCountTextActive,
                ]}>
                  {tab.count}
                </Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>
        <View style={styles.filterRow}>
          {FILTER_TABS.slice(2, 4).map((tab) => (
            <TouchableOpacity
              key={tab.key}
              style={[styles.filterTab, selectedFilter === tab.key && styles.filterTabActive]}
              onPress={() => setSelectedFilter(tab.key)}
            >
              <Text style={[styles.filterText, selectedFilter === tab.key && styles.filterTextActive]}>
                {tab.label}
              </Text>
              <View style={[
                styles.filterCountBadge,
                selectedFilter === tab.key && styles.filterCountBadgeActive,
              ]}>
                <Text style={[
                  styles.filterCountText,
                  selectedFilter === tab.key && styles.filterCountTextActive,
                ]}>
                  {tab.count}
                </Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
        {filteredPeople.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="people-outline" size={80} color={theme.colors.textMuted} />
            <Text style={styles.emptyTitle}>No People Found</Text>
            <Text style={styles.emptyText}>
              {searchQuery ? 'Try a different search term' : 'Add people to get started'}
            </Text>
          </View>
        ) : (
          filteredPeople.map((person) => (
            <TouchableOpacity
              key={person.id}
              style={styles.personCard}
              onPress={() => openEditModal(person)}
            >
              <View style={[styles.avatar, { backgroundColor: getTypeColor(person.type) + '20' }]}>
                <Text style={[styles.avatarText, { color: getTypeColor(person.type) }]}>
                  {getInitials(person.name)}
                </Text>
              </View>

              <View style={styles.personInfo}>
                <Text style={styles.personName}>{person.name}</Text>
                <Text style={styles.personEmail}>{person.email}</Text>
                {person.id_number && (
                  <Text style={styles.personId}>ID: {person.id_number}</Text>
                )}
              </View>

              <View style={styles.personMeta}>
                <View style={[styles.typeBadge, { backgroundColor: getTypeColor(person.type) + '20' }]}>
                  <Text style={[styles.typeText, { color: getTypeColor(person.type) }]}>
                    {person.type}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={theme.colors.textMuted} />
              </View>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>

      {/* FAB */}
      <TouchableOpacity style={styles.fab} onPress={openAddModal}>
        <Ionicons name="add" size={28} color={theme.colors.white} />
      </TouchableOpacity>

      {/* ── Add / Edit Modal ─────────────────────────────────── */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}
      >
        <SafeAreaView style={styles.modalSafe}>

          {/* Modal header */}
          <View style={styles.modalHeader}>
            <TouchableOpacity
              onPress={() => setModalVisible(false)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="close" size={26} color={theme.colors.white} />
            </TouchableOpacity>

            <Text style={styles.modalTitle}>
              {editingPerson ? 'Edit Person' : 'Add Person'}
            </Text>

            {/* Right: trash icon (edit only) + Save */}
            <View style={styles.modalHeaderRight}>
              {editingPerson && (
                <TouchableOpacity
                  onPress={handleDelete}
                  disabled={deleting}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  {deleting
                    ? <ActivityIndicator size="small" color={theme.colors.white} />
                    : <Ionicons name="trash-outline" size={22} color="#FFB3B3" />
                  }
                </TouchableOpacity>
              )}
              <TouchableOpacity onPress={handleSave} disabled={deleting}>
                <Text style={[styles.saveButton, deleting && { opacity: 0.5 }]}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Subtle hint about the trash icon — only when editing */}
          {editingPerson && (
            <View style={styles.editHintStrip}>
              <Ionicons name="information-circle-outline" size={13} color={theme.colors.textMuted} />
              <Text style={styles.editHintText}>
                Tap the trash icon or the button below to permanently remove this person.
              </Text>
            </View>
          )}

          <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>

            {/* Name */}
            <View style={styles.formGroup}>
              <Text style={styles.label}>Name <Text style={styles.required}>*</Text></Text>
              <TextInput
                style={styles.input}
                placeholder="Full Name"
                placeholderTextColor={theme.colors.textMuted}
                value={formData.name}
                onChangeText={(text) => setFormData({ ...formData, name: text })}
              />
            </View>

            {/* Email */}
            <View style={styles.formGroup}>
              <Text style={styles.label}>Email <Text style={styles.required}>*</Text></Text>
              <TextInput
                style={styles.input}
                placeholder="email@example.com"
                placeholderTextColor={theme.colors.textMuted}
                value={formData.email}
                onChangeText={(text) => setFormData({ ...formData, email: text })}
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </View>

            {/* ID Number */}
            <View style={styles.formGroup}>
              <Text style={styles.label}>ID Number</Text>
              <TextInput
                style={styles.input}
                placeholder="E-001, V-001, C-001, etc."
                placeholderTextColor={theme.colors.textMuted}
                value={formData.id_number}
                onChangeText={(text) => setFormData({ ...formData, id_number: text })}
              />
            </View>

            {/* Type selector */}
            <View style={styles.formGroup}>
              <Text style={styles.label}>Type <Text style={styles.required}>*</Text></Text>
              <View style={styles.typeSelector}>
                {['employee', 'contractor', 'visitor'].map((t) => (
                  <TouchableOpacity
                    key={t}
                    style={[
                      styles.typeOption,
                      formData.type === t && {
                        backgroundColor: getTypeColor(t),
                        borderColor:     getTypeColor(t),
                      },
                    ]}
                    onPress={() => setFormData({ ...formData, type: t })}
                  >
                    <Text style={[
                      styles.typeOptionText,
                      formData.type === t && styles.typeOptionTextActive,
                    ]}>
                      {t.charAt(0).toUpperCase() + t.slice(1)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Department — employee and contractor only */}
            {(formData.type === 'employee' || formData.type === 'contractor') && (
              <View style={styles.formGroup}>
                <Text style={styles.label}>Department</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Engineering, Safety, etc."
                  placeholderTextColor={theme.colors.textMuted}
                  value={formData.department}
                  onChangeText={(text) => setFormData({ ...formData, department: text })}
                />
              </View>
            )}

            {/* Company */}
            <View style={styles.formGroup}>
              <Text style={styles.label}>Company</Text>
              <TextInput
                style={styles.input}
                placeholder="Company Name"
                placeholderTextColor={theme.colors.textMuted}
                value={formData.company}
                onChangeText={(text) => setFormData({ ...formData, company: text })}
              />
            </View>

            {/* ── Delete button at bottom — only in edit mode ── */}
            {editingPerson && (
              <TouchableOpacity
                style={[styles.deleteButton, deleting && { opacity: 0.6 }]}
                onPress={handleDelete}
                disabled={deleting}
              >
                {deleting ? (
                  <ActivityIndicator size="small" color={theme.colors.white} />
                ) : (
                  <>
                    <Ionicons name="trash-outline" size={18} color={theme.colors.white} />
                    <Text style={styles.deleteButtonText}>Remove Person</Text>
                  </>
                )}
              </TouchableOpacity>
            )}

            <View style={{ height: theme.spacing.xl }} />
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

  // ── Header ─────────────────────────────────────────────────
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

  // ── Search ─────────────────────────────────────────────────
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

  // ── Filter Grid ────────────────────────────────────────────
  filterGrid: {
    paddingHorizontal: theme.spacing.md,
    paddingTop: theme.spacing.sm,
    paddingBottom: theme.spacing.xs,
    gap: 5,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 5,
  },
  filterTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    paddingHorizontal: theme.spacing.sm,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.white,
    borderWidth: 0.5,
    borderColor: theme.colors.border,
  },
  filterTabActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  filterText: {
    fontSize: 12,
    fontWeight: '600',
    color: theme.colors.textMuted,
  },
  filterTextActive: {
    color: theme.colors.white,
  },
  filterCountBadge: {
    backgroundColor: theme.colors.background,
    borderRadius: 8,
    paddingHorizontal: 5,
    paddingVertical: 1,
    minWidth: 20,
    alignItems: 'center',
  },
  filterCountBadgeActive: {
    backgroundColor: 'rgba(255,255,255,0.25)',
  },
  filterCountText: {
    fontSize: 10,
    fontWeight: '700',
    color: theme.colors.textMuted,
  },
  filterCountTextActive: {
    color: theme.colors.white,
  },

  // ── Body ───────────────────────────────────────────────────
  body: {
    flex: 1,
    paddingHorizontal: theme.spacing.md,
    paddingTop: theme.spacing.xs,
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
  },

  // ── Person cards ───────────────────────────────────────────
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
    flexShrink: 0,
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
  personMeta: {
    alignItems: 'flex-end',
    gap: theme.spacing.xs,
    flexShrink: 0,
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

  // ── FAB ────────────────────────────────────────────────────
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

  // ── Modal ──────────────────────────────────────────────────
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
    flex: 1,
    textAlign: 'center',
  },
  modalHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  saveButton: {
    fontSize: theme.fontSize.body,
    fontWeight: '700',
    color: theme.colors.white,
  },

  // ── Edit hint strip ────────────────────────────────────────
  editHintStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: theme.colors.background,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: 6,
    borderBottomWidth: 0.5,
    borderBottomColor: theme.colors.border,
  },
  editHintText: {
    fontSize: 11,
    color: theme.colors.textMuted,
    flex: 1,
    lineHeight: 15,
  },

  // ── Form ───────────────────────────────────────────────────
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
  required: {
    color: theme.colors.red,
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
  typeSelector: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
  },
  typeOption: {
    flex: 1,
    paddingVertical: theme.spacing.md,
    alignItems: 'center',
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.white,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  typeOptionText: {
    fontSize: theme.fontSize.small,
    fontWeight: '600',
    color: theme.colors.textMuted,
  },
  typeOptionTextActive: {
    color: theme.colors.white,
  },

  // ── Delete button (bottom of form) ─────────────────────────
  deleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.red,
    borderRadius: theme.radius.md,
    paddingVertical: theme.spacing.md,
    marginTop: theme.spacing.lg,
  },
  deleteButtonText: {
    fontSize: theme.fontSize.body,
    fontWeight: '700',
    color: theme.colors.white,
  },
});
