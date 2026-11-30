'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Plus } from 'lucide-react';
import { categories, type Recruitment, type Project } from '@/lib/types';
import { tagList } from '@/lib/validation';
import { RoleFields } from './role-fields';
import { api } from './actions';
export function RecruitmentForm({
  projects,
  selected,
  initial,
}: {
  projects: Project[];
  selected?: string;
  initial?: Recruitment;
}) {
  const [projectId, setProjectId] = useState(
      initial?.project_id || selected || projects[0]?.id || 'new',
    ),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const router = useRouter();
  return (
    <form
      className="form-panel panel"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError('');
        const f = new FormData(e.currentTarget),
          s = (k: string) => String(f.get(k) || '');
        try {
          let id = projectId;
          if (id === 'new') {
            const result = await api('projects', 'POST', {
              title: s('project_title'),
              description: s('project_description'),
              category: s('category'),
              course: s('course'),
              professor: s('professor'),
              section: s('section'),
              current_roles: tagList(s('current_roles')),
            });
            id = result.id;
            setProjectId(id);
          }
          const result = await api(
            initial ? `recruitments/${initial.id}` : 'recruitments',
            initial ? 'PATCH' : 'POST',
            {
              project_id: id,
              title: s('title'),
              role_slots: f.getAll('role').map((name, i) => ({
                id: String(f.getAll('role_id')[i] || '') || undefined,
                name: String(name),
                skills: tagList(String(f.getAll('role_skills')[i] || '')),
                capacity: Number(f.getAll('capacity')[i]),
                external_filled: Number(f.getAll('external_filled')[i]),
              })),
              description: s('description'),
              skills: tagList(s('skills')),
              interests: tagList(s('interests')),

              weekly_hours: Number(s('weekly_hours')),
              mode: s('mode'),
              deadline: s('deadline'),
            },
          );
          router.push(`/recruitments/${result.id}`);
        } catch (e) {
          setError((e as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="form-section">
        <div className="step-heading">
          <span>01</span>
          <h2>어떤 프로젝트인가요?</h2>
        </div>
        <label>
          프로젝트 선택
          <select
            disabled={!!initial}
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
            <option value="new">+ 새 프로젝트 만들기</option>
            {projectId !== 'new' &&
              !projects.some((p) => p.id === projectId) && (
                <option value={projectId}>방금 만든 프로젝트</option>
              )}
          </select>
        </label>
        <p className="helper">한 모집글에 여러 역할을 추가할 수 있어요.</p>
        {projectId === 'new' && (
          <>
            <label>
              프로젝트 이름
              <input
                name="project_title"
                required
                minLength={3}
                maxLength={100}
                placeholder="함께 만드는 아주대 캠퍼스 지도"
              />
            </label>
            <label>
              모집 유형
              <select name="category">
                {Object.entries(categories).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
            <label>
              프로젝트 소개
              <textarea
                name="project_description"
                required
                minLength={10}
                maxLength={3000}
                rows={3}
                placeholder="어떤 문제를 해결하고, 무엇을 만들어보고 싶은가요?"
              />
            </label>
            <div className="form-grid">
              <label>
                과목명 <small>선택</small>
                <input
                  name="course"
                  maxLength={80}
                  placeholder="데이터마이닝"
                />
              </label>
              <label>
                교수명 <small>선택</small>
                <input name="professor" maxLength={40} />
              </label>
              <label>
                분반 <small>선택</small>
                <input name="section" maxLength={30} />
              </label>
              <label>
                현재 팀의 역할 <small>선택</small>
                <input name="current_roles" placeholder="기획, 프론트엔드" />
              </label>
            </div>
          </>
        )}
      </div>
      <div className="form-section">
        <div className="step-heading">
          <span>02</span>
          <h2>어떤 동료가 필요한가요?</h2>
        </div>
        <label>
          모집글 제목
          <input
            name="title"
            defaultValue={initial?.title}
            required
            minLength={3}
            maxLength={100}
            placeholder="파란학기 프로젝트 백엔드 개발자 1명 모집"
          />
        </label>
        <RoleFields initial={initial?.role_slots} />
        <label>
          함께할 일과 참여 조건
          <textarea
            name="description"
            defaultValue={initial?.description}
            required
            minLength={10}
            maxLength={5000}
            rows={5}
            placeholder="맡게 될 역할, 현재 진행 상황, 함께 일하는 방식을 알려주세요."
          />
        </label>
        <div className="form-grid">
          <label>
            필요 역량
            <input
              name="skills"
              defaultValue={initial?.skills.join(', ')}
              placeholder="Python, FastAPI"
            />
          </label>
          <label>
            관심분야
            <input
              name="interests"
              defaultValue={initial?.interests.join(', ')}
              placeholder="교육, AI"
            />
          </label>
        </div>
        <p className="helper">역량과 관심분야는 쉼표로 구분해주세요.</p>
      </div>
      <div className="form-section">
        <div className="step-heading">
          <span>03</span>
          <h2>활동 조건을 알려주세요</h2>
        </div>
        <div className="form-grid">
          <label>
            주당 예상 활동 시간
            <input
              name="weekly_hours"
              type="number"
              required
              min={0}
              max={80}
              defaultValue={initial?.weekly_hours ?? 4}
            />
          </label>
          <label>
            활동 방식
            <select name="mode" defaultValue={initial?.mode}>
              <option value="hybrid">온·오프라인</option>
              <option value="offline">교내 대면</option>
              <option value="online">온라인</option>
            </select>
          </label>
          <label>
            모집 마감일
            <input
              name="deadline"
              defaultValue={initial?.deadline}
              type="date"
              required
            />
          </label>
        </div>
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="form-submit">
        <p className="helper">
          <Plus size={14} />
          등록 후 내 프로젝트에서 마감 상태를 바꿀 수 있어요.
        </p>
        <button className="button" disabled={busy}>
          {busy ? '저장 중…' : initial ? '모집글 저장' : '모집 시작하기'}
          <ArrowRight size={16} />
        </button>
      </div>
    </form>
  );
}
