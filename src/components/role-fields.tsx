'use client';
import { useState } from 'react';
import { Plus } from 'lucide-react';
import type { RecruitmentRole } from '@/lib/types';

export function RoleFields({ initial = [] }: { initial?: RecruitmentRole[] }) {
  const [rows, setRows] = useState(() =>
    initial.length
      ? initial.map((slot) => ({
          key: slot.id,
          slot: slot as RecruitmentRole | undefined,
        }))
      : [{ key: 'first', slot: undefined as RecruitmentRole | undefined }],
  );
  return (
    <fieldset className="role-fields" id="roles">
      <legend>역할별 모집 인원</legend>
      <p className="helper">
        수업이나 단톡방 등에서 합류가 확정된 팀원 수는 ‘직접 구한 인원’에
        입력해주세요. CampusCrew에서 합류를 확정한 팀원은 자동으로 집계돼요.
      </p>
      {rows.map(({ key, slot }, i) => (
        <div className="role-input-row" key={key}>
          <input type="hidden" name="role_id" value={slot?.id || ''} />
          <label>
            모집 역할
            <input
              name="role"
              defaultValue={slot?.name}
              required
              maxLength={40}
              placeholder="예: 백엔드"
            />
          </label>
          <label>
            모집 인원
            <input
              name="capacity"
              type="number"
              required
              min={1}
              max={30}
              defaultValue={slot?.capacity ?? 1}
            />
          </label>
          <label>
            직접 구한 인원
            <input
              name="external_filled"
              type="number"
              required
              min={0}
              max={30}
              defaultValue={slot?.external_filled ?? 0}
            />
          </label>
          <div className="role-row-actions">
            {slot && <small>서비스 합류 {slot.joined}명</small>}
            {rows.length > 1 && (
              <button
                type="button"
                className="text-button"
                aria-label={`${i + 1}번째 역할 삭제`}
                onClick={() => setRows(rows.filter((r) => r.key !== key))}
              >
                삭제
              </button>
            )}
          </div>
          <label className="role-skill-field">
            역할별 역량 (선택)
            <input
              name="role_skills"
              defaultValue={slot?.skills?.join(', ')}
              placeholder="쉼표로 구분해 입력하세요"
            />
          </label>
        </div>
      ))}
      <button
        type="button"
        className="button secondary small"
        disabled={rows.length >= 30}
        onClick={() =>
          setRows([...rows, { key: crypto.randomUUID(), slot: undefined }])
        }
      >
        <Plus size={16} />
        역할 추가
      </button>
    </fieldset>
  );
}
