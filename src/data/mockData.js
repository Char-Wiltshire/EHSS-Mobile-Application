export const mockUsers = [
  {
    id: 1,
    name: 'John Admin',
    email: 'admin@ehss.com',
    password: '1234',
    role: 'admin', 
  },
  {
    id: 2,
    name: 'Mike Guard',
    email: 'guard@ehss.com',
    password: '1234',
    role: 'guard',
  },
  {
    id: 3,
    name: 'Sarah Visitor',
    email: 'visitor@ehss.com',
    password: '1234',
    role: 'visitor',
  },
  {
    id: 4,
    name: 'Jane Employee',
    email: 'employee@ehss.com',
    password: '1234',
    role: 'visitor',
  },
];

export const mockPeople = [
  {
    id: 1,
    name: 'Juan Salsalani',
    email: 'visitor@ehss.com',
    id_number: 'V-001',
    type: 'visitor',
    department: null,
    company: 'Tech Corp',
    created_at: '2024-01-15T08:00:00Z',
  },
  {
    id: 2,
    name: 'Mike Oxlong',
    email: 'employee@ehss.com',
    id_number: 'E-001',
    type: 'employee',
    department: 'Engineering',
    company: 'EHSS Plant',
    created_at: '2024-01-10T08:00:00Z',
  },
  {
    id: 3,
    name: 'Gina Coal',
    email: 'bob@contractor.com',
    id_number: 'C-001',
    type: 'visitor',
    department: null,
    company: 'Build Co',
    created_at: '2024-02-01T08:00:00Z',
  },
  {
    id: 4,
    name: 'Niel Lapa',
    email: 'alice@techcorp.com',
    id_number: 'V-002',
    type: 'visitor',
    department: null,
    company: 'Tech Corp',
    created_at: '2024-02-10T08:00:00Z',
  },
  {
    id: 5,
    name: 'Felice Natividad',
    email: 'david@ehss.com',
    id_number: 'E-002',
    type: 'employee',
    department: 'Safety',
    company: 'EHSS Plant',
    created_at: '2024-01-20T08:00:00Z',
  },
];

export const mockOrientations = [
  {
    id: 1,
    name: 'General Safety Orientation',
    description: 'Basic safety procedures and emergency protocols for all plant visitors and new employees.',
    video_url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    duration_minutes: 15,
    required_for: ['visitor', 'employee'],
    created_at: '2024-01-01T08:00:00Z',
  },
  {
    id: 2,
    name: 'Chemical Handling Safety',
    description: 'Proper handling, storage, and disposal of hazardous chemicals in the facility.',
    video_url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    duration_minutes: 20,
    required_for: ['employee'],
    created_at: '2024-01-01T08:00:00Z',
  },
  {
    id: 3,
    name: 'Fire Safety & Evacuation',
    description: 'Fire prevention, emergency evacuation routes, and assembly point procedures.',
    video_url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    duration_minutes: 12,
    required_for: ['visitor', 'employee'],
    created_at: '2024-01-01T08:00:00Z',
  },
  {
    id: 4,
    name: 'PPE Requirements',
    description: 'Personal Protective Equipment requirements and proper usage for different work areas.',
    video_url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    duration_minutes: 10,
    required_for: ['employee'],
    created_at: '2024-01-05T08:00:00Z',
  },
];

