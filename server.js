const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const GoogleSheetsService = require('./googleSheets');
const ExcelParser = require('./excelParser');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// uploads 폴더 생성
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir);
}

// Multer 설정 (파일 업로드)
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}-${file.originalname}`;
    cb(null, uniqueName);
  },
});

const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ext !== '.xlsx' && ext !== '.xls') {
      return cb(new Error('엑셀 파일만 업로드 가능합니다 (.xlsx, .xls)'));
    }
    cb(null, true);
  },
});

// 미들웨어
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));

// Google Sheets 서비스 초기화
const googleSheetsService = new GoogleSheetsService();

// 서버 시작 시 Google Sheets API 연결
googleSheetsService.initialize().catch(err => {
  console.error('⚠️  Google Sheets 연결 실패. credentials.json을 확인하세요.');
});

// 라우트: 홈페이지
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// 라우트: 엑셀 파일 업로드
app.post('/upload', upload.single('excelFile'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: '파일이 업로드되지 않았습니다.',
      });
    }

    console.log(`📁 업로드된 파일: ${req.file.originalname}`);

    // 1. 엑셀 파일 파싱
    const rawData = ExcelParser.parseExcelFile(req.file.path);
    console.log(`📊 읽은 데이터: ${rawData.length}개 행`);

    // 2. 데이터 정리
    const formattedData = ExcelParser.formatData(rawData);
    console.log(`✅ 정리된 데이터: ${formattedData.length}개 행`);

    if (formattedData.length === 0) {
      // 업로드된 파일 삭제
      fs.unlinkSync(req.file.path);

      return res.status(400).json({
        success: false,
        message: '유효한 데이터가 없습니다. 엑셀 파일 형식을 확인하세요.',
      });
    }

    // 3. Google Sheets에 헤더 확인
    await googleSheetsService.ensureHeaders();

    // 4. 기존 데이터 읽기
    const existingData = await googleSheetsService.getExistingData();
    console.log(`📋 기존 데이터: ${existingData.length}개 행`);

    // 5. 새 데이터 추가 (헤더 제외)
    const existingDataWithoutHeader = existingData.slice(1);
    const combinedData = [...existingDataWithoutHeader, ...formattedData];

    // 6. 데이터 정렬
    const sortedData = ExcelParser.sortData(combinedData);

    // 7. 헤더 추가
    const headers = ['근무일', '이름', '휴대폰끝자리', '출근시간', '퇴근시간'];
    const finalData = [headers, ...sortedData];

    // 8. Google Sheets에 전체 데이터 업데이트
    await googleSheetsService.updateAllData(finalData);

    // 9. 업로드된 파일 삭제
    fs.unlinkSync(req.file.path);

    res.json({
      success: true,
      message: `${formattedData.length}개 행이 추가되었습니다.`,
      totalRows: sortedData.length,
    });

  } catch (error) {
    console.error('❌ 업로드 처리 중 오류:', error);

    // 업로드된 파일 삭제
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }

    res.status(500).json({
      success: false,
      message: '서버 오류가 발생했습니다.',
      error: error.message,
    });
  }
});

// 라우트: 현재 데이터 조회
app.get('/data', async (req, res) => {
  try {
    const data = await googleSheetsService.getExistingData();

    res.json({
      success: true,
      data: data,
      totalRows: data.length - 1, // 헤더 제외
    });
  } catch (error) {
    console.error('데이터 조회 오류:', error);
    res.status(500).json({
      success: false,
      message: '데이터 조회 중 오류가 발생했습니다.',
      error: error.message,
    });
  }
});

// 서버 시작
app.listen(PORT, () => {
  console.log(`
🚀 서버가 시작되었습니다!
📍 URL: http://localhost:${PORT}
📊 Google Sheets ID: ${process.env.SPREADSHEET_ID}
  `);
});
