# 출퇴근 관리 시스템 (Excel to Google Sheets)

엑셀 파일을 업로드하여 Google Sheets에 자동으로 저장하는 웹 애플리케이션입니다.

## 주요 기능

- 엑셀 파일 (.xlsx, .xls) 업로드
- 데이터 자동 정리 및 형식화
- Google Sheets에 자동 저장 및 누적
- 자동 정렬: 근무일 > 이름 > 휴대폰끝자리 > 출근시간
- 드래그 앤 드롭 지원
- 반응형 웹 디자인

## 데이터 형식

엑셀 파일은 다음 형식으로 작성해주세요:

| 근무일 | 이름 | 휴대폰번호 | 출근시간 | 퇴근시간 |
|--------|------|------------|----------|----------|
| 2024-01-15 | 홍길동 | 010-1234-5678 | 09:00 | 18:00 |
| 2024-01-15 | 김철수 | 010-9876-5432 | 09:30 | 18:30 |

**정리 결과:**
- 근무일: 날짜 형식 (YYYY-MM-DD)
- 이름: 이름
- 휴대폰끝자리: 끝 4자리만 추출 (예: 5678)
- 출근시간: HH:MM
- 퇴근시간: HH:MM

## 설치 및 설정

### 1. 패키지 설치

```bash
npm install
```

### 2. Google Cloud Console 설정

1. [Google Cloud Console](https://console.cloud.google.com/) 접속
2. 새 프로젝트 생성
3. **API 및 서비스 > 라이브러리**에서 "Google Sheets API" 활성화
4. **API 및 서비스 > 사용자 인증 정보**로 이동
5. **사용자 인증 정보 만들기 > 서비스 계정** 선택
6. 서비스 계정 생성 후 **키 > 키 추가 > JSON** 선택
7. 다운로드한 JSON 파일을 프로젝트 루트에 `credentials.json`으로 저장

### 3. Google Sheets 권한 설정

1. Google Sheets를 생성하거나 기존 시트 사용
2. 시트의 **공유** 버튼 클릭
3. `credentials.json`에서 `client_email` 값 복사
4. 해당 이메일에 **편집자** 권한 부여

### 4. 환경 변수 설정

`.env.example` 파일을 `.env`로 복사하고 설정:

```bash
cp .env.example .env
```

`.env` 파일 수정:

```env
SPREADSHEET_ID=your_spreadsheet_id_here
PORT=3000
```

**SPREADSHEET_ID 찾기:**
- Google Sheets URL: `https://docs.google.com/spreadsheets/d/[SPREADSHEET_ID]/edit`
- URL에서 `SPREADSHEET_ID` 부분을 복사하여 `.env`에 입력

### 5. 서버 실행

```bash
npm start
```

개발 모드 (자동 재시작):

```bash
npm run dev
```

### 6. 웹 브라우저에서 접속

```
http://localhost:3000
```

## 프로젝트 구조

```
my_-/
├── public/              # 웹 인터페이스
│   ├── index.html      # 메인 페이지
│   ├── style.css       # 스타일시트
│   └── script.js       # 클라이언트 JavaScript
├── uploads/            # 임시 업로드 폴더 (자동 생성)
├── server.js           # Express 서버
├── googleSheets.js     # Google Sheets API 서비스
├── excelParser.js      # 엑셀 파일 파싱 로직
├── credentials.json    # Google 서비스 계정 키 (직접 추가)
├── .env                # 환경 변수 (직접 생성)
├── .env.example        # 환경 변수 예제
├── package.json        # 패키지 정보
└── README.md           # 문서
```

## 사용 방법

1. 웹 브라우저에서 `http://localhost:3000` 접속
2. 엑셀 파일을 드래그 앤 드롭하거나 파일 선택
3. **업로드 시작** 버튼 클릭
4. 처리 완료 후 **Google Sheets에서 보기** 클릭

## 주의사항

- `credentials.json` 파일은 절대 공개 저장소에 업로드하지 마세요
- `.gitignore`에 민감한 파일들이 포함되어 있는지 확인하세요
- 엑셀 파일의 첫 번째 행은 헤더로 간주되어 무시됩니다
- 데이터는 Google Sheets에 누적되어 저장됩니다

## 문제 해결

### Google Sheets API 연결 실패
- `credentials.json` 파일이 올바른 위치에 있는지 확인
- Google Sheets에 서비스 계정 이메일이 편집자 권한으로 추가되었는지 확인
- Google Sheets API가 활성화되었는지 확인

### 데이터가 잘못 저장됨
- 엑셀 파일의 열 순서가 올바른지 확인
- 날짜 및 시간 형식이 올바른지 확인
- `excelParser.js`의 `formatData` 함수에서 열 인덱스 조정

## 라이선스

ISC

## 개발자

출퇴근 관리 시스템 개발팀
