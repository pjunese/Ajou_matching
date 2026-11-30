import { z } from 'zod';
export const tags = z.array(z.string().trim().min(1).max(40)).max(15);
export const profileInput = z.object({
  name: z.string().trim().min(1).max(30),
  major: z.string().trim().max(60),
  bio: z.string().trim().max(600),
  skills: tags,
  interests: tags,
  roles: tags,
  profile_public: z.boolean(),
});
export const projectInput = z.object({
  title: z.string().trim().min(3).max(100),
  description: z.string().trim().min(10).max(3000),
  category: z.enum([
    'course',
    'study',
    'capstone',
    'graduation',
    'side',
    'program',
    'other',
  ]),
  course: z.string().trim().max(80),
  professor: z.string().trim().max(40),
  section: z.string().trim().max(30),
  current_roles: tags,
});
const slotInput = z.object({
  skills: tags.optional(),
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1).max(40),
  capacity: z.number().int().min(1).max(30),
  external_filled: z.number().int().min(0).max(30).default(0),
});
const roleFields = z.union([
  z.object({ role_slots: z.array(slotInput).min(1).max(30) }),
  z.object({
    role_slots: z.undefined().optional(),
    role: z.string().trim().min(1).max(40),
    capacity: z.number().int().min(1).max(30),
  }),
]);
export const recruitmentInput = z
  .object({
    project_id: z.string().uuid(),
    title: z.string().trim().min(3).max(100),
    description: z.string().trim().min(10).max(5000),
    skills: tags,
    interests: tags,
    weekly_hours: z.number().int().min(0).max(80),
    mode: z.enum(['online', 'offline', 'hybrid']),
    deadline: z.iso.date(),
  })
  .and(roleFields);
export function tagList(value: string) {
  return [
    ...new Set(
      value
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean),
    ),
  ];
}
export function koreanDate() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(
    new Date(),
  );
}