export const mockSubmissions = [
  {
    id: 1,
    person_id: 3,
    orientation_id: 1,
    video_watched: true,
    video_progress: 100,
    quiz_score: null,
    quiz_total: null,
    status: 'approved',
    submitted_at: '2024-02-15T10:30:00Z',
    reviewed_at: '2024-02-15T14:20:00Z',
    reviewed_by: 1,
    people: {
      name: 'Sarah Visitor',
      email: 'visitor@ehss.com',
      type: 'visitor',
    },
    orientations: {
      name: 'General Safety Orientation',
    },
  },
  {
    id: 2,
    person_id: 3,
    orientation_id: 3,
    video_watched: true,
    video_progress: 100,
    quiz_score: null,
    quiz_total: null,
    status: 'pending',
    submitted_at: '2024-03-01T09:15:00Z',
    reviewed_at: null,
    reviewed_by: null,
    people: {
      name: 'Sarah Visitor',
      email: 'visitor@ehss.com',
      type: 'visitor',
    },
    orientations: {
      name: 'Fire Safety & Evacuation',
    },
  },
  {
    id: 3,
    person_id: 4,
    orientation_id: 1,
    video_watched: true,
    video_progress: 65,
    quiz_score: null,
    quiz_total: null,
    status: 'pending',
    submitted_at: null,
    reviewed_at: null,
    reviewed_by: null,
    people: {
      name: 'Jane Employee',
      email: 'employee@ehss.com',
      type: 'employee',
    },
    orientations: {
      name: 'General Safety Orientation',
    },
  },
  {
    id: 4,
    person_id: 2,
    orientation_id: 2,
    video_watched: true,
    video_progress: 100,
    quiz_score: null,
    quiz_total: null,
    status: 'approved',
    submitted_at: '2024-01-25T11:00:00Z',
    reviewed_at: '2024-01-25T15:30:00Z',
    reviewed_by: 1,
    people: {
      name: 'Jane Employee',
      email: 'employee@ehss.com',
      type: 'employee',
    },
    orientations: {
      name: 'Chemical Handling Safety',
    },
  },
  {
    id: 5,
    person_id: 5,
    orientation_id: 1,
    video_watched: true,
    video_progress: 100,
    quiz_score: null,
    quiz_total: null,
    status: 'rejected',
    submitted_at: '2024-02-20T10:00:00Z',
    reviewed_at: '2024-02-20T16:00:00Z',
    reviewed_by: 1,
    people: {
      name: 'Alice Johnson',
      email: 'alice@techcorp.com',
      type: 'visitor',
    },
    orientations: {
      name: 'General Safety Orientation',
    },
  },
];

export const mockBatches = [
  {
    id: 1,
    orientation_id: 1,
    name: 'Q1 2024 Visitor Group',
    date: '2024-02-15',
    authorized_by: 1,
    created_at: '2024-02-10T08:00:00Z',
    orientations: {
      name: 'General Safety Orientation',
    },
  },
  {
    id: 2,
    orientation_id: 2,
    name: 'New Hires - January',
    date: '2024-01-25',
    authorized_by: 1,
    created_at: '2024-01-20T08:00:00Z',
    orientations: {
      name: 'Chemical Handling Safety',
    },
  },
  {
    id: 3,
    orientation_id: 3,
    name: 'Fire Drill Participants',
    date: '2024-03-05',
    authorized_by: 1,
    created_at: '2024-03-01T08:00:00Z',
    orientations: {
      name: 'Fire Safety & Evacuation',
    },
  },
];

export const mockBatchAttendees = [
  {
    id: 1,
    batch_id: 1,
    person_id: 3,
    people: {
      name: 'Sarah Visitor',
      email: 'visitor@ehss.com',
      type: 'visitor',
      id_number: 'V-001',
    },
  },
  {
    id: 2,
    batch_id: 1,
    person_id: 4,
    people: {
      name: 'Bob Contractor',
      email: 'bob@contractor.com',
      type: 'visitor',
      id_number: 'C-001',
    },
  },
  {
    id: 3,
    batch_id: 2,
    person_id: 2,
    people: {
      name: 'Jane Employee',
      email: 'employee@ehss.com',
      type: 'employee',
      id_number: 'E-001',
    },
  },
  {
    id: 4,
    batch_id: 2,
    person_id: 5,
    people: {
      name: 'David Lee',
      email: 'david@ehss.com',
      type: 'employee',
      id_number: 'E-002',
    },
  },
];

