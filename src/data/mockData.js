export const orientations = [
  {
    id: 'o1',
    name: 'Safety Orientation',
    description: 'Basic safety rules and procedures for plant entry.',
    videoUrl: 'https://youtu.be/dQw4w9WgXcQ?si=RRmbs6Wmb1YcVTRZ',
    quiz: [
      {
        id: 'q1',
        question: 'What should you do first when entering the plant?',
        choices: ['Sign in at the gate', 'Go straight to your post', 'Call your supervisor', 'Check your phone'],
        answer: 0,
      },
      {
        id: 'q2',
        question: 'Which PPE is required at all times inside the plant?',
        choices: ['Gloves only', 'Hard hat and safety vest', 'Sunglasses', 'No PPE needed'],
        answer: 1,
      },
      {
        id: 'q3',
        question: 'What is the emergency evacuation signal?',
        choices: ['One short bell', 'Three long horn blasts', 'Flashing lights', 'A phone call'],
        answer: 1,
      },
    ],
  },
  {
    id: 'o2',
    name: 'Chemical Handling Briefing',
    description: 'Safe handling and storage of chemicals on site.',
    videoUrl: 'https://youtu.be/dQw4w9WgXcQ?si=RRmbs6Wmb1YcVTRZ',
    quiz: [
      {
        id: 'q1',
        question: 'Where must all chemicals be stored?',
        choices: ['Anywhere convenient', 'Designated storage area only', 'Near the exit', 'In personal lockers'],
        answer: 1,
      },
      {
        id: 'q2',
        question: 'What do you do if a chemical spill occurs?',
        choices: ['Ignore it', 'Clean it yourself', 'Alert supervisor immediately', 'Leave the area quietly'],
        answer: 2,
      },
      {
        id: 'q3',
        question: 'Which document lists chemical hazards and safety info?',
        choices: ['Employee handbook', 'SDS / Safety Data Sheet', 'Attendance log', 'Site map'],
        answer: 1,
      },
    ],
  },
  {
    id: 'o3',
    name: 'Fire Safety & Evacuation',
    description: 'Fire prevention, response, and evacuation procedures.',
    videoUrl: 'https://youtu.be/dQw4w9WgXcQ?si=RRmbs6Wmb1YcVTRZ',
    quiz: [
      {
        id: 'q1',
        question: 'What does PASS stand for when using a fire extinguisher?',
        choices: [
          'Pull, Aim, Squeeze, Sweep',
          'Push, Activate, Spray, Stop',
          'Point, Aim, Shoot, Secure',
          'Pull, Alert, Spray, Secure',
        ],
        answer: 0,
      },
      {
        id: 'q2',
        question: 'Where should you assemble after evacuation?',
        choices: ['Nearest exit', 'Designated muster point', 'Parking lot', 'Inside your vehicle'],
        answer: 1,
      },
    ],
  },
  {
    id: 'o4',
    name: 'Site Access Agreement',
    description: 'Rules, conduct, and legal agreements for site access.',
    videoUrl: 'https://youtu.be/dQw4w9WgXcQ?si=RRmbs6Wmb1YcVTRZ',
    quiz: [
      {
        id: 'q1',
        question: 'Photography inside the plant is:',
        choices: ['Allowed anytime', 'Allowed with permit only', 'Never allowed', 'Allowed on weekends'],
        answer: 1,
      },
      {
        id: 'q2',
        question: 'Visitors must be accompanied by:',
        choices: ['Anyone', 'An authorized escort', 'Security only', 'No one needed'],
        answer: 1,
      },
    ],
  },
];

export const people = [
  { id: 'p1', name: 'Juan dela Cruz', type: 'employee', batchIds: ['b1', 'b3'] },
  { id: 'p2', name: 'Maria Santos',   type: 'employee', batchIds: ['b1', 'b2'] },
  { id: 'p3', name: 'Carlo Reyes',    type: 'visitor',  batchIds: ['b2'] },
  { id: 'p4', name: 'Ana Gonzales',   type: 'visitor',  batchIds: ['b1'] },
  { id: 'p5', name: 'Rico Manalo',    type: 'employee', batchIds: ['b3'] },
];

