# 설정 가이드 (Setup Guide)

이 문서는 프로젝트를 처음 설정하는 방법을 단계별로 안내합니다.

## 1단계: 프로젝트 클론 및 패키지 설치

```bash
# 패키지 설치
npm install
```

## 2단계: Google Cloud 프로젝트 설정

### 2-1. Google Cloud Console 접속

1. [Google Cloud Console](https://console.cloud.google.com/) 접속
2. 로그인 (Google 계정 필요)

### 2-2. 새 프로젝트 생성

1. 상단의 프로젝트 선택 드롭다운 클릭
2. "새 프로젝트" 클릭
3. 프로젝트 이름 입력 (예: "attendance-system")
4. "만들기" 클릭

### 2-3. Google Sheets API 활성화

1. 왼쪽 메뉴에서 **API 및 서비스 > 라이브러리** 클릭
2. 검색창에 "Google Sheets API" 입력
3. "Google Sheets API" 클릭
4. **사용** 버튼 클릭

## 3단계: 서비스 계정 생성 및 키 다운로드

### 3-1. 서비스 계정 만들기

1. 왼쪽 메뉴에서 **API 및 서비스 > 사용자 인증 정보** 클릭
2. 상단의 **+ 사용자 인증 정보 만들기** 클릭
3. **서비스 계정** 선택

### 3-2. 서비스 계정 세부정보

1. 서비스 계정 이름 입력 (예: "sheets-uploader")
2. 서비스 계정 ID 자동 생성됨
3. **만들고 계속하기** 클릭

### 3-3. 권한 부여 (선택사항)

1. 역할 선택에서 **편집자** 선택 (선택사항)
2. **계속** 클릭
3. **완료** 클릭

### 3-4. JSON 키 다운로드

1. 생성된 서비스 계정 목록에서 방금 만든 서비스 계정 클릭
2. **키** 탭 클릭
3. **키 추가 > 새 키 만들기** 클릭
4. **JSON** 선택
5. **만들기** 클릭
6. 자동으로 다운로드된 JSON 파일을 프로젝트 루트 폴더에 복사
7. 파일 이름을 `credentials.json`으로 변경

**credentials.json 예시:**
```json
{
  "type": "service_account",
  "project_id": "your-project-id",
  "private_key_id": "...",
  "private_key": "-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n",
  "client_email": "sheets-uploader@your-project-id.iam.gserviceaccount.com",
  "client_id": "...",
  "auth_uri": "https://accounts.google.com/o/oauth2/auth",
  "token_uri": "https://oauth2.googleapis.com/token",
  ...
}
```

## 4단계: Google Sheets 설정

### 4-1. Google Sheets 생성 또는 기존 시트 사용

1. [Google Sheets](https://docs.google.com/spreadsheets/) 접속
2. 새 스프레드시트 만들기 또는 기존 시트 사용
3. 예: https://docs.google.com/spreadsheets/d/19_pFe2FVKot0bRo_x5hraddMe0z_UZjgf0iVf1YydJ8/edit

### 4-2. 서비스 계정에 권한 부여

1. Google Sheets에서 **공유** 버튼 클릭
2. `credentials.json`에서 `client_email` 값 복사
   - 예: `sheets-uploader@your-project-id.iam.gserviceaccount.com`
3. 복사한 이메일을 공유 대화상자에 붙여넣기
4. 권한을 **편집자**로 설정
5. **보내기** 클릭

### 4-3. Spreadsheet ID 확인

Google Sheets URL에서 ID를 복사합니다:

```
https://docs.google.com/spreadsheets/d/[SPREADSHEET_ID]/edit
```

예:
```
URL: https://docs.google.com/spreadsheets/d/19_pFe2FVKot0bRo_x5hraddMe0z_UZjgf0iVf1YydJ8/edit
ID: 19_pFe2FVKot0bRo_x5hraddMe0z_UZjgf0iVf1YydJ8
```

## 5단계: 환경 변수 설정

### 5-1. .env 파일 생성

```bash
cp .env.example .env
```

### 5-2. .env 파일 편집

```env
SPREADSHEET_ID=19_pFe2FVKot0bRo_x5hraddMe0z_UZjgf0iVf1YydJ8
PORT=3000
```

**SPREADSHEET_ID**를 4-3 단계에서 복사한 ID로 변경하세요.

## 6단계: 서버 실행

### 6-1. 개발 모드로 실행

```bash
npm run dev
```

또는

```bash
npm start
```

### 6-2. 브라우저에서 확인

```
http://localhost:3000
```

## 7단계: 테스트

### 7-1. 샘플 엑셀 파일 준비

다음 형식의 엑셀 파일을 준비하세요:

| 근무일 | 이름 | 휴대폰번호 | 출근시간 | 퇴근시간 |
|--------|------|------------|----------|----------|
| 2024-01-15 | 홍길동 | 010-1234-5678 | 09:00 | 18:00 |
| 2024-01-15 | 김철수 | 010-9876-5432 | 09:30 | 18:30 |

### 7-2. 파일 업로드

1. 웹 페이지에서 엑셀 파일 선택
2. **업로드 시작** 클릭
3. 성공 메시지 확인
4. **Google Sheets에서 보기** 클릭하여 결과 확인

## 문제 해결

### ❌ Google Sheets API 연결 실패

**증상:**
```
❌ Google Sheets API 연결 실패
```

**해결 방법:**
1. `credentials.json` 파일이 프로젝트 루트에 있는지 확인
2. Google Cloud Console에서 Google Sheets API가 활성화되었는지 확인
3. 서비스 계정 키가 올바르게 다운로드되었는지 확인

### ❌ 403 Permission Denied 오류

**증상:**
```
Error: The caller does not have permission
```

**해결 방법:**
1. Google Sheets의 공유 설정 확인
2. 서비스 계정 이메일(`client_email`)에 **편집자** 권한이 부여되었는지 확인
3. Spreadsheet ID가 올바른지 확인

### ❌ 데이터가 잘못 저장됨

**증상:**
- 열이 뒤바뀜
- 데이터가 누락됨

**해결 방법:**
1. 엑셀 파일의 열 순서 확인:
   - 1열: 근무일
   - 2열: 이름
   - 3열: 휴대폰번호
   - 4열: 출근시간
   - 5열: 퇴근시간
2. 첫 번째 행이 헤더인지 확인
3. `excelParser.js`의 `formatData` 함수에서 열 인덱스 조정

### ❌ npm install 실패

**증상:**
```
npm ERR! 403 Forbidden
```

**해결 방법:**
1. 인터넷 연결 확인
2. npm 레지스트리 확인: `npm config get registry`
3. 프록시 설정 확인

## 보안 주의사항

1. **credentials.json 절대 공개하지 마세요**
   - GitHub 등 공개 저장소에 업로드 금지
   - `.gitignore`에 포함되어 있는지 확인

2. **.env 파일 보안**
   - 공개 저장소에 업로드 금지
   - `.env.example`은 공개 가능 (실제 값 제외)

3. **서비스 계정 키 관리**
   - 주기적으로 키 교체 권장
   - 불필요한 권한 제거

## 추가 도움말

- [Google Sheets API 문서](https://developers.google.com/sheets/api)
- [Google Cloud Console](https://console.cloud.google.com/)
- [Node.js 공식 문서](https://nodejs.org/)

## 문의

문제가 계속되면 프로젝트 관리자에게 문의하세요.
