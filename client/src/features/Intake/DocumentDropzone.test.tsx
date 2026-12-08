// Tác dụng: Kiểm thử ô dán văn bản JD/CV (F-11): nút gửi chỉ bật khi đủ ngưỡng của server (CV 200, JD 80 ký tự
//   không tính khoảng trắng); khoảng trắng không được tính vào số ký tự.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DocumentDropzone } from './DocumentDropzone';
import { countNonWhitespace, type DocumentKind } from './pasted-text';

afterEach(cleanup);

const renderDropzone = (kind: DocumentKind) => {
  const onSubmitText = vi.fn();
  render(
    <DocumentDropzone
      kind={kind}
      title="t"
      description="d"
      savedOptions={[]}
      isLoading={false}
      onSubmitFile={vi.fn()}
      onSubmitText={onSubmitText}
      onSelectSaved={vi.fn()}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Dán văn bản' }));
  const textarea = screen.getByRole('textbox');
  const submit = screen.getByRole('button', { name: 'Phân tích tài liệu' });
  return { textarea, submit, onSubmitText };
};

describe('DocumentDropzone - dán văn bản (F-11)', () => {
  it('đếm ký tự không tính khoảng trắng, giống server', () => {
    expect(countNonWhitespace('  a b\n\tc  ')).toBe(3);
  });

  it('CV: chặn khi dưới 200 ký tự (kể cả khi tính khoảng trắng thì đủ), cho gửi khi đủ 200', () => {
    const { textarea, submit, onSubmitText } = renderDropzone('CV');
    // 199 chữ + 199 dấu cách: dài 397 ký tự nhưng server chỉ đếm 199.
    fireEvent.change(textarea, { target: { value: 'a '.repeat(199) } });
    expect(submit).toBeDisabled();
    expect(screen.getByText(/199\/200 ký tự tối thiểu/)).toBeInTheDocument();

    fireEvent.change(textarea, { target: { value: 'a '.repeat(200) } });
    expect(submit).toBeEnabled();
    fireEvent.click(submit);
    expect(onSubmitText).toHaveBeenCalledTimes(1);
  });

  it('JD: ngưỡng 80 ký tự', () => {
    const { textarea, submit } = renderDropzone('JD');
    fireEvent.change(textarea, { target: { value: 'x'.repeat(79) } });
    expect(submit).toBeDisabled();
    fireEvent.change(textarea, { target: { value: 'x'.repeat(80) } });
    expect(submit).toBeEnabled();
  });
});
