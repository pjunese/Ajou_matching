import Link from 'next/link';
export default function NotFound() {
  return (
    <div className="empty-state">
      <h1>찾으시는 페이지가 없어요</h1>
      <p>주소를 확인하거나 모집 목록으로 돌아가주세요.</p>
      <Link href="/" className="button">
        모집 둘러보기
      </Link>
    </div>
  );
}
