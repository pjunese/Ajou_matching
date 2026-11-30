'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Save, ShieldCheck } from 'lucide-react';
import type { User } from '@/lib/types';
import { schoolForEmail, schoolEmailGuide } from '@/lib/schools';
import { tagList } from '@/lib/validation';
import { api } from './actions';
export function ProfileForm({ user }: { user: User }) {
  const [message, setMessage] = useState(''),
    [error, setError] = useState(''),
    [pending, setPending] = useState(false);
  const router = useRouter();
  return (
    <form
      className="panel form-panel"
      onSubmit={async (e) => {
        e.preventDefault();
        setPending(true);
        setError('');
        setMessage('');
        const f = new FormData(e.currentTarget),
          s = (k: string) => String(f.get(k) || '');
        try {
          await api('profile', 'PATCH', {
            name: s('name'),
            major: s('major'),
            bio: s('bio'),
            skills: tagList(s('skills')),
            interests: tagList(s('interests')),
            roles: tagList(s('roles')),
            profile_public: f.get('profile_public') === 'on',
          });
          setMessage('프로필을 저장했어요.');
          router.refresh();
        } catch (e) {
          setError((e as Error).message);
        } finally {
          setPending(false);
        }
      }}
    >
      <h2>나를 소개해주세요</h2>
      <p className="muted">
        희망 역할, 기술과 역량, 관심분야를 팀 추천에 사용합니다.
      </p>
      <div className="form-grid">
        <label>
          이름
          <input name="name" maxLength={30} required defaultValue={user.name} />
        </label>
        <label>
          학과
          <input
            name="major"
            maxLength={60}
            defaultValue={user.major}
            placeholder="소프트웨어학과"
          />
        </label>
      </div>
      <label>
        한 줄 소개
        <textarea
          name="bio"
          maxLength={600}
          defaultValue={user.bio}
          rows={3}
          placeholder="관심 있는 활동과 함께 해보고 싶은 일을 알려주세요."
        />
      </label>
      <div className="form-grid">
        <label>
          희망 역할
          <input
            name="roles"
            defaultValue={user.roles.join(', ')}
            placeholder="백엔드, 데이터 분석"
          />
        </label>
        <label>
          기술과 역량
          <input
            name="skills"
            defaultValue={user.skills.join(', ')}
            placeholder="Python, 발표, 자료조사"
          />
        </label>
      </div>
      <label>
        관심분야
        <input
          name="interests"
          defaultValue={user.interests.join(', ')}
          placeholder="교육, AI, 환경"
        />
      </label>
      <p className="helper">여러 항목은 쉼표로 구분해주세요.</p>
      <label className="checkbox-label">
        <input
          type="checkbox"
          name="profile_public"
          defaultChecked={user.profile_public}
        />
        같은 학교에서 인증한 구성원에게 프로필 공개
      </label>
      <p className="helper">
        공개하면 같은 학교 구성원이 팀원 찾기에서 내 프로필을 보고 합류를 제안할
        수 있어요. AI 색인을 연결하면 소개·역할·역량·관심분야를 추천에
        사용합니다. 이름·이메일은 AI 입력에서 제외합니다.
      </p>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="form-success" role="status">
          {message}
        </p>
      )}
      <button className="button" disabled={pending}>
        <Save size={16} />
        {pending ? '저장 중…' : '프로필 저장'}
      </button>
    </form>
  );
}
type VerificationAccount = Pick<
  User,
  'email' | 'school_email' | 'school_verified_at'
>;
export function SchoolVerification({ user }: { user: VerificationAccount }) {
  const [email, setEmail] = useState(''),
    [code, setCode] = useState(''),
    [sent, setSent] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const router = useRouter();
  if (user.school_verified_at)
    return (
      <aside className="panel verification">
        <ShieldCheck size={28} />
        <h3>
          {schoolForEmail(user.school_email)?.name || '학교'} 이메일 인증 완료
        </h3>
        <p>{user.school_email}</p>
        <p>Google 로그인 계정 · {user.email}</p>
        <small>
          학교메일 보유 확인이며 현재 재학 여부를 증명하지 않습니다.
        </small>
      </aside>
    );
  const send = async () => {
    setBusy(true);
    setError('');
    try {
      const result = await api('school/send', 'POST', { email });
      if (result.verified) router.refresh();
      else setSent(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <aside className="panel verification">
      <ShieldCheck size={28} />
      <h3>학교 이메일 인증</h3>
      <p>Google 로그인 계정 · {user.email}</p>
      <p>{schoolEmailGuide} 메일로 인증번호를 받아주세요.</p>
      <small>
        같은 주소로 하루 5회까지 발송합니다. 횟수는 한국시간 자정에
        초기화됩니다.
      </small>
      <label>
        학교 이메일
        <input
          type="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setSent(false);
            setCode('');
            setError('');
          }}
          disabled={busy}
          placeholder="학교 이메일 주소"
        />
      </label>
      <button
        type="button"
        className="button secondary full"
        disabled={busy}
        onClick={send}
      >
        {sent ? '인증번호 다시 받기' : '인증번호 받기'}
      </button>
      {sent && (
        <>
          <label>
            6자리 인증번호
            <input
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
          </label>
          <button
            className="button full"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError('');
              try {
                await api('school/verify', 'POST', { code });
                router.refresh();
              } catch (e) {
                setError((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            학교메일 인증하기
          </button>
          <p className="helper">인증번호는 10분 동안 유효합니다.</p>
        </>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <a className="back-link" href="/api/auth/google">
        다른 Google 계정으로 로그인
      </a>
    </aside>
  );
}
