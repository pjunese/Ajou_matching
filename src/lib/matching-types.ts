export const connectionStates = {
  pending: '응답 대기',
  accepted: '대화 중',
  rejected: '거절됨',
  withdrawn: '취소됨',
  joined: '합류 완료',
  left: '참여 종료',
} as const;
export interface ConnectionRecord {
  id: string;
  recruitment_id: string;
  role_id: string | null;
  project_id: string;
  owner_id: string;
  candidate_id: string;
  owner_name: string;
  candidate_name: string;
  title: string;
  project_title: string;
  role: string;
  kind: 'application' | 'invitation';
  message: string;
  status: keyof typeof connectionStates;
  owner_read_at: string | null;
  candidate_read_at: string | null;
  owner_confirmed: boolean;
  candidate_confirmed: boolean;
  created_at: string;
  unread: number;
}
