// DOM 요소
const uploadBox = document.getElementById('uploadBox');
const fileInput = document.getElementById('fileInput');
const selectFileBtn = document.getElementById('selectFileBtn');
const fileInfo = document.getElementById('fileInfo');
const fileName = document.getElementById('fileName');
const fileSize = document.getElementById('fileSize');
const removeFileBtn = document.getElementById('removeFileBtn');
const uploadBtn = document.getElementById('uploadBtn');
const progressSection = document.getElementById('progressSection');
const progressFill = document.getElementById('progressFill');
const progressText = document.getElementById('progressText');
const message = document.getElementById('message');

let selectedFile = null;

// 파일 선택 버튼 클릭
selectFileBtn.addEventListener('click', () => {
  fileInput.click();
});

// 업로드 박스 클릭
uploadBox.addEventListener('click', (e) => {
  if (e.target !== selectFileBtn) {
    fileInput.click();
  }
});

// 파일 선택
fileInput.addEventListener('change', (e) => {
  handleFileSelect(e.target.files[0]);
});

// 드래그 앤 드롭
uploadBox.addEventListener('dragover', (e) => {
  e.preventDefault();
  uploadBox.classList.add('dragover');
});

uploadBox.addEventListener('dragleave', () => {
  uploadBox.classList.remove('dragover');
});

uploadBox.addEventListener('drop', (e) => {
  e.preventDefault();
  uploadBox.classList.remove('dragover');

  const file = e.dataTransfer.files[0];
  handleFileSelect(file);
});

// 파일 선택 처리
function handleFileSelect(file) {
  if (!file) return;

  // 파일 형식 검증
  const validExtensions = ['.xlsx', '.xls'];
  const fileExtension = '.' + file.name.split('.').pop().toLowerCase();

  if (!validExtensions.includes(fileExtension)) {
    showMessage('엑셀 파일만 업로드 가능합니다 (.xlsx, .xls)', 'error');
    return;
  }

  selectedFile = file;

  // 파일 정보 표시
  fileName.textContent = file.name;
  fileSize.textContent = formatFileSize(file.size);

  // UI 업데이트
  uploadBox.style.display = 'none';
  fileInfo.style.display = 'block';
  message.style.display = 'none';
}

// 파일 제거
removeFileBtn.addEventListener('click', () => {
  selectedFile = null;
  fileInput.value = '';

  // UI 업데이트
  uploadBox.style.display = 'block';
  fileInfo.style.display = 'none';
  message.style.display = 'none';
});

// 업로드 시작
uploadBtn.addEventListener('click', async () => {
  if (!selectedFile) {
    showMessage('파일을 선택해주세요.', 'error');
    return;
  }

  // FormData 생성
  const formData = new FormData();
  formData.append('excelFile', selectedFile);

  // UI 업데이트
  fileInfo.style.display = 'none';
  progressSection.style.display = 'block';
  message.style.display = 'none';

  // 진행 상황 애니메이션
  let progress = 0;
  const progressInterval = setInterval(() => {
    if (progress < 90) {
      progress += 10;
      progressFill.style.width = progress + '%';
    }
  }, 200);

  try {
    // 서버에 업로드
    const response = await fetch('/upload', {
      method: 'POST',
      body: formData,
    });

    const result = await response.json();

    // 진행 상황 완료
    clearInterval(progressInterval);
    progressFill.style.width = '100%';

    // 결과 처리
    setTimeout(() => {
      progressSection.style.display = 'none';

      if (result.success) {
        showMessage(
          `✅ ${result.message} (총 ${result.totalRows}개 행)`,
          'success'
        );

        // 폼 리셋
        setTimeout(() => {
          resetForm();
        }, 3000);
      } else {
        showMessage(`❌ ${result.message}`, 'error');
        uploadBox.style.display = 'block';
      }
    }, 500);

  } catch (error) {
    console.error('업로드 오류:', error);

    clearInterval(progressInterval);
    progressSection.style.display = 'none';

    showMessage('❌ 서버 연결에 실패했습니다. 다시 시도해주세요.', 'error');
    uploadBox.style.display = 'block';
  }
});

// 메시지 표시
function showMessage(text, type) {
  message.textContent = text;
  message.className = 'message ' + type;
  message.style.display = 'block';
}

// 폼 리셋
function resetForm() {
  selectedFile = null;
  fileInput.value = '';
  uploadBox.style.display = 'block';
  fileInfo.style.display = 'none';
  progressSection.style.display = 'none';
  progressFill.style.width = '0%';
}

// 파일 크기 포맷
function formatFileSize(bytes) {
  if (bytes === 0) return '0 Bytes';

  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));

  return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}
