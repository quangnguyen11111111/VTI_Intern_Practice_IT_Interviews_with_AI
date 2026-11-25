// Tác dụng: Kiểm thử khối xoá tài khoản (M3): nút xoá chỉ bật khi đã nhập mật khẩu hoặc gõ đúng cụm xác nhận;
//   thành công gọi onDeleted; lỗi từ server hiện ra và không gọi onDeleted.
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { deleteAccount } from '../../auth/apiClient';
import { ACCOUNT_DELETION_CONFIRMATION, DeleteAccountSection } from './DeleteAccountSection';

vi.mock('../../auth/apiClient', () => ({ deleteAccount: vi.fn() }));

describe('DeleteAccountSection', () => {
  beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('chỉ bật nút xoá khi có mật khẩu hoặc cụm xác nhận đúng', async () => {
    const user = userEvent.setup();
    render(<DeleteAccountSection onDeleted={vi.fn()} />);
    await user.click(screen.getByRole('button', { name: 'Tôi muốn xoá tài khoản' }));
    const submit = screen.getByRole('button', { name: 'Xoá vĩnh viễn' });
    expect(submit).toBeDisabled();
    await user.type(screen.getByLabelText(/Hoặc gõ/), 'xoa');
    expect(submit).toBeDisabled();
    await user.clear(screen.getByLabelText(/Hoặc gõ/));
    await user.type(screen.getByLabelText(/Hoặc gõ/), ACCOUNT_DELETION_CONFIRMATION.toLowerCase());
    expect(submit).toBeEnabled();
  });

  it('xoá thành công gửi mật khẩu và gọi onDeleted', async () => {
    const user = userEvent.setup();
    const onDeleted = vi.fn();
    vi.mocked(deleteAccount).mockResolvedValue({ deleted: { users: 1 } });
    render(<DeleteAccountSection onDeleted={onDeleted} />);
    await user.click(screen.getByRole('button', { name: 'Tôi muốn xoá tài khoản' }));
    await user.type(screen.getByLabelText(/Mật khẩu/), 'Secret#1');
    await user.click(screen.getByRole('button', { name: 'Xoá vĩnh viễn' }));
    await waitFor(() => expect(onDeleted).toHaveBeenCalledTimes(1));
    expect(deleteAccount).toHaveBeenCalledWith({ password: 'Secret#1' });
  });

  it('lỗi từ server hiện thông báo, không gọi onDeleted', async () => {
    const user = userEvent.setup();
    const onDeleted = vi.fn();
    vi.mocked(deleteAccount).mockRejectedValue({ status: 400, code: 'ACCOUNT_DELETE_PASSWORD_INVALID', message: 'Mật khẩu không chính xác' });
    render(<DeleteAccountSection onDeleted={onDeleted} />);
    await user.click(screen.getByRole('button', { name: 'Tôi muốn xoá tài khoản' }));
    await user.type(screen.getByLabelText(/Mật khẩu/), 'wrong');
    await user.click(screen.getByRole('button', { name: 'Xoá vĩnh viễn' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Mật khẩu không chính xác');
    expect(onDeleted).not.toHaveBeenCalled();
  });
});
