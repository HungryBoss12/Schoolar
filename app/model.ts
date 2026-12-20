export type Tutor = {
  id: number;
  name: string;
  subject: string;
  certificate: string;
  rate: number;
  bio: string;
  hours: string;
  photo?: string;
  rating?: string;
  reviews?: number;
};
export const samples: Tutor[] = [
  [
    "Amina Karimova",
    "IELTS",
    "IELTS Band 8.5",
    18,
    "We’ll work through timed speaking rounds and essay outlines, with personal feedback on vocabulary and structure.",
    "4.9",
    86,
  ],
  [
    "Oliver Bennett",
    "Mathematics",
    "SAT Math 800",
    22,
    "From algebra to calculus, bring a tricky problem and we’ll build a strategy you can reuse on your next test.",
    "5.0",
    64,
  ],
  [
    "Maya Thompson",
    "English",
    "Cambridge C2",
    16,
    "Build confidence in everyday conversation through short role plays, pronunciation practice and targeted grammar tips.",
    "4.9",
    57,
  ],
  [
    "Ethan Chen",
    "Physics",
    "AP Physics 5",
    20,
    "Explore mechanics and electricity with diagrams and exam problems. We’ll start with your questions and build from there.",
    "4.8",
    42,
  ],
].map(
  ([name, subject, certificate, rate, bio, rating, reviews], i) =>
    ({
      name,
      subject,
      certificate,
      rate,
      bio,
      rating,
      reviews,
      photo: "/" + i + ".webp",
      id: -i - 1,
      hours: "9,11,14,16,18",
    }) as Tutor,
);
export type Lesson = {
  id: number;
  tutor: number;
  start: number;
  rate: number;
  student: string;
  email: string;
  teacher: string;
  contact: string;
  teaching: boolean;
};
export type State = {
  serverTime: number;
  user: null | { id: number; name: string; email: string; admin: boolean };
  favorites: number[];
  lessons: Lesson[];
  exams: Exam[];
  applications: (Tutor & { link: string; status: string })[];
  tutors: Tutor[];
};
export const sections = ["Listening", "Reading", "Writing", "Speaking"];
export type Seat = {
  number: number;
  email: string;
  name: string;
  papers: { part: number; answers: string[]; submitted: number }[];
};
export type Exam = {
  id: number;
  title: string;
  room: string;
  scheduled: number;
  capacity: number;
  part: number;
  deadline: number;
  seats: Seat[];
};
