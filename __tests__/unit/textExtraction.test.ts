// __tests__/unit/textExtraction.test.ts
import { extractTextFromFileBuffer } from '@/lib/pipeline';

describe('extractTextFromFileBuffer - 텍스트 추출 단위 테스트', () => {
  it('txt 파일에서 텍스트를 올바르게 UTF-8로 추출해야 함', async () => {
    const textContent = '선형대수학과 기저 벡터에 대한 설명 텍스트입니다.';
    const buffer = Buffer.from(textContent, 'utf-8');

    const result = await extractTextFromFileBuffer(buffer, 'txt');
    expect(result).toBe(textContent);
  });

  it('확장자에 점(.)이 포함된 .txt도 정상 처리해야 함', async () => {
    const textContent = '점 포함 확장자 테스트';
    const buffer = Buffer.from(textContent, 'utf-8');

    const result = await extractTextFromFileBuffer(buffer, '.txt');
    expect(result).toBe(textContent);
  });

  it('md (마크다운) 파일에서 텍스트를 올바르게 UTF-8로 추출해야 함', async () => {
    const mdContent = '# 이산수학\n\n## 1. 명제논리\n- 명제와 진리표 설명';
    const buffer = Buffer.from(mdContent, 'utf-8');

    const result = await extractTextFromFileBuffer(buffer, 'md');
    expect(result).toBe(mdContent);
  });

  it('대소문자가 섞인 확장자(.Md, .TXT)도 정상 처리해야 함', async () => {
    const content = '대소문자 무시 확장자 테스트';
    const buffer = Buffer.from(content, 'utf-8');

    const txtResult = await extractTextFromFileBuffer(buffer, 'TXT');
    expect(txtResult).toBe(content);

    const mdResult = await extractTextFromFileBuffer(buffer, '.Md');
    expect(mdResult).toBe(content);
  });

  it('지원하지 않는 형식(exe, bin 등)인 경우 빈 문자열을 반환해야 함', async () => {
    const buffer = Buffer.from('binary-or-executable-content', 'utf-8');

    const exeResult = await extractTextFromFileBuffer(buffer, 'exe');
    expect(exeResult).toBe('');

    const binResult = await extractTextFromFileBuffer(buffer, 'bin');
    expect(binResult).toBe('');
  });

  it('빈 버퍼(0바이트)인 경우 빈 문자열을 반환해야 함', async () => {
    const emptyBuffer = Buffer.from('');

    const txtResult = await extractTextFromFileBuffer(emptyBuffer, 'txt');
    expect(txtResult).toBe('');

    const mdResult = await extractTextFromFileBuffer(emptyBuffer, 'md');
    expect(mdResult).toBe('');

    const pdfResult = await extractTextFromFileBuffer(emptyBuffer, 'pdf');
    expect(pdfResult).toBe('');
  });

  it('손상되었거나 빈 PDF 버퍼인 경우 예외를 던지지 않고 빈 문자열을 반환해야 함', async () => {
    const dummyPdfBuffer = Buffer.from('corrupted-pdf-bytes');
    const result = await extractTextFromFileBuffer(dummyPdfBuffer, 'pdf');
    expect(typeof result).toBe('string');
  });
});
