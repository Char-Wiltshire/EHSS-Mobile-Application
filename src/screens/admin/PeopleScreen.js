import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  TextInput,
  Modal,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../../components/theme';
import { api } from '../../data/api';

export default function PeopleScreen({ route }) {
  const user = route.params?.user;
  const token = route.params?.token;

  const [people, setPeople] = useState([]);
  const [filteredPeople, setFilteredPeople] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState('all'); // 'all', 'visitor', 'employee'
  const [modalVisible, setModalVisible] = useState(false);
  const [editingPerson, setEditingPerson] = useState(null);

  // Form state
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    id_number: '',
    type: 'visitor',
    department: '',
    company: '',
  });

  useEffect(() => {
    fetchPeople();
  }, []);

  useEffect(() => {
    filterPeople();
  }, [searchQuery, selectedFilter, people]);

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
    let filtered = [...people];

    // Filter by type
    if (selectedFilter !== 'all') {
      filtered = filtered.filter((p) => p.type === selectedFilter);
    }

    // Filter by search query
    if (searchQuery) {
      filtered = filtered.filter(
        (p) =>
          p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          p.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
          p.id_number?.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    setFilteredPeople(filtered);
  };

  const openAddModal = () => {
    setEditingPerson(null);
    setFormData({
      name: '',
      email: '',
      id_number: '',
      type: 'visitor',
      department: '',
      company: '',
    });
    setModalVisible(true);
  };

  const openEditModal = (person) => {
    setEditingPerson(person);
    setFormData({
      name: person.name,
      email: person.email,
      id_number: person.id_number || '',
      type: person.type,
      department: person.department || '',
      company: person.company || '',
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
        // Update existing person
        await api.updatePerson(editingPerson.id, formData, token);
        Alert.alert('Success', 'Person updated successfully');
      } else {
        // Add new person
        await api.addPerson(formData, token);
        Alert.alert('Success', 'Person added successfully');
      }

      setModalVisible(false);
      fetchPeople();
    } catch (error) {
      console.error('Error saving person:', error);
      Alert.alert('Error', 'Could not save person');
    }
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
        <Ionicons name="search" size={20} color={theme.colors.textMuted} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search by name, email, or ID..."
          placeholderTextColor={theme.colors.textMuted}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={20} color={theme.colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      {/* Filter Tabs */}
      <View style={styles.filterContainer}>
        <TouchableOpacity
          style={[styles.filterTab, selectedFilter === 'all' && styles.filterTabActive]}
          onPress={() => setSelectedFilter('all')}
        >
          <Text
            style={[styles.filterText, selectedFilter === 'all' && styles.filterTextActive]}
          >
            All ({people.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filterTab, selectedFilter === 'employee' && styles.filterTabActive]}
          onPress={() => setSelectedFilter('employee')}
        >
          <Text
            style={[
              styles.filterText,
              selectedFilter === 'employee' && styles.filterTextActive,
            ]}
          >
            Employees ({people.filter((p) => p.type === 'employee').length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filterTab, selectedFilter === 'visitor' && styles.filterTabActive]}
          onPress={() => setSelectedFilter('visitor')}
        >
          <Text
            style={[
              styles.filterText,
              selectedFilter === 'visitor' && styles.filterTextActive,
            ]}
          >
            Visitors ({people.filter((p) =>  p.type === 'visitor').length})
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
        {filteredPeople.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="people-outline" size={80} color={theme.colors.textMuted} />
            <Text style={styles.emptyTitle}>No People Found</Text>
            <Text style={styles.emptyText}>
              {searchQuery
                ? 'Try a different search term'
                : 'Add people to get started'}
            </Text>
          </View>
        ) : (
          filteredPeople.map((person) => (
            <TouchableOpacity
              key={person.id}
              style={styles.personCard}
              onPress={() => openEditModal(person)}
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

      {/* Add Button */}
      <TouchableOpacity style={styles.fab} onPress={openAddModal}>
        <Ionicons name="add" size={28} color={theme.colors.white} />
      </TouchableOpacity>

      {/* Add/Edit Modal */}
      <Modal visible={modalVisible} animationType="slide" onRequestClose={() => setModalVisible(false)}>
        <SafeAreaView style={styles.modalSafe}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setModalVisible(false)}>
              <Ionicons name="close" size={28} color={theme.colors.white} />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>
              {editingPerson ? 'Edit Person' : 'Add Person'}
            </Text>
            <TouchableOpacity onPress={handleSave}>
              <Text style={styles.saveButton}>Save</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
            <View style={styles.formGroup}>
              <Text style={styles.label}>Name *</Text>
              <TextInput
                style={styles.input}
                placeholder="Full Name"
                placeholderTextColor={theme.colors.textMuted}
                value={formData.name}
                onChangeText={(text) => setFormData({ ...formData, name: text })}
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Email *</Text>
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

            <View style={styles.formGroup}>
              <Text style={styles.label}>ID Number</Text>
              <TextInput
                style={styles.input}
                placeholder="E-001, V-001, etc."
                placeholderTextColor={theme.colors.textMuted}
                value={formData.id_number}
                onChangeText={(text) => setFormData({ ...formData, id_number: text })}
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Type *</Text>
              <View style={styles.typeSelector}>
                <TouchableOpacity
                  style={[
                    styles.typeOption,
                    formData.type === 'employee' && styles.typeOptionActive,
                  ]}
                  onPress={() => setFormData({ ...formData, type: 'employee' })}
                >
                  <Text
                    style={[
                      styles.typeOptionText,
                      formData.type === 'employee' && styles.typeOptionTextActive,
                    ]}
                  >
                    Employee
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.typeOption,
                    formData.type === 'visitor' && styles.typeOptionActive,
                  ]}
                  onPress={() => setFormData({ ...formData, type: 'visitor' })}
                >
                  <Text
                    style={[
                      styles.typeOptionText,
                      formData.type === 'visitor' && styles.typeOptionTextActive,
                    ]}
                  >
                    Visitor
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {formData.type === 'employee' && (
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
  filterContainer: {
    flexDirection: 'row',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    gap: theme.spacing.sm,
  },
  filterTab: {
    flex: 1,
    paddingVertical: theme.spacing.xs + 2,
    alignItems: 'center',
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
    fontSize: theme.fontSize.small,
    fontWeight: '600',
    color: theme.colors.textMuted,
  },
  filterTextActive: {
    color: theme.colors.white,
  },
  body: {
    flex: 1,
    paddingHorizontal: theme.spacing.md,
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
  typeOptionActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  typeOptionText: {
    fontSize: theme.fontSize.body,
    fontWeight: '600',
    color: theme.colors.textMuted,
  },
  typeOptionTextActive: {
    color: theme.colors.white,
  },
});