export const batches = [
  {
    id: 'b1',
    orientationId: 'o1',
    name: 'Safety Orientation — Batch 001',
    date: '2025-01-10',
    authorizedBy: 'Admin',
    attendeeIds: ['p1', 'p2', 'p4'],
  },
  {
    id: 'b2',
    orientationId: 'o2',
    name: 'Chemical Handling — Batch 001',
    date: '2025-01-15',
    authorizedBy: 'Admin',
    attendeeIds: ['p2', 'p3'],
  },
  {
    id: 'b3',
    orientationId: 'o3',
    name: 'Fire Safety — Batch 001',
    date: '2025-01-20',
    authorizedBy: 'Admin',
    attendeeIds: ['p1', 'p5'],
  },
];

export const users = [
  { id: 'u1', name: 'Admin User',     email: 'admin@ehss.com',  password: '1234', role: 'admin',   personId: null },
  { id: 'u2', name: 'Guard Reyes',    email: 'guard@ehss.com',  password: '1234', role: 'guard',   personId: null },
  { id: 'u3', name: 'Juan dela Cruz', email: 'juan@ehss.com',   password: '1234', role: 'visitor', personId: 'p1' },
  { id: 'u4', name: 'Maria Santos',   email: 'maria@ehss.com',  password: '1234', role: 'visitor', personId: 'p2' },
  { id: 'u5', name: 'Carlo Reyes',    email: 'carlo@ehss.com',  password: '1234', role: 'visitor', personId: 'p3' },
];

export const orientationSubmissions = [
  {
    id: 's1',
    personId: 'p1',
    orientationId: 'o1',
    videoWatched: true,
    quizScore: 3,
    quizTotal: 3,
    status: 'approved',
    submittedAt: '2025-01-09',
  },
  {
    id: 's2',
    personId: 'p2',
    orientationId: 'o1',
    videoWatched: true,
    quizScore: 2,
    quizTotal: 3,
    status: 'approved',
    submittedAt: '2025-01-09',
  },
  {
    id: 's3',
    personId: 'p3',
    orientationId: 'o2',
    videoWatched: true,
    quizScore: 3,
    quizTotal: 3,
    status: 'pending',
    submittedAt: '2025-01-14',
  },
];

export const entryLogs = [
  { id: 'l1', personId: 'p1', batchId: 'b1', guardName: 'Guard Reyes', timestamp: '2025-01-22 08:14', result: 'authorized' },
  { id: 'l2', personId: 'p3', batchId: 'b2', guardName: 'Guard Reyes', timestamp: '2025-01-22 09:02', result: 'authorized' },
];

export const announcements = [
  { id: 'a1', title: 'New Fire Drill Schedule',      body: 'Fire drill scheduled for Feb 1, 2025 at 9AM.',               date: '2025-01-18' },
  { id: 'a2', title: 'Chemical Handling Refresher',  body: 'All chemical handlers must attend the refresher on Jan 30.', date: '2025-01-17' },
];

export const inbox = [
  { id: 'm1', toPersonId: 'p1', subject: 'Complete your Safety Orientation',          orientationId: 'o1', batchId: 'b1', date: '2025-01-08', read: false, type: 'orientation' },
  { id: 'm2', toPersonId: 'p2', subject: 'Complete your Safety Orientation',          orientationId: 'o1', batchId: 'b1', date: '2025-01-08', read: true,  type: 'orientation' },
  { id: 'm3', toPersonId: 'p2', subject: 'Complete your Chemical Handling Briefing',  orientationId: 'o2', batchId: 'b2', date: '2025-01-13', read: false, type: 'orientation' },
  { id: 'm4', toPersonId: 'p3', subject: 'Complete your Chemical Handling Briefing',  orientationId: 'o2', batchId: 'b2', date: '2025-01-13', read: false, type: 'orientation' },
  { id: 'm5', toPersonId: 'p1', subject: 'Your QR Code — Safety Orientation Batch 001', batchId: 'b1',    date: '2025-01-10', read: false, type: 'qr' },
  { id: 'm6', toPersonId: 'p2', subject: 'Your QR Code — Safety Orientation Batch 001', batchId: 'b1',    date: '2025-01-10', read: true,  type: 'qr' },
];