export const mockEntryLogs = [
  {
    id: 1,
    person_id: 3,
    batch_id: 1,
    guard_id: 2,
    result: 'authorized',
    notes: 'QR code verified',
    timestamp: '2024-02-16T08:30:00Z',
    people: {
      name: 'Sarah Visitor',
      type: 'visitor',
    },
    batches: {
      name: 'Q1 2024 Visitor Group',
    },
  },
  {
    id: 2,
    person_id: 2,
    batch_id: 2,
    guard_id: 2,
    result: 'authorized',
    notes: 'Chemical handling clearance verified',
    timestamp: '2024-01-26T07:15:00Z',
    people: {
      name: 'Jane Employee',
      type: 'employee',
    },
    batches: {
      name: 'New Hires - January',
    },
  },
  {
    id: 3,
    person_id: 4,
    batch_id: null,
    guard_id: 2,
    result: 'denied',
    notes: 'Orientation not completed',
    timestamp: '2024-02-18T09:00:00Z',
    people: {
      name: 'Bob Contractor',
      type: 'visitor',
    },
    batches: null,
  },
  {
    id: 4,
    person_id: 3,
    batch_id: 1,
    guard_id: 2,
    result: 'authorized',
    notes: 'Regular entry',
    timestamp: '2024-03-02T08:45:00Z',
    people: {
      name: 'Sarah Visitor',
      type: 'visitor',
    },
    batches: {
      name: 'Q1 2024 Visitor Group',
    },
  },
  {
    id: 5,
    person_id: 5,
    batch_id: 2,
    guard_id: 2,
    result: 'authorized',
    notes: 'All clear',
    timestamp: '2024-02-05T07:30:00Z',
    people: {
      name: 'David Lee',
      type: 'employee',
    },
    batches: {
      name: 'New Hires - January',
    },
  },
  {
    id: 6,
    person_id: 3,
    batch_id: 1,
    guard_id: 2,
    result: 'authorized',
    notes: 'QR verified',
    timestamp: new Date().toISOString(),
    people: {
      name: 'Sarah Visitor',
      type: 'visitor',
    },
    batches: {
      name: 'Q1 2024 Visitor Group',
    },
  },
];

export const mockAnnouncements = [
  {
    id: 1,
    title: 'Plant Maintenance Schedule',
    body: 'The plant will undergo scheduled maintenance on March 15-16. All visitors must reschedule their visits.',
    created_by: 1,
    created_at: '2024-03-01T10:00:00Z',
  },
  {
    id: 2,
    title: 'New Safety Protocol',
    body: 'Starting April 1st, all personnel must wear high-visibility vests in designated zones. Please collect your vest from the security desk.',
    created_by: 1,
    created_at: '2024-02-28T14:30:00Z',
  },
  {
    id: 3,
    title: 'Fire Drill - March 10',
    body: 'Emergency fire drill scheduled for March 10 at 10:00 AM. Please familiarize yourself with evacuation routes.',
    created_by: 1,
    created_at: '2024-02-25T09:00:00Z',
  },
  {
    id: 4,
    title: 'Updated Parking Policy',
    body: 'Visitor parking is now available in Lot C. Employee parking remains in Lots A and B.',
    created_by: 1,
    created_at: '2024-02-20T11:00:00Z',
  },
];

export const mockQRCodes = [
  {
    id: 1,
    batch_id: 1,
    person_id: 3,
    orientation_id: 1,
    qr_data: JSON.stringify({
      personId: 3,
      orientationId: 1,
      approvedAt: '2024-02-15T14:20:00Z',
      submissionId: 1,
    }),
    generated_by: 1,
    created_at: '2024-02-15T14:20:00Z',
    valid_until: '2024-12-31T23:59:59Z',
  },
  {
    id: 2,
    batch_id: 2,
    person_id: 2,
    orientation_id: 2,
    qr_data: JSON.stringify({
      personId: 2,
      orientationId: 2,
      approvedAt: '2024-01-25T15:30:00Z',
      submissionId: 4,
    }),
    generated_by: 1,
    created_at: '2024-01-25T15:30:00Z',
    valid_until: '2024-12-31T23:59:59Z',
  },
];

export const getNextId = (array) => {
  return array.length > 0 ? Math.max(...array.map(item => item.id)) + 1 : 1;
};