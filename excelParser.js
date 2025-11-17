const XLSX = require('xlsx');

class ExcelParser {
  /**
   * 엑셀 파일을 읽고 데이터 추출
   * @param {string} filePath - 엑셀 파일 경로
   * @returns {Array} 파싱된 데이터 배열
   */
  static parseExcelFile(filePath) {
    try {
      const workbook = XLSX.readFile(filePath);
      const sheetName = workbook.SheetNames[0]; // 첫 번째 시트 사용
      const worksheet = workbook.Sheets[sheetName];

      // 시트를 JSON으로 변환
      const rawData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

      return rawData;
    } catch (error) {
      console.error('엑셀 파일 읽기 오류:', error.message);
      throw error;
    }
  }

  /**
   * 데이터를 정리하고 형식화
   * 형식: 근무일 / 이름 / 휴대폰끝자리 / 출근시간 / 퇴근시간
   * @param {Array} rawData - 원본 데이터
   * @returns {Array} 정리된 데이터
   */
  static formatData(rawData) {
    const formattedData = [];

    // 헤더 행 건너뛰기 (첫 번째 행이 헤더인 경우)
    const dataRows = rawData.slice(1);

    for (const row of dataRows) {
      // 빈 행 건너뛰기
      if (!row || row.length === 0 || !row[0]) {
        continue;
      }

      // 데이터 추출 (열 순서는 엑셀 파일 구조에 따라 조정 필요)
      const formattedRow = {
        근무일: this.formatDate(row[0]),
        이름: row[1] ? String(row[1]).trim() : '',
        휴대폰끝자리: this.extractPhoneLastDigits(row[2]),
        출근시간: this.formatTime(row[3]),
        퇴근시간: this.formatTime(row[4]),
      };

      // 필수 필드가 있는 행만 추가
      if (formattedRow.근무일 && formattedRow.이름) {
        formattedData.push([
          formattedRow.근무일,
          formattedRow.이름,
          formattedRow.휴대폰끝자리,
          formattedRow.출근시간,
          formattedRow.퇴근시간,
        ]);
      }
    }

    return formattedData;
  }

  /**
   * 날짜 형식 정리
   */
  static formatDate(dateValue) {
    if (!dateValue) return '';

    try {
      // 엑셀 날짜 숫자인 경우
      if (typeof dateValue === 'number') {
        const date = XLSX.SSF.parse_date_code(dateValue);
        return `${date.y}-${String(date.m).padStart(2, '0')}-${String(date.d).padStart(2, '0')}`;
      }

      // 문자열인 경우
      if (typeof dateValue === 'string') {
        // 이미 형식화된 날짜인 경우
        if (dateValue.match(/^\d{4}-\d{2}-\d{2}$/)) {
          return dateValue;
        }

        // 다른 형식 처리 (예: 2024.01.01, 2024/01/01)
        const cleaned = dateValue.replace(/[./]/g, '-');
        return cleaned;
      }

      return String(dateValue);
    } catch (error) {
      return String(dateValue);
    }
  }

  /**
   * 휴대폰 번호에서 끝 4자리 추출
   */
  static extractPhoneLastDigits(phoneValue) {
    if (!phoneValue) return '';

    const phoneStr = String(phoneValue).replace(/[^0-9]/g, '');

    if (phoneStr.length >= 4) {
      return phoneStr.slice(-4);
    }

    return phoneStr;
  }

  /**
   * 시간 형식 정리
   */
  static formatTime(timeValue) {
    if (!timeValue) return '';

    try {
      // 엑셀 시간 형식 (0.0 ~ 1.0)
      if (typeof timeValue === 'number' && timeValue < 1) {
        const totalMinutes = Math.round(timeValue * 24 * 60);
        const hours = Math.floor(totalMinutes / 60);
        const minutes = totalMinutes % 60;
        return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
      }

      // 문자열인 경우
      if (typeof timeValue === 'string') {
        // 이미 HH:MM 형식인 경우
        if (timeValue.match(/^\d{1,2}:\d{2}$/)) {
          const [h, m] = timeValue.split(':');
          return `${String(h).padStart(2, '0')}:${m}`;
        }
      }

      return String(timeValue);
    } catch (error) {
      return String(timeValue);
    }
  }

  /**
   * 데이터 정렬
   * 정렬 순서: 근무일 -> 이름 -> 휴대폰끝자리 -> 출근시간
   */
  static sortData(data) {
    return data.sort((a, b) => {
      // 근무일 비교
      if (a[0] !== b[0]) {
        return a[0].localeCompare(b[0]);
      }

      // 이름 비교
      if (a[1] !== b[1]) {
        return a[1].localeCompare(b[1]);
      }

      // 휴대폰끝자리 비교
      if (a[2] !== b[2]) {
        return a[2].localeCompare(b[2]);
      }

      // 출근시간 비교
      return a[3].localeCompare(b[3]);
    });
  }
}

module.exports = ExcelParser;
