const { google } = require('googleapis');
const path = require('path');
require('dotenv').config();

class GoogleSheetsService {
  constructor() {
    this.auth = null;
    this.sheets = null;
    this.spreadsheetId = process.env.SPREADSHEET_ID;
  }

  async initialize() {
    try {
      // credentials.json 파일에서 서비스 계정 정보 로드
      const auth = new google.auth.GoogleAuth({
        keyFile: path.join(__dirname, 'credentials.json'),
        scopes: ['https://www.googleapis.com/auth/spreadsheets'],
      });

      this.auth = await auth.getClient();
      this.sheets = google.sheets({ version: 'v4', auth: this.auth });

      console.log('✅ Google Sheets API 연결 성공');
      return true;
    } catch (error) {
      console.error('❌ Google Sheets API 연결 실패:', error.message);
      throw error;
    }
  }

  /**
   * 스프레드시트에서 기존 데이터 읽기
   */
  async getExistingData(sheetName = 'Sheet1') {
    try {
      const response = await this.sheets.spreadsheets.values.get({
        spreadsheetId: this.spreadsheetId,
        range: `${sheetName}!A:E`,
      });

      return response.data.values || [];
    } catch (error) {
      console.error('데이터 읽기 오류:', error.message);
      return [];
    }
  }

  /**
   * 데이터를 스프레드시트에 추가 (누적)
   * @param {Array} data - 추가할 데이터 배열
   * @param {string} sheetName - 시트 이름
   */
  async appendData(data, sheetName = 'Sheet1') {
    try {
      const response = await this.sheets.spreadsheets.values.append({
        spreadsheetId: this.spreadsheetId,
        range: `${sheetName}!A:E`,
        valueInputOption: 'USER_ENTERED',
        resource: {
          values: data,
        },
      });

      console.log(`✅ ${response.data.updates.updatedRows}개 행 추가됨`);
      return response.data;
    } catch (error) {
      console.error('❌ 데이터 추가 오류:', error.message);
      throw error;
    }
  }

  /**
   * 전체 데이터를 정렬하여 업데이트
   * @param {Array} data - 정렬된 전체 데이터
   * @param {string} sheetName - 시트 이름
   */
  async updateAllData(data, sheetName = 'Sheet1') {
    try {
      // 기존 데이터 지우기
      await this.sheets.spreadsheets.values.clear({
        spreadsheetId: this.spreadsheetId,
        range: `${sheetName}!A:E`,
      });

      // 새 데이터 작성
      const response = await this.sheets.spreadsheets.values.update({
        spreadsheetId: this.spreadsheetId,
        range: `${sheetName}!A1`,
        valueInputOption: 'USER_ENTERED',
        resource: {
          values: data,
        },
      });

      console.log(`✅ 데이터 업데이트 완료: ${data.length}개 행`);
      return response.data;
    } catch (error) {
      console.error('❌ 데이터 업데이트 오류:', error.message);
      throw error;
    }
  }

  /**
   * 헤더가 없으면 추가
   */
  async ensureHeaders(sheetName = 'Sheet1') {
    try {
      const existingData = await this.getExistingData(sheetName);

      if (existingData.length === 0 ||
          !existingData[0].includes('근무일')) {
        const headers = ['근무일', '이름', '휴대폰끝자리', '출근시간', '퇴근시간'];

        await this.sheets.spreadsheets.values.update({
          spreadsheetId: this.spreadsheetId,
          range: `${sheetName}!A1:E1`,
          valueInputOption: 'USER_ENTERED',
          resource: {
            values: [headers],
          },
        });

        console.log('✅ 헤더 추가됨');
      }
    } catch (error) {
      console.error('헤더 추가 오류:', error.message);
    }
  }
}

module.exports = GoogleSheetsService;
