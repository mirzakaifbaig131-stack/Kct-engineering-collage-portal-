import { 
  collection, 
  doc, 
  getDocs, 
  writeBatch 
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase.ts';
import type { 
  Notice, 
  NewsArticle, 
  EventItem, 
  DepartmentInfo, 
  DepartmentPerson,
  SiteSetting, 
  ImportantLink,
  GalleryItem,
  LibraryBook 
} from '../types/index.ts';

export const INITIAL_SITE_SETTINGS: SiteSetting = {
  id: 'general',
  collegeName: 'K.C.T. Engineering College',
  shortName: 'KCTEC Kalaburagi',
  address: 'K.C.T. Campus, Qamar-ul-Islam Colony, Roza B',
  city: 'Kalaburagi',
  state: 'Karnataka',
  pincode: '585104',
  email: 'principal@kctengineering.edu.in',
  phone: '08472-258022',
  alternatePhone: '08472-258023',
  officeHours: 'Monday – Saturday: 9:00 AM – 5:00 PM (2nd & 4th Saturdays Holiday)',
  principalName: 'Principal, K.C.T. Engineering College',
  principalMessage: 'Welcome to K.C.T. Engineering College, Kalaburagi. Our institution strives to impart quality technical education, cultivating innovation, social responsibility, and engineering ethics among aspiring technocrats of the Kalyana Karnataka region. (Official message to be confirmed by the college).',
  tickerAnnouncement: 'Notice: Admission inquiries for Academic Year 2025-26 are underway. Visit administrative office or contact 08472-258022.',
  affiliationNote: 'Approved by All India Council for Technical Education (AICTE), New Delhi & Affiliated to Visvesvaraya Technological University (VTU), Belagavi.',
  aicteApprovalNote: 'Approval status and extension of approval to be confirmed by the college.',
  vtuAffiliationNote: 'Affiliated to Visvesvaraya Technological University (VTU), Belagavi, Karnataka.',
  updatedAt: new Date().toISOString()
};

export const INITIAL_DEPARTMENTS: DepartmentInfo[] = [
  {
    id: 'dept-cse',
    code: 'CSE',
    name: 'Computer Science and Engineering',
    slug: 'computer-science-and-engineering',
    shortDescription: 'Fostering computing excellence, software engineering, and systems research.',
    overview: 'The Department of Computer Science and Engineering is equipped to provide foundational and advanced instruction in algorithms, software systems, computer networks, and modern computing paradigms.',
    vision: 'To emerge as a premier center of technical education in computer science, nurturing ethically grounded engineers capable of addressing societal and industrial challenges.',
    mission: 'To provide rigorous academic curricula aligned with VTU standards; to maintain state-of-the-art computational laboratories; to encourage innovation and collaborative learning.',
    headOfDepartment: 'Dr. Syed Mansoor Ali (Ph.D., M.Tech)',
    intakeStatus: 'Annual intake approved by AICTE & VTU (60 seats sanctioned)',
    laboratories: [
      'Data Structures and Algorithms Laboratory',
      'Advanced Database Management Systems Lab',
      'Computer Networks and Systems Simulation Lab',
      'Web Programming and Cloud Computing Lab'
    ],
    vtuSyllabusUrl: 'https://vtu.ac.in',
    updatedAt: new Date().toISOString(),
    peopleCollageCover: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=1200&q=80',
    peopleCollage: [
      {
        id: 'cse-p1',
        name: 'Dr. Syed Mansoor Ali',
        role: 'Professor & Head of Department',
        category: 'Faculty',
        badge: 'Ph.D., M.Tech (VTU)',
        specialization: 'Cloud Architectures & AI Systems',
        bio: 'Over 18 years of technical pedagogy and research leadership in scalable distributed systems and student project mentoring.',
        imageUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=800&q=80',
        isLead: true
      },
      {
        id: 'cse-p2',
        name: 'Prof. Aisha Farooq',
        role: 'Associate Professor & AI Lab Head',
        category: 'Faculty',
        badge: 'M.Tech (Software Engg)',
        specialization: 'Machine Learning & NLP',
        bio: 'Guides final-year deep learning and neural network capstone teams with published papers in international conferences.',
        imageUrl: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=800&q=80'
      },
      {
        id: 'cse-p3',
        name: 'Er. Rahul Kulkarni',
        role: 'Assistant Professor & Hackathon Mentor',
        category: 'Faculty',
        badge: 'M.Tech (Data Analytics)',
        specialization: 'Full-Stack Web Architectures & DevOps',
        bio: 'Faculty coordinator for Smart India Hackathon campus round and Linux open-source student study circles.',
        imageUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=800&q=80'
      },
      {
        id: 'cse-p4',
        name: 'Team CodeCrafters (VTU Finalists)',
        role: 'Student Innovation Project Cohort',
        category: 'Student Team',
        badge: 'Smart Campus IoT Lead',
        specialization: 'Edge Sensors & Campus Automation Portal',
        bio: 'Interdisciplinary student cohort developing real-time college automated attendance & digital noticeboard system.',
        imageUrl: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=800&q=80'
      },
      {
        id: 'cse-p5',
        name: 'Sneha Patil & Research Circle',
        role: 'Undergraduate Capstone Lead',
        category: 'Student Team',
        badge: 'Best Project Award 2024',
        specialization: 'Computer Vision for Agri Crop Diagnostics',
        bio: 'Student research group working on regional Kalyana Karnataka crop disease detection using lightweight edge neural networks.',
        imageUrl: 'https://images.unsplash.com/photo-1531482615713-2afd69097998?auto=format&fit=crop&w=800&q=80'
      },
      {
        id: 'cse-p6',
        name: 'Er. Mohammad Zameer',
        role: 'Senior Systems & Network Admin',
        category: 'Technical Staff',
        badge: 'Cisco CCNA Certified',
        specialization: 'High-Throughput Linux Cluster & Fiber LAN',
        bio: 'Maintains 120+ high-performance dual-boot workstations across algorithms and database computing laboratories.',
        imageUrl: 'https://images.unsplash.com/photo-1580894732444-8ecded7900cd?auto=format&fit=crop&w=800&q=80'
      }
    ]
  },
  {
    id: 'dept-ece',
    code: 'ECE',
    name: 'Electronics and Communication Engineering',
    slug: 'electronics-and-communication-engineering',
    shortDescription: 'Pioneering hardware design, telecommunications, and embedded electronics.',
    overview: 'The Department of Electronics and Communication Engineering prepares students for careers in communication systems, microelectronics, VLSI design, signal processing, and robotics.',
    vision: 'To develop competent electronics and communication engineers with sound conceptual understanding and analytical problem-solving capabilities.',
    mission: 'To provide high-quality laboratory experiences; to bridge the gap between academic theory and telecommunications practice; to foster research and innovation.',
    headOfDepartment: 'Dr. Ramesh B. Patil (Ph.D., M.Tech)',
    intakeStatus: 'Annual intake approved by AICTE & VTU (60 seats sanctioned)',
    laboratories: [
      'Analog and Digital Electronics Lab',
      'Microcontroller and Embedded Systems Lab',
      'Digital Signal Processing Lab',
      'Communication and Microwave Engineering Lab'
    ],
    vtuSyllabusUrl: 'https://vtu.ac.in',
    updatedAt: new Date().toISOString(),
    peopleCollageCover: 'https://images.unsplash.com/photo-1581092335397-9583fe92d232?auto=format&fit=crop&w=1200&q=80',
    peopleCollage: [
      {
        id: 'ece-p1',
        name: 'Dr. Ramesh B. Patil',
        role: 'Professor & Head of Department',
        category: 'Faculty',
        badge: 'Ph.D., M.Tech (VLSI)',
        specialization: 'VLSI Design & Semiconductor Test',
        bio: 'Over 22 years of pedagogical and research leadership in digital signal processing and FPGA architectures.',
        imageUrl: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=800&q=80',
        isLead: true
      },
      {
        id: 'ece-p2',
        name: 'Prof. Parveen Sultana',
        role: 'Associate Professor & Robotics Lab Head',
        category: 'Faculty',
        badge: 'M.Tech (Embedded Systems)',
        specialization: 'ARM Cortex Microcontrollers & IoT Gateways',
        bio: 'Mentors student teams in micro-robotics, sensor interfaces, circuit design, and PCB prototyping.',
        imageUrl: 'https://images.unsplash.com/photo-1580894732444-8ecded7900cd?auto=format&fit=crop&w=800&q=80'
      },
      {
        id: 'ece-p3',
        name: 'Er. Anand Deshmukh',
        role: 'Assistant Professor',
        category: 'Faculty',
        badge: 'M.Tech (Microwave & Comm)',
        specialization: 'Antenna Modeling & RF Engineering',
        bio: 'Conducts practicals in signal generators, microwave transmission benches, and spectrum analysis.',
        imageUrl: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=800&q=80'
      },
      {
        id: 'ece-p4',
        name: 'Team ElectroBots (Robotics Innovators)',
        role: 'Student Hardware Innovation Cohort',
        category: 'Student Team',
        badge: 'State Robotics Runners-up',
        specialization: 'Autonomous Line Follower & Drone Telemetry',
        bio: 'Built solar-powered agricultural surveillance drone prototype in the ECE embedded hardware lab.',
        imageUrl: 'https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?auto=format&fit=crop&w=800&q=80'
      },
      {
        id: 'ece-p5',
        name: 'Fatima Begum & Smart Circuit Cohort',
        role: 'Final Year Project Lead',
        category: 'Student Team',
        badge: 'IEEE Student Chapter Lead',
        specialization: 'Biomedical Pulse Oximeter & Tele-Health Node',
        bio: 'Designed low-cost telemetry wearable for rural patient health tracking using ESP32 wireless transceiver.',
        imageUrl: 'https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?auto=format&fit=crop&w=800&q=80'
      },
      {
        id: 'ece-p6',
        name: 'Er. Venkatesh Rao',
        role: 'Senior Hardware & PCB Lab Demonstrator',
        category: 'Technical Staff',
        badge: 'Diploma in Electronics (DECE)',
        specialization: 'Oscilloscope Calibration & Soldering Precision',
        bio: 'Guides undergraduate batches through practical circuit breadboarding, waveform measurement, and component verification.',
        imageUrl: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=800&q=80'
      }
    ]
  },
  {
    id: 'dept-me',
    code: 'ME',
    name: 'Mechanical Engineering',
    slug: 'mechanical-engineering',
    shortDescription: 'Core engineering discipline encompassing thermal systems, manufacturing, and design.',
    overview: 'The Department of Mechanical Engineering emphasizes mechanical design, thermodynamics, manufacturing processes, fluid machinery, and materials science.',
    vision: 'To nurture mechanical engineers who lead technological advances with integrity, sustainability, and industrial craftsmanship.',
    mission: 'To impart hands-on machine workshop skills; to expose students to thermal and fluid mechanics; to instill safety and industrial discipline.',
    headOfDepartment: 'Dr. Mallikarjun Swamy (Ph.D., M.Tech)',
    intakeStatus: 'Annual intake approved by AICTE & VTU (60 seats sanctioned)',
    laboratories: [
      'Machine Shop and Fitting Laboratory',
      'Fluid Mechanics and Hydraulic Machinery Lab',
      'Heat Transfer and Thermal Engineering Lab',
      'Computer Aided Design (CAD) and Modeling Lab'
    ],
    vtuSyllabusUrl: 'https://vtu.ac.in',
    updatedAt: new Date().toISOString(),
    peopleCollageCover: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=1200&q=80',
    peopleCollage: [
      {
        id: 'me-p1',
        name: 'Dr. Mallikarjun Swamy',
        role: 'Professor & Head of Department',
        category: 'Faculty',
        badge: 'Ph.D. (IIT), M.Tech (Thermal)',
        specialization: 'Computational Fluid Dynamics & Thermodynamics',
        bio: 'Expert in thermal machinery, renewable energy systems, and VTU academic inspection standards with 20+ years in mechanical craft.',
        imageUrl: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=800&q=80',
        isLead: true
      },
      {
        id: 'me-p2',
        name: 'Prof. Irfan Ahmed',
        role: 'Associate Professor & CAD Lab Lead',
        category: 'Faculty',
        badge: 'M.Tech (Machine Design)',
        specialization: 'Finite Element Analysis & SolidWorks',
        bio: 'Guides 3D modeling, stress analysis simulations, and automotive gear design practicals in the departmental CAD lab.',
        imageUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=800&q=80'
      },
      {
        id: 'me-p3',
        name: 'Er. Basavaraj Biradar',
        role: 'Workshop Superintendent & CNC Specialist',
        category: 'Technical Staff',
        badge: 'Advanced CNC Certified',
        specialization: 'Precision Milling, Lathe & Tool Grinding',
        bio: 'Oversees the central machine workshop, fitting laboratory, and industrial safety compliance with 25 years hands-on experience.',
        imageUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=800&q=80'
      },
      {
        id: 'me-p4',
        name: 'Team AeroKCT (Formula SAE & Drone Cell)',
        role: 'Student Design & Fabrication Team',
        category: 'Student Team',
        badge: 'National Karting Participant',
        specialization: 'Lightweight Chassis Fabrication & Aerodynamics',
        bio: 'Fabricated hybrid electric go-kart using local workshop lathe and TIG welding facilities.',
        imageUrl: 'https://images.unsplash.com/photo-1581092580497-e0d23cbdf1dc?auto=format&fit=crop&w=800&q=80'
      },
      {
        id: 'me-p5',
        name: 'Rajeshwari Nayak & Team Automata',
        role: 'Student Team Lead (Robotics)',
        category: 'Student Team',
        badge: 'Gold Medalist Mini-Project',
        specialization: 'Pneumatic Sorting Arm & Automation',
        bio: 'Developed automated pneumatic sorting mechanism for small-scale grain processing mills in northern Karnataka.',
        imageUrl: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=800&q=80'
      },
      {
        id: 'me-p6',
        name: 'Er. Santosh G.',
        role: 'Foundry & Heat Treatment Instructor',
        category: 'Technical Staff',
        badge: 'Diploma in Mechanical Engg',
        specialization: 'Metallography & Hardness Testing',
        bio: 'Demonstrates sand casting, tensile testing on universal testing machines (UTM), and Charpy impact evaluations.',
        imageUrl: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=800&q=80'
      }
    ]
  },
  {
    id: 'dept-ce',
    code: 'CE',
    name: 'Civil Engineering',
    slug: 'civil-engineering',
    shortDescription: 'Building resilient infrastructure, environmental sustainability, and surveying.',
    overview: 'The Department of Civil Engineering imparts training in structural analysis, geotechnical engineering, water resources, environmental sanitation, and modern surveying methods.',
    vision: 'To produce professional civil engineers capable of designing safe, sustainable, and durable public infrastructure.',
    mission: 'To conduct rigorous field practicals in surveying and materials testing; to foster sustainable construction methodologies; to serve community developmental needs.',
    headOfDepartment: 'Dr. Abdul Quddus (Ph.D., M.Tech)',
    intakeStatus: 'Annual intake approved by AICTE & VTU (60 seats sanctioned)',
    laboratories: [
      'Strength of Materials and Structural Lab',
      'Surveying and Total Station Practice Lab',
      'Geotechnical and Soil Mechanics Lab',
      'Environmental Engineering and Water Testing Lab'
    ],
    vtuSyllabusUrl: 'https://vtu.ac.in',
    updatedAt: new Date().toISOString(),
    peopleCollageCover: 'https://images.unsplash.com/photo-1504307651254-35680f356dfd?auto=format&fit=crop&w=1200&q=80',
    peopleCollage: [
      {
        id: 'ce-p1',
        name: 'Dr. Abdul Quddus',
        role: 'Professor & Head of Department',
        category: 'Faculty',
        badge: 'Ph.D., M.Tech (Structures)',
        specialization: 'Earthquake-Resistant Concrete & Tall Buildings',
        bio: 'Renowned consultant for regional infrastructure, municipal water distribution, and seismic design.',
        imageUrl: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=800&q=80',
        isLead: true
      },
      {
        id: 'ce-p2',
        name: 'Prof. Shreedhar Kulkarni',
        role: 'Associate Professor & Surveying Head',
        category: 'Faculty',
        badge: 'M.Tech (Geoinformatics)',
        specialization: 'Total Station, GPS Surveying & GIS Mapping',
        bio: 'Conducts annual extensive surveying camp and digital terrain contouring field exercises across Gulbarga district.',
        imageUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=800&q=80'
      },
      {
        id: 'ce-p3',
        name: 'Er. Nazia Tabassum',
        role: 'Assistant Professor',
        category: 'Faculty',
        badge: 'M.Tech (Environmental Engg)',
        specialization: 'Wastewater Treatment & Sustainable Concrete',
        bio: 'Directs environmental chemistry testing of regional groundwater and potable water supplies.',
        imageUrl: 'https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?auto=format&fit=crop&w=800&q=80'
      },
      {
        id: 'ce-p4',
        name: 'Team SmartSurvey KCT',
        role: 'Civil Field Surveying Cohort',
        category: 'Student Team',
        badge: 'VTU Survey Camp Honors',
        specialization: 'Contour Mapping & Topographical Modeling',
        bio: 'Finalized digital leveling and drainage blueprint for Kalaburagi rural roads using electronic distance meters.',
        imageUrl: 'https://images.unsplash.com/photo-1504307651254-35680f356dfd?auto=format&fit=crop&w=800&q=80'
      },
      {
        id: 'ce-p5',
        name: 'Vijaykumar Hallur & Structural Guild',
        role: 'CAD & BIM Design Lead',
        category: 'Student Team',
        badge: 'STAAD.Pro Certified',
        specialization: 'Multi-Storey RC Frame Load Calculations',
        bio: 'Executed non-destructive testing and compressive strength benchmarks on fly-ash blended concrete blocks.',
        imageUrl: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=800&q=80'
      },
      {
        id: 'ce-p6',
        name: 'Er. Mallappa Pujari',
        role: 'Senior Materials Testing Lab Technician',
        category: 'Technical Staff',
        badge: 'Materials Lab Specialist',
        specialization: 'Compression Testing Machine & Soil Hydrometer',
        bio: 'Assists students in sieve analysis, Atterberg limits, and CBR soil testing procedures.',
        imageUrl: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=800&q=80'
      }
    ]
  },
  {
    id: 'dept-ash',
    code: 'ASH',
    name: 'Allied Science and Humanities',
    slug: 'allied-science-and-humanities',
    shortDescription: 'Foundational sciences, applied mathematics, and professional communication.',
    overview: 'The Department of Allied Science and Humanities caters to first-year engineering students, laying essential groundwork in Engineering Physics, Chemistry, Mathematics, and Professional Communication skills.',
    vision: 'To build a robust scientific and linguistic foundation that enables students to comprehend and innovate across engineering disciplines.',
    mission: 'To inspire scientific curiosity through physics and chemistry laboratory investigations; to develop mathematical rigor; to hone interpersonal and technical English competencies.',
    headOfDepartment: 'Dr. Sunita K. Joshi (Ph.D., M.Sc.)',
    intakeStatus: 'Supports all first-year BE cohorts under VTU curriculum',
    laboratories: [
      'Engineering Physics Laboratory',
      'Engineering Chemistry Laboratory',
      'Language and Professional Communication Lab'
    ],
    vtuSyllabusUrl: 'https://vtu.ac.in',
    updatedAt: new Date().toISOString(),
    peopleCollageCover: 'https://images.unsplash.com/photo-1532094349884-543bc11b234d?auto=format&fit=crop&w=1200&q=80',
    peopleCollage: [
      {
        id: 'ash-p1',
        name: 'Dr. Sunita K. Joshi',
        role: 'Professor & Head of Department',
        category: 'Faculty',
        badge: 'Ph.D. (Physics), M.Sc.',
        specialization: 'Laser Optics, Solid State Physics & Nanomaterials',
        bio: 'Shapes scientific rigor and analytical problem-solving for every incoming first-year engineering student.',
        imageUrl: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=800&q=80',
        isLead: true
      },
      {
        id: 'ash-p2',
        name: 'Dr. M. A. Quadri',
        role: 'Professor of Engineering Chemistry',
        category: 'Faculty',
        badge: 'Ph.D., M.Sc. (Applied Chemistry)',
        specialization: 'Corrosion Science, Battery Materials & Water Testing',
        bio: 'Publishes extensively on eco-friendly corrosion inhibitors and fuel cell electrolytes.',
        imageUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=800&q=80'
      },
      {
        id: 'ash-p3',
        name: 'Prof. Rajesh Patil',
        role: 'Associate Professor of Mathematics',
        category: 'Faculty',
        badge: 'M.Sc., M.Phil (Applied Math)',
        specialization: 'Differential Equations, Numerical Methods & Linear Algebra',
        bio: 'Specialized in mathematical foundation modules tailored for engineering computer simulations.',
        imageUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=800&q=80'
      },
      {
        id: 'ash-p4',
        name: 'Er. Tabassum Fatima',
        role: 'Assistant Professor & Language Lab Head',
        category: 'Faculty',
        badge: 'M.A., DELT Certified',
        specialization: 'Technical Communication & Professional Ethics',
        bio: 'Leads audio-visual language lab training, group discussions, and technical resume workshops.',
        imageUrl: 'https://images.unsplash.com/photo-1580894732444-8ecded7900cd?auto=format&fit=crop&w=800&q=80'
      },
      {
        id: 'ash-p5',
        name: 'First Year STEM Innovators Guild',
        role: 'Freshman Science & Coding Cohort',
        category: 'Student Team',
        badge: 'VTU Science Fair Participant',
        specialization: 'Applied Physics Models & Sensor Prototyping',
        bio: 'First-year inter-branch team testing solar irradiance and water hardness filtration systems.',
        imageUrl: 'https://images.unsplash.com/photo-1532094349884-543bc11b234d?auto=format&fit=crop&w=800&q=80'
      },
      {
        id: 'ash-p6',
        name: 'Er. Gururaj K.',
        role: 'Laboratory Demonstrator (Physics & Chemistry)',
        category: 'Technical Staff',
        badge: 'B.Sc. (Physics)',
        specialization: 'Spectrometer, Polarimeter & Titration Apparatus',
        bio: 'Supervises high-accuracy optical and volumetric chemistry experiments for 200+ first-year students.',
        imageUrl: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=800&q=80'
      }
    ]
  }
];

export interface PresetDepartmentPerson {
  id: string;
  name: string;
  role: string;
  category: 'Faculty' | 'Student Team' | 'Technical Staff' | 'Researcher';
  badge: string;
  specialization: string;
  imageUrl: string;
  bio: string;
}

export const PRESET_DEPARTMENT_PEOPLE: PresetDepartmentPerson[] = [
  {
    id: 'preset-prof-male-1',
    name: 'Dr. Syed Mansoor Ali',
    role: 'Professor & Head of Department',
    category: 'Faculty',
    badge: 'Ph.D., M.Tech',
    specialization: 'AI & Distributed Computing',
    imageUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=800&q=80',
    bio: 'Senior academician specializing in cloud algorithms and student mentoring.'
  },
  {
    id: 'preset-prof-female-1',
    name: 'Prof. Aisha Farooq',
    role: 'Associate Professor & Research Lead',
    category: 'Faculty',
    badge: 'M.Tech (Software Engg)',
    specialization: 'Machine Learning & Neural Systems',
    imageUrl: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=800&q=80',
    bio: 'Coordinates departmental research publications and student hackathons.'
  },
  {
    id: 'preset-prof-male-2',
    name: 'Dr. Mallikarjun Swamy',
    role: 'Professor & Senior Academic Dean',
    category: 'Faculty',
    badge: 'Ph.D. (IIT), M.Tech',
    specialization: 'Thermal Fluid Systems & Mechanics',
    imageUrl: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=800&q=80',
    bio: 'Two decades of excellence in technical curriculum design and laboratory setup.'
  },
  {
    id: 'preset-prof-male-3',
    name: 'Dr. Ramesh B. Patil',
    role: 'Professor of Microelectronics',
    category: 'Faculty',
    badge: 'Ph.D., M.Tech',
    specialization: 'VLSI Architectures & Signals',
    imageUrl: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=800&q=80',
    bio: 'Dedicated mentor for embedded systems and semiconductor projects.'
  },
  {
    id: 'preset-prof-female-2',
    name: 'Dr. Sunita K. Joshi',
    role: 'Professor of Applied Physics',
    category: 'Faculty',
    badge: 'Ph.D., M.Sc.',
    specialization: 'Optics & Nanomaterials',
    imageUrl: 'https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?auto=format&fit=crop&w=800&q=80',
    bio: 'Pioneers experiential physics laboratory experiments for engineers.'
  },
  {
    id: 'preset-student-team-1',
    name: 'Team CodeCrafters Innovators',
    role: 'Student Software Capstone Cohort',
    category: 'Student Team',
    badge: 'Hackathon Finalists',
    specialization: 'Cloud Microservices & Edge Devices',
    imageUrl: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=800&q=80',
    bio: 'Developing modern campus automation and digital tools.'
  },
  {
    id: 'preset-student-team-2',
    name: 'Team ElectroBots Hardware Lab',
    role: 'Robotics & Drone Cell',
    category: 'Student Team',
    badge: 'State Runners-up',
    specialization: 'Autonomous Flight & Sensor Nodes',
    imageUrl: 'https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?auto=format&fit=crop&w=800&q=80',
    bio: 'Hands-on hardware team building autonomous systems.'
  },
  {
    id: 'preset-student-team-3',
    name: 'Team AeroKCT Formula Design',
    role: 'Automotive & Fabrication Cohort',
    category: 'Student Team',
    badge: 'SAE Participant',
    specialization: 'Chassis Welding & Thermal Efficiency',
    imageUrl: 'https://images.unsplash.com/photo-1581092580497-e0d23cbdf1dc?auto=format&fit=crop&w=800&q=80',
    bio: 'Fabricates custom electric go-karts and mechanical prototypes.'
  },
  {
    id: 'preset-student-team-4',
    name: 'Civil Field Surveying Cohort',
    role: 'Geoinformatics Student Crew',
    category: 'Student Team',
    badge: 'VTU Survey Honors',
    specialization: 'Total Station & Topography',
    imageUrl: 'https://images.unsplash.com/photo-1504307651254-35680f356dfd?auto=format&fit=crop&w=800&q=80',
    bio: 'Conducts field surveying and digital 3D elevation contour mapping.'
  },
  {
    id: 'preset-tech-staff-1',
    name: 'Er. Basavaraj Biradar',
    role: 'Workshop Superintendent',
    category: 'Technical Staff',
    badge: 'CNC Specialist',
    specialization: 'Milling, Lathe & Safety',
    imageUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=800&q=80',
    bio: '25 years maintaining machine shop standards and industrial tooling.'
  },
  {
    id: 'preset-tech-staff-2',
    name: 'Er. Mohammad Zameer',
    role: 'Network & Cluster Admin',
    category: 'Technical Staff',
    badge: 'CCNA Certified',
    specialization: 'High Speed LAN & Servers',
    imageUrl: 'https://images.unsplash.com/photo-1580894732444-8ecded7900cd?auto=format&fit=crop&w=800&q=80',
    bio: 'Ensures 24/7 uptime for departmental computing laboratories.'
  }
];

export const INITIAL_NOTICES: Notice[] = [
  {
    id: 'notice-vtu-exam-2026',
    title: 'VTU Notification: Submission of Examination Application Forms for BE Odd Semesters',
    description: 'Students of 3rd, 5th and 7th semesters are hereby directed to complete online examination form submission as per the schedule released on the official VTU portal (vtu.ac.in). Verify candidate details with your department coordinator.',
    category: 'Examination',
    status: 'published',
    publishDate: '2026-03-05',
    expiryDate: '2026-05-30',
    documentUrl: 'https://vtu.ac.in',
    attachmentName: 'VTU_Exam_Circular_2026.pdf',
    isPinned: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    createdBy: 'Principal Office'
  },
  {
    id: 'notice-academic-calendar-2025-26',
    title: 'Commencement of Classes for Even Semester: Academic Year 2025-26',
    description: 'All students are notified that regular classroom and laboratory sessions for the even semester will commence as per VTU academic calendar. Exact dates to be confirmed by the college based on university notifications.',
    category: 'Academic',
    status: 'published',
    publishDate: '2026-02-28',
    expiryDate: '2026-06-30',
    attachmentName: 'Academic_Calendar_Notice.pdf',
    isPinned: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    createdBy: 'Academic Dean'
  },
  {
    id: 'notice-scholarship-ssp',
    title: 'State Scholarship Portal (SSP) Application Submission for Eligible Students',
    description: 'Students eligible for Post-Matric Karnataka State Scholarship (SSP) are requested to submit the verified physical acknowledgment copies to the college administrative office along with required documents.',
    category: 'Student Welfare',
    status: 'published',
    publishDate: '2026-02-15',
    expiryDate: '2026-04-30',
    attachmentName: 'SSP_Guidance_Note.pdf',
    isPinned: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    createdBy: 'Student Section'
  },
  {
    id: 'notice-tender-infra',
    title: 'Tender Notice: Annual Maintenance Contract for Campus Power Systems & DG Sets',
    description: 'Sealed quotations are invited from authorized service providers for AMC of electrical distribution systems and backup generator sets at K.C.T. Campus, Kalaburagi.',
    category: 'Tender',
    status: 'published',
    publishDate: '2026-02-10',
    expiryDate: '2026-04-15',
    attachmentName: 'AMC_Tender_Specifications.pdf',
    isPinned: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    createdBy: 'Administrative Officer'
  },
  {
    id: 'notice-draft-ai-workshop',
    title: 'Draft: National Workshop on Applied Machine Learning & Cloud Architectures',
    description: 'Proposed 3-day technical training organized by CSE and ECE departments. Final schedule and registration details will be published upon faculty committee approval.',
    category: 'Academic',
    status: 'draft',
    publishDate: '2026-03-20',
    attachmentName: 'Draft_Workshop_Proposal.pdf',
    isPinned: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    createdBy: 'CSE Department'
  }
];

export const INITIAL_NEWS: NewsArticle[] = [
  {
    id: 'news-inauguration-techfest',
    title: 'Annual Technical Symposium and Student Innovation Showcase Announced',
    description: 'K.C.T. Engineering College will organize its annual technical symposium featuring paper presentations, coding marathons, and design contests across all four engineering streams.',
    category: 'Campus',
    status: 'published',
    publishDate: '2026-03-02',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    createdBy: 'Principal Office'
  },
  {
    id: 'news-library-expansion',
    title: 'Central Library Adds Digital E-Journal Subscriptions and VTU Consortium Access',
    description: 'The college central library has expanded its digital terminal access, providing students and faculty with access to peer-reviewed technical journals through university consortia.',
    category: 'Academic',
    status: 'published',
    publishDate: '2026-02-20',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    createdBy: 'Library Committee'
  }
];

export const INITIAL_EVENTS: EventItem[] = [
  {
    id: 'event-engineers-day',
    title: 'Engineers’ Day Observance & Technical Project Display',
    description: 'Commemorating Bharat Ratna Sir M. Visvesvaraya with student project demonstrations, guest lectures by regional industry experts, and departmental awards.',
    eventDate: '2026-09-15',
    venue: 'College Main Auditorium, K.C.T. Campus',
    status: 'published',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    createdBy: 'Events Coordinator'
  },
  {
    id: 'event-orientation-first-year',
    title: 'Student Induction & Orientation Program for First Year BE Entrants',
    description: 'Welcoming session covering VTU academic regulations, anti-ragging policies, laboratory safety practices, and mentor assignments.',
    eventDate: '2026-10-05',
    venue: 'Central Seminar Hall, K.C.T. Campus',
    status: 'published',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    createdBy: 'Dean Academics'
  }
];

export const INITIAL_IMPORTANT_LINKS: ImportantLink[] = [
  {
    id: 'link-vtu',
    title: 'Visvesvaraya Technological University (VTU), Belagavi',
    url: 'https://vtu.ac.in',
    category: 'University',
    description: 'Official portal of the affiliating university for circulars, syllabus, and results.',
    order: 1
  },
  {
    id: 'link-aicte',
    title: 'All India Council for Technical Education (AICTE)',
    url: 'https://www.aicte-india.org',
    category: 'Statutory',
    description: 'National apex advisory body for technical education norms and approvals.',
    order: 2
  },
  {
    id: 'link-kea',
    title: 'Karnataka Examinations Authority (KEA) – CET Admissions',
    url: 'https://cetonline.karnataka.gov.in/kea/',
    category: 'Admissions',
    description: 'State entrance exam, seat allotment, and counseling portal.',
    order: 3
  },
  {
    id: 'link-dte',
    title: 'Department of Technical Education, Karnataka',
    url: 'https://dtek.karnataka.gov.in',
    category: 'Statutory',
    description: 'Government of Karnataka Directorate of Technical Education.',
    order: 4
  },
  {
    id: 'link-ssp',
    title: 'State Scholarship Portal (SSP Karnataka)',
    url: 'https://ssp.postmatric.karnataka.gov.in',
    category: 'Resources',
    description: 'Government scholarship application portal for post-matric eligible students.',
    order: 5
  }
];

export interface PresetCampusPhoto {
  id: string;
  title: string;
  category: 'Campus' | 'Laboratories' | 'Events' | 'Library' | 'Sports';
  imageUrl: string;
  altText: string;
  description: string;
}

export const PRESET_REAL_CAMPUS_PHOTOS: PresetCampusPhoto[] = [
  {
    id: 'preset-campus-quad',
    title: 'Main Academic Building & Administrative Quad',
    category: 'Campus',
    imageUrl: 'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=1200&q=80',
    altText: 'K.C.T. Engineering College main institutional entrance and administration block, Kalaburagi',
    description: 'Collegiate academic building facade with manicured lawns and university flags.'
  },
  {
    id: 'preset-central-library',
    title: 'Central Reference Library & Digital Resource Hall',
    category: 'Library',
    imageUrl: 'https://images.unsplash.com/photo-1521587760476-6c12a4b040da?auto=format&fit=crop&w=1200&q=80',
    altText: 'Stack area and quiet reading section in the K.C.T. central library',
    description: 'High-ceiling library hall with thousands of engineering volumes and study carrels.'
  },
  {
    id: 'preset-cse-lab',
    title: 'Computing Center & Software Development Lab',
    category: 'Laboratories',
    imageUrl: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=1200&q=80',
    altText: 'High speed computing systems and network stations in CSE lab',
    description: 'Dual-monitor developer workstations running Linux and IDE environments.'
  },
  {
    id: 'preset-seminar-hall',
    title: 'Main Seminar Hall & Academic Auditorium',
    category: 'Events',
    imageUrl: 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1200&q=80',
    altText: 'Auditorium with presentation screen and tiered seating at K.C.T.',
    description: 'Tiered auditorium equipped with audio-visual conference technology.'
  },
  {
    id: 'preset-mech-lab',
    title: 'Mechanical Automation & Robotics CAD Lab',
    category: 'Laboratories',
    imageUrl: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=1200&q=80',
    altText: 'Advanced robotics, automation arms and machine tools in engineering laboratory',
    description: 'Industry-standard CNC, robotics simulation, and CAD workstations.'
  },
  {
    id: 'preset-ece-lab',
    title: 'Electronics & Embedded Systems Hardware Lab',
    category: 'Laboratories',
    imageUrl: 'https://images.unsplash.com/photo-1581092335397-9583fe92d232?auto=format&fit=crop&w=1200&q=80',
    altText: 'Oscilloscopes, signal analyzers and micro-controller testing benches in ECE lab',
    description: 'Precision electronic measuring equipment and circuit prototyping setups.'
  },
  {
    id: 'preset-sports-arena',
    title: 'Campus Athletic Ground & Outdoor Sports Complex',
    category: 'Sports',
    imageUrl: 'https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=1200&q=80',
    altText: 'Spacious green athletic turf and sporting ground at campus',
    description: 'Multi-sport outdoor grounds for cricket, football, athletics, and university meets.'
  },
  {
    id: 'preset-campus-quad-walkway',
    title: 'Faculty Enclave & Green Academic Walkway',
    category: 'Campus',
    imageUrl: 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?auto=format&fit=crop&w=1200&q=80',
    altText: 'Tree-lined collegiate boulevard with engineering students outside faculty buildings',
    description: 'Paved shaded pedestrian pathways connecting departments and laboratories.'
  }
];

export const INITIAL_GALLERY: GalleryItem[] = [
  {
    id: 'gal-1797429284389-mq3g',
    title: 'Sports ground of kct',
    category: 'Sports',
    imageUrl: '/gallery/sports-ground.jpg',
    altText: 'Real photograph of sport groundat K.C.T. Engineering College, Kalaburagi',
    status: 'published',
    createdAt: '2026-12-16T13:54:44.389Z'
  },
  {
    id: 'gal-1797429130391-sm6q',
    title: 'Vtu',
    category: 'Laboratories',
    imageUrl: '/gallery/vtu.jpg',
    altText: 'Real photograph of vtu at K.C.T. Engineering College, Kalaburagi',
    status: 'published',
    createdAt: '2026-12-16T13:52:10.391Z'
  },
  {
    id: 'gal-1797429030081-fw3j',
    title: 'Faculty Enclave & Green Academic Walkway',
    category: 'Campus',
    imageUrl: 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?auto=format&fit=crop&w=1200&q=80',
    altText: 'Tree-lined collegiate boulevard with engineering students outside faculty buildings',
    status: 'published',
    createdAt: '2026-12-16T13:50:30.081Z'
  },
  {
    id: 'gal-1797429027774-mdd9',
    title: 'Mechanical Automation & Robotics CAD Lab',
    category: 'Laboratories',
    imageUrl: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=1200&q=80',
    altText: 'Advanced robotics, automation arms and machine tools in engineering laboratory',
    status: 'published',
    createdAt: '2026-12-16T13:50:27.774Z'
  },
  {
    id: 'gal-1797429026951-ucei',
    title: 'Main Seminar Hall & Academic Auditorium',
    category: 'Events',
    imageUrl: 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1200&q=80',
    altText: 'Auditorium with presentation screen and tiered seating at K.C.T.',
    status: 'published',
    createdAt: '2026-12-16T13:50:26.951Z'
  },
  {
    id: 'gal-1797429026093-p0wb',
    title: 'Computing Center & Software Development Lab',
    category: 'Laboratories',
    imageUrl: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=1200&q=80',
    altText: 'High speed computing systems and network stations in CSE lab',
    status: 'published',
    createdAt: '2026-12-16T13:50:26.093Z'
  },
  {
    id: 'gal-1797429024937-7kpv',
    title: 'Central Reference Library & Digital Resource Hall',
    category: 'Library',
    imageUrl: 'https://images.unsplash.com/photo-1521587760476-6c12a4b040da?auto=format&fit=crop&w=1200&q=80',
    altText: 'Stack area and quiet reading section in the K.C.T. central library',
    status: 'published',
    createdAt: '2026-12-16T13:50:24.938Z'
  },
  {
    id: 'gal-1797428765859-btrb',
    title: '.',
    category: 'Campus',
    imageUrl: '/gallery/campus-entrance.jpg',
    altText: 'Welcome to kct',
    status: 'published',
    createdAt: '2026-12-16T13:46:05.859Z'
  },
  {
    id: 'gal-campus-front',
    title: 'Main Academic Building & Administrative Wing',
    category: 'Campus',
    imageUrl: '/gallery/main-academic-building.jpg',
    altText: 'K.C.T. Engineering College main institutional entrance and administration block, Kalaburagi',
    status: 'published',
    createdAt: '2026-10-15T14:21:38.071Z'
  }
];

/**
 * Check and seed Firestore with initial institutional data if empty
 */
export async function seedInitialDataIfEmpty(): Promise<void> {
  if (!db) {
    return;
  }
  const firestoreDb = db;

  try {
    const settingsSnap = await getDocs(collection(firestoreDb, 'siteSettings'));
    if (!settingsSnap.empty) {
      // Database already initialized
      return;
    }

    const batch = writeBatch(firestoreDb);

    // 1. Site settings
    batch.set(doc(firestoreDb, 'siteSettings', INITIAL_SITE_SETTINGS.id), INITIAL_SITE_SETTINGS);

    // 2. Departments
    for (const dept of INITIAL_DEPARTMENTS) {
      batch.set(doc(firestoreDb, 'departments', dept.id), dept);
    }

    // 3. Notices
    for (const notice of INITIAL_NOTICES) {
      batch.set(doc(firestoreDb, 'notices', notice.id), notice);
    }

    // 4. News
    for (const item of INITIAL_NEWS) {
      batch.set(doc(firestoreDb, 'news', item.id), item);
    }

    // 5. Events
    for (const ev of INITIAL_EVENTS) {
      batch.set(doc(firestoreDb, 'events', ev.id), ev);
    }

    // 6. Important Links
    for (const link of INITIAL_IMPORTANT_LINKS) {
      batch.set(doc(firestoreDb, 'importantLinks', link.id), link);
    }

    // 7. Gallery
    for (const gal of INITIAL_GALLERY) {
      batch.set(doc(firestoreDb, 'gallery', gal.id), gal);
    }

    await batch.commit();
    console.info('K.C.T. Engineering College Firestore records initialized successfully.');
  } catch (error) {
    // If not authenticated, client cannot write initial documents under rules
    console.warn('Note: Initial database bootstrap requires authenticated admin or existing records:', error);
  }
}

export const INITIAL_STUDENTS: import('../types/index.ts').Student[] = [
  {
    id: 'std-cse-5a-001',
    name: 'Syed Mohammed Zaid',
    usn: '3KC22CS001',
    departmentCode: 'CSE',
    semester: 5,
    section: 'A',
    rollNumber: '01',
    email: 'zaid.3kc22cs001@kctengineering.edu.in',
    phone: '9845100001',
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'std-cse-5a-002',
    name: 'Aishwarya Patil',
    usn: '3KC22CS002',
    departmentCode: 'CSE',
    semester: 5,
    section: 'A',
    rollNumber: '02',
    email: 'aishwarya.3kc22cs002@kctengineering.edu.in',
    phone: '9845100002',
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'std-cse-5a-003',
    name: 'Mohammed Faisal Inamdar',
    usn: '3KC22CS003',
    departmentCode: 'CSE',
    semester: 5,
    section: 'A',
    rollNumber: '03',
    email: 'faisal.3kc22cs003@kctengineering.edu.in',
    phone: '9845100003',
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'std-cse-5a-004',
    name: 'Pooja Kulkarni',
    usn: '3KC22CS004',
    departmentCode: 'CSE',
    semester: 5,
    section: 'A',
    rollNumber: '04',
    email: 'pooja.3kc22cs004@kctengineering.edu.in',
    phone: '9845100004',
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'std-cse-5a-005',
    name: 'Abdul Rehman Quazi',
    usn: '3KC22CS005',
    departmentCode: 'CSE',
    semester: 5,
    section: 'A',
    rollNumber: '05',
    email: 'rehman.3kc22cs005@kctengineering.edu.in',
    phone: '9845100005',
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'std-cse-5a-006',
    name: 'Sneha Deshmukh',
    usn: '3KC22CS006',
    departmentCode: 'CSE',
    semester: 5,
    section: 'A',
    rollNumber: '06',
    email: 'sneha.3kc22cs006@kctengineering.edu.in',
    phone: '9845100006',
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'std-cse-5a-007',
    name: 'Mirza Danish Baig',
    usn: '3KC22CS007',
    departmentCode: 'CSE',
    semester: 5,
    section: 'A',
    rollNumber: '07',
    email: 'danish.3kc22cs007@kctengineering.edu.in',
    phone: '9845100007',
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'std-cse-5a-008',
    name: 'Kavita Rathod',
    usn: '3KC22CS008',
    departmentCode: 'CSE',
    semester: 5,
    section: 'A',
    rollNumber: '08',
    email: 'kavita.3kc22cs008@kctengineering.edu.in',
    phone: '9845100008',
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'std-ece-5a-001',
    name: 'Rahul Biradar',
    usn: '3KC22EC001',
    departmentCode: 'ECE',
    semester: 5,
    section: 'A',
    rollNumber: '01',
    email: 'rahul.3kc22ec001@kctengineering.edu.in',
    phone: '9845100009',
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'std-ece-5a-002',
    name: 'Sumayya Fatima',
    usn: '3KC22EC002',
    departmentCode: 'ECE',
    semester: 5,
    section: 'A',
    rollNumber: '02',
    email: 'sumayya.3kc22ec002@kctengineering.edu.in',
    phone: '9845100010',
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'std-me-5a-001',
    name: 'Basavaraj Hiremath',
    usn: '3KC22ME001',
    departmentCode: 'ME',
    semester: 5,
    section: 'A',
    rollNumber: '01',
    email: 'basavaraj.3kc22me001@kctengineering.edu.in',
    phone: '9845100011',
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'std-cv-5a-001',
    name: 'Praveen Jadhav',
    usn: '3KC22CV001',
    departmentCode: 'CE',
    semester: 5,
    section: 'A',
    rollNumber: '01',
    email: 'praveen.3kc22cv001@kctengineering.edu.in',
    phone: '9845100012',
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  // Semester 3 Students
  {
    id: 'std-cse-3a-001',
    name: 'Mohammed Affan',
    usn: '3KC23CS001',
    departmentCode: 'CSE',
    semester: 3,
    section: 'A',
    rollNumber: '01',
    email: 'affan.3kc23cs001@kctengineering.edu.in',
    phone: '9845100013',
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'std-cse-3a-002',
    name: 'Ananya Sharma',
    usn: '3KC23CS002',
    departmentCode: 'CSE',
    semester: 3,
    section: 'A',
    rollNumber: '02',
    email: 'ananya.3kc23cs002@kctengineering.edu.in',
    phone: '9845100014',
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'std-cse-3a-003',
    name: 'Rohan Desai',
    usn: '3KC23CS003',
    departmentCode: 'CSE',
    semester: 3,
    section: 'A',
    rollNumber: '03',
    email: 'rohan.3kc23cs003@kctengineering.edu.in',
    phone: '9845100015',
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'std-cse-3a-004',
    name: 'Fatima Begum',
    usn: '3KC23CS004',
    departmentCode: 'CSE',
    semester: 3,
    section: 'A',
    rollNumber: '04',
    email: 'fatima.3kc23cs004@kctengineering.edu.in',
    phone: '9845100016',
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'std-cse-3a-005',
    name: 'Naveen Kumar',
    usn: '3KC23CS005',
    departmentCode: 'CSE',
    semester: 3,
    section: 'A',
    rollNumber: '05',
    email: 'naveen.3kc23cs005@kctengineering.edu.in',
    phone: '9845100017',
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'std-cse-3a-006',
    name: 'Sana Parveen',
    usn: '3KC23CS006',
    departmentCode: 'CSE',
    semester: 3,
    section: 'A',
    rollNumber: '06',
    email: 'sana.3kc23cs006@kctengineering.edu.in',
    phone: '9845100018',
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'std-ece-3a-001',
    name: 'Arjun Patel',
    usn: '3KC23EC001',
    departmentCode: 'ECE',
    semester: 3,
    section: 'A',
    rollNumber: '01',
    email: 'arjun.3kc23ec001@kctengineering.edu.in',
    phone: '9845100019',
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'std-ece-3a-002',
    name: 'Megha Joshi',
    usn: '3KC23EC002',
    departmentCode: 'ECE',
    semester: 3,
    section: 'A',
    rollNumber: '02',
    email: 'megha.3kc23ec002@kctengineering.edu.in',
    phone: '9845100020',
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }
];

export const INITIAL_SUBJECTS: import('../types/index.ts').Subject[] = [
  {
    id: 'sub-21cs51',
    code: '21CS51',
    name: 'Management & Entrepreneurship for IT Industry',
    departmentCode: 'CSE',
    semester: 5,
    type: 'Theory',
    credits: 3,
    createdAt: new Date().toISOString()
  },
  {
    id: 'sub-21cs52',
    code: '21CS52',
    name: 'Computer Networks and Protocols',
    departmentCode: 'CSE',
    semester: 5,
    type: 'Theory',
    credits: 4,
    createdAt: new Date().toISOString()
  },
  {
    id: 'sub-21cs53',
    code: '21CS53',
    name: 'Database Management Systems',
    departmentCode: 'CSE',
    semester: 5,
    type: 'Theory',
    credits: 4,
    createdAt: new Date().toISOString()
  },
  {
    id: 'sub-21cs54',
    code: '21CS54',
    name: 'Theory of Computation and Automata',
    departmentCode: 'CSE',
    semester: 5,
    type: 'Theory',
    credits: 3,
    createdAt: new Date().toISOString()
  },
  {
    id: 'sub-21csl55',
    code: '21CSL55',
    name: 'DBMS & Systems Programming Laboratory',
    departmentCode: 'CSE',
    semester: 5,
    type: 'Practical',
    credits: 1.5,
    createdAt: new Date().toISOString()
  },
  {
    id: 'sub-21ec51',
    code: '21EC51',
    name: 'Digital Signal Processing',
    departmentCode: 'ECE',
    semester: 5,
    type: 'Theory',
    credits: 4,
    createdAt: new Date().toISOString()
  },
  {
    id: 'sub-21me51',
    code: '21ME51',
    name: 'Design of Machine Elements',
    departmentCode: 'ME',
    semester: 5,
    type: 'Theory',
    credits: 4,
    createdAt: new Date().toISOString()
  },
  {
    id: 'sub-21cv51',
    code: '21CV51',
    name: 'Analysis of Determinate Structures',
    departmentCode: 'CE',
    semester: 5,
    type: 'Theory',
    credits: 4,
    createdAt: new Date().toISOString()
  },
  // Semester 3 Subjects
  {
    id: 'sub-21cs31',
    code: '21CS31',
    name: 'Data Structures and Applications',
    departmentCode: 'CSE',
    semester: 3,
    type: 'Theory',
    credits: 4,
    createdAt: new Date().toISOString()
  },
  {
    id: 'sub-21cs32',
    code: '21CS32',
    name: 'Analog and Digital Electronics',
    departmentCode: 'CSE',
    semester: 3,
    type: 'Theory',
    credits: 4,
    createdAt: new Date().toISOString()
  },
  {
    id: 'sub-21cs33',
    code: '21CS33',
    name: 'Computer Organization & Architecture',
    departmentCode: 'CSE',
    semester: 3,
    type: 'Theory',
    credits: 3,
    createdAt: new Date().toISOString()
  },
  {
    id: 'sub-21csl34',
    code: '21CSL34',
    name: 'Data Structures Laboratory',
    departmentCode: 'CSE',
    semester: 3,
    type: 'Practical',
    credits: 1.5,
    createdAt: new Date().toISOString()
  }
];

export const INITIAL_ATTENDANCE_SESSIONS: import('../types/index.ts').AttendanceSession[] = [
  {
    id: 'sess-init-001',
    departmentCode: 'CSE',
    semester: 5,
    section: 'A',
    subjectId: 'sub-21cs52',
    subjectCode: '21CS52',
    subjectName: 'Computer Networks and Protocols',
    date: new Date(Date.now() - 86400000 * 2).toISOString().split('T')[0],
    slotOrHour: 'Hour 1 (09:00 - 10:00)',
    totalStudents: 8,
    presentCount: 7,
    absentCount: 1,
    recordedBy: 'Department Faculty / Admin',
    notes: 'Lecture on TCP 3-way handshake and congestion control protocols.',
    createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
    updatedAt: new Date(Date.now() - 86400000 * 2).toISOString(),
    entries: [
      { studentId: 'std-cse-5a-001', usn: '3KC22CS001', studentName: 'Syed Mohammed Zaid', status: 'present' },
      { studentId: 'std-cse-5a-002', usn: '3KC22CS002', studentName: 'Aishwarya Patil', status: 'present' },
      { studentId: 'std-cse-5a-003', usn: '3KC22CS003', studentName: 'Mohammed Faisal Inamdar', status: 'present' },
      { studentId: 'std-cse-5a-004', usn: '3KC22CS004', studentName: 'Pooja Kulkarni', status: 'present' },
      { studentId: 'std-cse-5a-005', usn: '3KC22CS005', studentName: 'Abdul Rehman Quazi', status: 'absent', remarks: 'Medical appointment' },
      { studentId: 'std-cse-5a-006', usn: '3KC22CS006', studentName: 'Sneha Deshmukh', status: 'present' },
      { studentId: 'std-cse-5a-007', usn: '3KC22CS007', studentName: 'Mirza Danish Baig', status: 'present' },
      { studentId: 'std-cse-5a-008', usn: '3KC22CS008', studentName: 'Kavita Rathod', status: 'present' }
    ]
  },
  {
    id: 'sess-init-002',
    departmentCode: 'CSE',
    semester: 5,
    section: 'A',
    subjectId: 'sub-21cs53',
    subjectCode: '21CS53',
    subjectName: 'Database Management Systems',
    date: new Date(Date.now() - 86400000).toISOString().split('T')[0],
    slotOrHour: 'Hour 2 (10:00 - 11:00)',
    totalStudents: 8,
    presentCount: 8,
    absentCount: 0,
    recordedBy: 'Department Faculty / Admin',
    notes: 'Relational algebra and SQL group-by queries practice.',
    createdAt: new Date(Date.now() - 86400000).toISOString(),
    updatedAt: new Date(Date.now() - 86400000).toISOString(),
    entries: [
      { studentId: 'std-cse-5a-001', usn: '3KC22CS001', studentName: 'Syed Mohammed Zaid', status: 'present' },
      { studentId: 'std-cse-5a-002', usn: '3KC22CS002', studentName: 'Aishwarya Patil', status: 'present' },
      { studentId: 'std-cse-5a-003', usn: '3KC22CS003', studentName: 'Mohammed Faisal Inamdar', status: 'present' },
      { studentId: 'std-cse-5a-004', usn: '3KC22CS004', studentName: 'Pooja Kulkarni', status: 'present' },
      { studentId: 'std-cse-5a-005', usn: '3KC22CS005', studentName: 'Abdul Rehman Quazi', status: 'present' },
      { studentId: 'std-cse-5a-006', usn: '3KC22CS006', studentName: 'Sneha Deshmukh', status: 'present' },
      { studentId: 'std-cse-5a-007', usn: '3KC22CS007', studentName: 'Mirza Danish Baig', status: 'present' },
      { studentId: 'std-cse-5a-008', usn: '3KC22CS008', studentName: 'Kavita Rathod', status: 'present' }
    ]
  },
  {
    id: 'sess-init-003',
    departmentCode: 'CSE',
    semester: 3,
    section: 'A',
    subjectId: 'sub-21cs31',
    subjectCode: '21CS31',
    subjectName: 'Data Structures and Applications',
    date: new Date().toISOString().split('T')[0],
    slotOrHour: 'Hour 1 (09:00 - 10:00)',
    totalStudents: 6,
    presentCount: 4,
    absentCount: 1,
    lateCount: 1,
    excusedCount: 0,
    recordedBy: 'Department Faculty / Admin',
    notes: 'Module 2: Linked lists, circular lists, and doubly linked operations.',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    entries: [
      { studentId: 'std-cse-3a-001', usn: '3KC23CS001', studentName: 'Mohammed Affan', status: 'present' },
      { studentId: 'std-cse-3a-002', usn: '3KC23CS002', studentName: 'Ananya Sharma', status: 'present' },
      { studentId: 'std-cse-3a-003', usn: '3KC23CS003', studentName: 'Rohan Desai', status: 'absent', remarks: 'Medical appointment' },
      { studentId: 'std-cse-3a-004', usn: '3KC23CS004', studentName: 'Fatima Begum', status: 'late', remarks: 'Late arrival - 15 mins (Bus delay)' },
      { studentId: 'std-cse-3a-005', usn: '3KC23CS005', studentName: 'Naveen Kumar', status: 'present' },
      { studentId: 'std-cse-3a-006', usn: '3KC23CS006', studentName: 'Sana Parveen', status: 'present' }
    ]
  },
  {
    id: 'sess-init-004',
    departmentCode: 'CSE',
    semester: 3,
    section: 'A',
    subjectId: 'sub-21cs32',
    subjectCode: '21CS32',
    subjectName: 'Analog and Digital Electronics',
    date: new Date(Date.now() - 86400000).toISOString().split('T')[0],
    slotOrHour: 'Hour 2 (10:00 - 11:00)',
    totalStudents: 6,
    presentCount: 4,
    absentCount: 0,
    lateCount: 1,
    excusedCount: 1,
    recordedBy: 'Department Faculty / Admin',
    notes: 'K-maps simplification and combinational logic circuits.',
    createdAt: new Date(Date.now() - 86400000).toISOString(),
    updatedAt: new Date(Date.now() - 86400000).toISOString(),
    entries: [
      { studentId: 'std-cse-3a-001', usn: '3KC23CS001', studentName: 'Mohammed Affan', status: 'present' },
      { studentId: 'std-cse-3a-002', usn: '3KC23CS002', studentName: 'Ananya Sharma', status: 'present' },
      { studentId: 'std-cse-3a-003', usn: '3KC23CS003', studentName: 'Rohan Desai', status: 'present' },
      { studentId: 'std-cse-3a-004', usn: '3KC23CS004', studentName: 'Fatima Begum', status: 'present' },
      { studentId: 'std-cse-3a-005', usn: '3KC23CS005', studentName: 'Naveen Kumar', status: 'late', remarks: 'Late - 10 mins' },
      { studentId: 'std-cse-3a-006', usn: '3KC23CS006', studentName: 'Sana Parveen', status: 'excused', remarks: 'VTU Sports Meet Participation' }
    ]
  }
];

// Minimal valid PDF data URI for instant in-browser preview without external network reliance
export const DEFAULT_SAMPLE_PDF_DATA_URL = 
  'data:application/pdf;base64,JVBERi0xLjQKJcOkw7zDtsOfCjIgMCBvYmoKPDwvTGVuZ3RoIDM2L0ZpbHRlci9GbGF0ZURlY29kZT4+c3RyZWFtCnicS0xPzkxXSEvNS8nPVEjPz81VSMwryVAvKMpPL0kt0gdzAHgUDJkKZW5kc3RyZWFtCmVuZG9iagoxIDAgb2JqCjw8L1R5cGUvUGFnZS9NZWRpYUJveFswIDAgNjEyIDc5Ml0vUmVzb3VyY2VzPDwvRm9udDw8L0YxIDMgMCBSPj4+Pi9Db250ZW50cyAyIDAgUi9QYXJlbnQgNCAwIFI+PgplbmRvYmoKMyAwIG9iago8PC9UeXBlL0ZvbnQvU3VidHlwZS9UeXBlMS9CYXNlRm9udC9IZWx2ZXRpY2E+CmVuZG9iago0IDAgb2JqCjw8L1R5cGUvUGFnZXMvQ291bnQgMS9LaWRzWzEgMCBSXT4+CmVuZG9iagU1IDAgb2JqCjw8L1R5cGUvQ2F0YWxvZy9QYWdlcyA0IDAgUj4+CmVuZG9iagp4cmVmCjAgNgowMDAwMDAwMDAwIDY1NTM1IGYgCjAwMDAwMDAxMTEgMDAwMDAgbiAKMDAwMDAwMDAxOSAwMDAwMCBuIAowMDAwMDAwMjI4IDAwMDAwIG4gCjAwMDAwMDAyOTUgMDAwMDAgbiAKMDAwMDAwMDM0NiAwMDAwMCBuIAp0cmFpbGVyCjw8L1NpemUgNi9Sb290IDUgMCBSPj4Kc3RhcnR4cmVmCjM5NQolJUVPRgo=';

export const INITIAL_LIBRARY_BOOKS: LibraryBook[] = [
  {
    id: 'book-cse-501',
    title: 'Computer Networks and Security',
    author: 'Andrew S. Tanenbaum, David J. Wetherall',
    departmentCode: 'CSE',
    semester: 5,
    subjectCode: '21CS51',
    subjectName: 'Computer Networks and Security',
    category: 'Textbook',
    description: 'Comprehensive study of physical, data link, network, transport, and application layers, routing algorithms, cryptographic protocols, and network safety standards as per VTU 2021/2022 scheme.',
    pdfUrl: DEFAULT_SAMPLE_PDF_DATA_URL,
    pdfFileName: 'Computer_Networks_Tanenbaum_VTU.pdf',
    fileSizeBytes: 6291456, // 6.0 MB
    coverImageUrl: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=600&q=80',
    publicationYear: 2023,
    publisher: 'Pearson Education',
    edition: '6th Edition',
    downloadCount: 142,
    uploadedBy: 'Central Library Admin',
    isFeatured: true,
    createdAt: '2026-01-10T10:00:00Z',
    updatedAt: '2026-01-10T10:00:00Z'
  },
  {
    id: 'book-cse-502',
    title: 'Automata Theory and Computability',
    author: 'John E. Hopcroft, Rajeev Motwani, Jeffrey D. Ullman',
    departmentCode: 'CSE',
    semester: 5,
    subjectCode: '21CS54',
    subjectName: 'Automata Theory and Computability',
    category: 'Textbook',
    description: 'Introduction to regular languages, finite state automata, context-free grammars, pushdown automata, Turing machines, decidability, and complexity theory.',
    pdfUrl: DEFAULT_SAMPLE_PDF_DATA_URL,
    pdfFileName: 'Automata_Theory_Hopcroft_Ullman.pdf',
    fileSizeBytes: 4718592, // 4.5 MB
    coverImageUrl: 'https://images.unsplash.com/photo-1532012164546-f432f2e3edd9?auto=format&fit=crop&w=600&q=80',
    publicationYear: 2022,
    publisher: 'Pearson Education',
    edition: '3rd Edition',
    downloadCount: 98,
    uploadedBy: 'Central Library Admin',
    isFeatured: true,
    createdAt: '2026-01-12T11:00:00Z',
    updatedAt: '2026-01-12T11:00:00Z'
  },
  {
    id: 'book-cse-301',
    title: 'Fundamentals of Data Structures in C',
    author: 'Ellis Horowitz, Sartaj Sahni, Susan Anderson-Freed',
    departmentCode: 'CSE',
    semester: 3,
    subjectCode: '21CS33',
    subjectName: 'Data Structures and Applications',
    category: 'Textbook',
    description: 'Arrays, stacks, queues, linked lists, trees, graphs, sorting techniques, hashing algorithms, and dynamic storage management.',
    pdfUrl: DEFAULT_SAMPLE_PDF_DATA_URL,
    pdfFileName: 'Data_Structures_Horowitz_Sahni.pdf',
    fileSizeBytes: 5242880, // 5.0 MB
    coverImageUrl: 'https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=600&q=80',
    publicationYear: 2021,
    publisher: 'Universities Press',
    edition: '2nd Edition',
    downloadCount: 215,
    uploadedBy: 'Central Library Admin',
    isFeatured: true,
    createdAt: '2026-01-15T09:30:00Z',
    updatedAt: '2026-01-15T09:30:00Z'
  },
  {
    id: 'book-ece-501',
    title: 'Digital Signal Processing: Principles, Algorithms & Applications',
    author: 'John G. Proakis, Dimitris G. Manolakis',
    departmentCode: 'ECE',
    semester: 5,
    subjectCode: '21EC51',
    subjectName: 'Digital Signal Processing',
    category: 'Textbook',
    description: 'Discrete-time signals and systems, Z-transforms, DFT, FFT algorithms, digital filter design (FIR and IIR), and multi-rate digital signal processing techniques.',
    pdfUrl: DEFAULT_SAMPLE_PDF_DATA_URL,
    pdfFileName: 'Digital_Signal_Processing_Proakis.pdf',
    fileSizeBytes: 7340032, // 7.0 MB
    coverImageUrl: 'https://images.unsplash.com/photo-1497633762265-9d179a990aa6?auto=format&fit=crop&w=600&q=80',
    publicationYear: 2022,
    publisher: 'Pearson / Prentice Hall',
    edition: '4th Edition',
    downloadCount: 112,
    uploadedBy: 'Central Library Admin',
    isFeatured: false,
    createdAt: '2026-01-18T14:00:00Z',
    updatedAt: '2026-01-18T14:00:00Z'
  },
  {
    id: 'book-me-501',
    title: 'Design of Machine Elements',
    author: 'V. B. Bhandari',
    departmentCode: 'ME',
    semester: 5,
    subjectCode: '21ME51',
    subjectName: 'Design of Machine Elements I',
    category: 'Textbook',
    description: 'Stress concentrations, theories of failure, fatigue design, design of shafts, keys, couplings, riveted and welded joints, and threaded fasteners with VTU design data handbook references.',
    pdfUrl: DEFAULT_SAMPLE_PDF_DATA_URL,
    pdfFileName: 'Design_of_Machine_Elements_Bhandari.pdf',
    fileSizeBytes: 8388608, // 8.0 MB
    coverImageUrl: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=600&q=80',
    publicationYear: 2023,
    publisher: 'McGraw Hill Education',
    edition: '5th Edition',
    downloadCount: 88,
    uploadedBy: 'Central Library Admin',
    isFeatured: false,
    createdAt: '2026-01-20T10:00:00Z',
    updatedAt: '2026-01-20T10:00:00Z'
  },
  {
    id: 'book-ce-501',
    title: 'Comprehensive Structural Analysis: Determinate Structures',
    author: 'Dr. B. C. Punmia, Ashok Kumar Jain, Arun Kumar Jain',
    departmentCode: 'CE',
    semester: 5,
    subjectCode: '21CV51',
    subjectName: 'Analysis of Determinate Structures',
    category: 'Textbook',
    description: 'Deflection of beams, moment area theorem, conjugate beam method, strain energy methods, influence lines for beams and trusses, arches, and cables.',
    pdfUrl: DEFAULT_SAMPLE_PDF_DATA_URL,
    pdfFileName: 'Structural_Analysis_Punmia.pdf',
    fileSizeBytes: 6815744, // 6.5 MB
    coverImageUrl: 'https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&w=600&q=80',
    publicationYear: 2021,
    publisher: 'Laxmi Publications',
    edition: '6th Edition',
    downloadCount: 76,
    uploadedBy: 'Central Library Admin',
    isFeatured: false,
    createdAt: '2026-01-22T12:00:00Z',
    updatedAt: '2026-01-22T12:00:00Z'
  },
  {
    id: 'book-ash-101',
    title: 'Higher Engineering Mathematics',
    author: 'Dr. B. S. Grewal',
    departmentCode: 'ASH',
    semester: 1,
    subjectCode: '21MAT11',
    subjectName: 'Calculus and Linear Algebra',
    category: 'Textbook',
    description: 'Differential calculus, partial differentiation, vector calculus, integral calculus, linear algebra, matrices, eigenvalues, eigenvectors, and engineering applications.',
    pdfUrl: DEFAULT_SAMPLE_PDF_DATA_URL,
    pdfFileName: 'Higher_Engineering_Mathematics_Grewal.pdf',
    fileSizeBytes: 9437184, // 9.0 MB
    coverImageUrl: 'https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?auto=format&fit=crop&w=600&q=80',
    publicationYear: 2023,
    publisher: 'Khanna Publishers',
    edition: '44th Edition',
    downloadCount: 310,
    uploadedBy: 'Central Library Admin',
    isFeatured: true,
    createdAt: '2026-01-05T08:00:00Z',
    updatedAt: '2026-01-05T08:00:00Z'
  },
  {
    id: 'book-cse-lab-501',
    title: 'Database Management Systems Lab Manual & Practice Exercises',
    author: 'Department of Computer Science & Engineering, K.C.T.',
    departmentCode: 'CSE',
    semester: 5,
    subjectCode: '21CSL55',
    subjectName: 'DBMS Laboratory with Mini Project',
    category: 'Lab Manual',
    description: 'Detailed instructions, ER schemas, SQL queries (DDL, DML, DCL), triggers, stored procedures, and sample mini-project guidelines for VTU practical examination.',
    pdfUrl: DEFAULT_SAMPLE_PDF_DATA_URL,
    pdfFileName: 'KCT_DBMS_Lab_Manual_21CSL55.pdf',
    fileSizeBytes: 3145728, // 3.0 MB
    coverImageUrl: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=600&q=80',
    publicationYear: 2024,
    publisher: 'K.C.T. Engineering College Press',
    edition: 'Academic Year 2024-25',
    downloadCount: 185,
    uploadedBy: 'HOD CSE',
    isFeatured: true,
    createdAt: '2026-02-01T10:00:00Z',
    updatedAt: '2026-02-01T10:00:00Z'
  },
  {
    id: 'book-vtu-qb-001',
    title: 'VTU Solved Model Question Papers & Answer Keys (2022-2025)',
    author: 'VTU Examination Board & Subject Matter Experts',
    departmentCode: 'GEN',
    semester: 0,
    subjectCode: 'VTU-QB-ALL',
    subjectName: 'University Examination Archive',
    category: 'Question Bank',
    description: 'Collection of officially released model question papers with module-wise solutions, marking schemes, and passing strategies for all engineering disciplines.',
    pdfUrl: DEFAULT_SAMPLE_PDF_DATA_URL,
    pdfFileName: 'VTU_Solved_Model_QP_Archive.pdf',
    fileSizeBytes: 5767168, // 5.5 MB
    coverImageUrl: 'https://images.unsplash.com/photo-1434030216411-0b793f4b4173?auto=format&fit=crop&w=600&q=80',
    publicationYear: 2025,
    publisher: 'VTU Belagavi Examination Section',
    edition: 'Revised 2025 Edition',
    downloadCount: 420,
    uploadedBy: 'Central Library Admin',
    isFeatured: true,
    createdAt: '2026-02-10T11:00:00Z',
    updatedAt: '2026-02-10T11:00:00Z'
  }
];

