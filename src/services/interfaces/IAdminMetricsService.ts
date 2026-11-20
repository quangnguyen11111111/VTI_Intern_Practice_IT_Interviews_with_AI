// Tác dụng: Khai báo (interface) các hàm của service thống kê cho trang quản trị. Dùng làm token để
//   inject qua DI.
import  {
    AdminMetricsDateRange,
    AdminUserMetrics,
    AdminInterviewMetrics
} from '../../repositories/interfaces/IAdminMetricsRepository';

export interface IAdminMetricsService {
    getMetrics(
        range: AdminMetricsDateRange
    ): Promise<{
        users: AdminUserMetrics;
        interviews: AdminInterviewMetrics;
    }>;
}