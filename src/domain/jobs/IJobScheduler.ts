export interface IJobScheduler {
  enqueue<T>(jobName: string, data: T, options?: any): Promise<void>;
  scheduleRecurring<T>(interval: string, jobName: string, data: T): Promise<void>;
}
