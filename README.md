# react-issue-tracker-web

[ASP.NET Core 이슈 관리 API](https://github.com/u-devlog/aspnetcore-issue-tracker-api)와 연동하는 React 웹 앱입니다.

## 주요 화면

### 대시보드

상태별 이슈 건수, 완료율과 마감 현황을 확인하고 관련 이슈 목록으로 이동합니다.

![대시보드](docs/images/dashboard.png)

### 칸반 보드

상태별 카드와 드래그 앤 드롭으로 업무를 관리합니다.

![칸반 보드](docs/images/kanban.png)

### 이슈 목록

검색·필터·정렬을 지원하며 업무별 마감일과 담당자를 확인할 수 있습니다.

![이슈 목록](docs/images/issues.png)

### 이슈 상세

업무 내용·댓글과 업무 정보를 함께 확인하며 권한에 따라 수정할 수 있습니다.

![이슈 상세](docs/images/issue-detail.png)

| 로그인 | 새 이슈 등록 · 다크 모드 |
| --- | --- |
| ![로그인 화면](docs/images/login.png) | ![다크 모드 이슈 등록 화면](docs/images/editor-dark.png) |

화면에 표시된 사용자와 이슈는 예시 데이터입니다.

## 주요 기능

- JWT 인증과 Refresh Token 자동 갱신, 회원가입·로그인·로그아웃
- 대시보드의 오늘 할 일과 개인 일일 체크리스트, 날짜 이동 및 완료율 표시
- 매일·매주·매월 반복 업무 설정과 다음 생성일, 중지·재개
- 프로젝트 등록·수정·보관 및 이슈 분류, 목록·칸반·캘린더 프로젝트별 필터
- 월간 업무 캘린더 및 날짜별 마감 일정과 상세 이동
- 검수 요청·승인·반려 및 반려 사유 표시
- 업무 배정·상태 변경·댓글 SignalR 실시간 알림, 읽음 처리 및 이슈 상세 이동 (연결 실패 시 30초 조회)
- TanStack Query로 목록·대시보드 데이터 캐싱 및 변경 후 재조회
- 담당 이슈의 상태 변경과 댓글 작성, 내 댓글 수정·삭제, 관리자의 댓글 삭제
- 칸반 보드에서 카드를 다른 열로 끌거나 상태 메뉴로 이동합니다. 카드를 누르면 상세 화면이 열리며 각 열은 최근 수정순입니다.
- 대시보드에서 상태별 건수와 완료율을 확인하고 기한 초과·마감 임박 이슈의 상세 화면을 엽니다.
- 마감일 지정·해제 및 정렬, 기기 날짜 기준 3일 이내 주황색·기한 초과 빨간색 표시 (완료 시 경고 제외)
- 이슈 상세에 첨부파일 등록·다운로드·이미지 미리보기 (파일당 최대 10MB)
- 이슈 등록, 상세 조회, 수정, 삭제 및 업무담당자 ID 지정
- 제목·설명 검색, 상태·우선순위 필터, 페이지 이동
- 반응형 레이아웃과 다크 모드
- 업무요청자·관리자 전용 변경 이력과 휴지통 복구
- 관리자 전용 사용자 권한 변경 (대상 사용자의 ‘내 ID 복사’로 확인한 UUID 사용)

휴지통은 `GET /api/v1/issues?deletedOnly=true`를 지원하는 백엔드가 필요합니다. 역할 변경 후 대상 사용자는 새로고침하면 바뀐 메뉴를 볼 수 있습니다.

## 로컬 실행

백엔드를 먼저 실행하고 Node.js 24 환경에서 다음 명령을 실행합니다.

~~~sh
npm ci
npm run dev
~~~

브라우저에서 Vite가 출력한 주소를 엽니다. 기본 주소는 http://localhost:5173 입니다.
Vite는 /api 요청을 http://127.0.0.1:5080 으로 전달합니다.
다른 서버를 사용할 때는 프로젝트 루트의 .env.local 파일에 API_URL=http://localhost:8080 형식으로 서버 주소만 지정하고 Vite를 재시작하세요.
토큰은 탭의 sessionStorage에 저장합니다.

## Docker

백엔드를 기본 Docker Compose 설정으로 실행한 경우 같은 네트워크에서 API 서비스에 연결합니다.

~~~sh
docker build -t react-issue-tracker-web .
docker run --rm -p 127.0.0.1:5174:80 --network aspnetcore-issue-tracker-api_default -e API_URL=http://api:8080 react-issue-tracker-web
~~~

http://127.0.0.1:5174 에서 접속합니다. Docker에서는 Nginx가 API 요청을 전달합니다.

## 기술 스택

React, TypeScript, Vite, Tailwind CSS, TanStack Query, Axios, Lucide React, SignalR

~~~sh
npm run build
~~~

TypeScript 검사 후 dist 폴더에 정적 파일을 생성합니다.

## GitHub Actions

main 대상 PR과 main 푸시에서 Node.js 24로 타입 검사와 빌드, 모의 API를 이용한 Chromium 테스트, Docker의 Nginx 페이지 및 JS 번들 응답 검증을 실행합니다.

로컬에서는 npm ci, npm run build, npx playwright install chromium, npm test 순서로 실행하세요.

## 이슈 관리

사이드바의 내 담당 이슈에서 배정받은 이슈를 확인합니다. 프로필 메뉴에서 내 정보 확인, ID 복사와 로그아웃을 할 수 있습니다.
이슈 등록·수정 시 이름 두 글자 이상 또는 전체 이메일로 업무담당자를 검색해 선택합니다. 해제를 누르고 저장하면 미지정 상태가 됩니다.
