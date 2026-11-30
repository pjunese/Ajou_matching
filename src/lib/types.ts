export const categories = {
  course: '수업 팀프로젝트',
  study: '교내 스터디',
  capstone: '캡스톤디자인',
  graduation: '졸업프로젝트',
  side: '사이드프로젝트',
  program: '교내 프로그램',
  other: '기타',
} as const;
export const modes = {
  online: '온라인',
  offline: '교내 대면',
  hybrid: '온·오프라인',
} as const;
export type Category = keyof typeof categories;
export interface User {
  id: string;
  name: string;
  email: string;
  major: string;
  bio: string;
  skills: string[];
  interests: string[];
  roles: string[];
  school_email: string | null;
  school_verified_at: string | null;
  profile_public: boolean;
}
export interface Project {
  id: string;
  owner_id: string;
  title: string;
  description: string;
  category: Category;
  course: string;
  professor: string;
  section: string;
  current_roles: string[];
  created_at: string;
}
export interface RecruitmentRole {
  skills?: string[];
  id: string;
  name: string;
  capacity: number;
  external_filled: number;
  joined: number;
}
export const remainingSeats = (r: RecruitmentRole) =>
  r.capacity - r.joined - r.external_filled;
export interface Recruitment {
  role_slots: RecruitmentRole[];
  id: string;
  project_id: string;
  owner_id: string;
  title: string;
  description: string;
  project_title: string;
  project_description: string;
  category: Category;
  owner_name: string;
  owner_school_domain: string | null;
  course: string;
  professor: string;
  section: string;
  current_roles: string[];
  role: string;
  skills: string[];
  interests: string[];
  capacity: number;
  weekly_hours: number;
  mode: keyof typeof modes;
  deadline: string;
  status: 'open' | 'closed';
  created_at: string;
}
export interface Match {
  score: number;
  reasons: string[];
}
