import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ModeSelector } from '../ModeSelector';
import { interviewApi, type BaseEntity } from '../../../services/api/interviewApi';
import type { UseFitFlowReturn } from '../useFitFlow';

interface Step4ModeAndStartProps {
  flow: UseFitFlowReturn;
}

export const Step4ModeAndStart: React.FC<Step4ModeAndStartProps> = ({ flow }) => {
  const { fitAssessment, mode, setMode } = flow;
  const navigate = useNavigate();

  const [roles, setRoles] = useState<BaseEntity[]>([]);
  const [levels, setLevels] = useState<BaseEntity[]>([]);
  const [technologies, setTechnologies] = useState<BaseEntity[]>([]);
  const [jobPosition, setJobPosition] = useState('');
  const [level, setLevel] = useState('');
  const [techStacks, setTechStacks] = useState<string[]>([]);
  const [isStarting, setIsStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const [fetchedRoles, fetchedLevels] = await Promise.all([interviewApi.fetchRoles(), interviewApi.fetchLevels()]);
      setRoles(fetchedRoles);
      setLevels(fetchedLevels);
    })();
  }, []);

  useEffect(() => {
    (async () => {
      if (!jobPosition) {
        setTechnologies([]);
        setTechStacks([]);
        return;
      }
      const fetchedTechs = await interviewApi.fetchTechnologies(jobPosition);
      setTechnologies(fetchedTechs);
      setTechStacks((prev) => prev.filter((id) => fetchedTechs.some((tech) => tech._id === id)));
    })();
  }, [jobPosition]);

  if (!fitAssessment) return null;

  const canStart = Boolean(jobPosition && level && techStacks.length > 0 && !isStarting);

  const handleStart = async () => {
    setIsStarting(true);
    setError(null);
    try {
      const session = await interviewApi.setupInterview({
        jobPosition,
        level,
        techStacks,
        fitAssessmentId: fitAssessment._id,
      });
      const id = (session as { _id?: string; id?: string })._id ?? (session as { id?: string }).id;
      if (!id) throw new Error('Không lấy được ID phiên phỏng vấn.');
      navigate(`/interview/${id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đã có lỗi xảy ra. Vui lòng thử lại.');
    } finally {
      setIsStarting(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h3 className="text-lg font-bold text-slate-800 mb-3">Bước 4 — Chọn chế độ luyện tập</h3>
        <ModeSelector value={mode} onChange={setMode} recommendedMode={fitAssessment.recommendedMode} />
        <p className="mt-3 text-xs text-slate-400">
          * Chế độ luyện tập sẽ ảnh hưởng tỉ lệ câu hỏi khi backend hoàn thiện việc sinh câu hỏi theo JD + CV (đang triển khai song song).
          Hiện tại phòng phỏng vấn vẫn dùng bộ câu hỏi theo Chức danh/Trình độ/Công nghệ bạn chọn dưới đây.
        </p>
      </div>

      <div className="border-t border-slate-100 pt-6 space-y-6">
        <h3 className="text-lg font-bold text-slate-800">Xác nhận công nghệ sẽ luyện tập</h3>

        <div>
          <label className="block text-sm font-bold text-slate-700 mb-2 uppercase tracking-wider">Chức danh</label>
          <select
            value={jobPosition}
            onChange={(event) => setJobPosition(event.target.value)}
            className="w-full px-5 py-3.5 rounded-2xl border-2 border-slate-100 bg-slate-50 text-slate-700 font-medium outline-none focus:border-indigo-500"
          >
            <option value="" disabled>
              -- Chọn chức danh --
            </option>
            {roles.map((role) => (
              <option key={role._id} value={role._id}>
                {role.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-bold text-slate-700 mb-3 uppercase tracking-wider">Trình độ</label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {levels.map((levelOption) => (
              <label
                key={levelOption._id}
                className={`flex items-center justify-center p-3 rounded-xl cursor-pointer border-2 ${
                  level === levelOption._id ? 'border-indigo-600 bg-indigo-50/50' : 'border-slate-100 bg-white hover:border-indigo-300'
                }`}
              >
                <input type="radio" name="level" className="sr-only" checked={level === levelOption._id} onChange={() => setLevel(levelOption._id)} />
                <span className={`font-bold ${level === levelOption._id ? 'text-indigo-700' : 'text-slate-600'}`}>{levelOption.name}</span>
              </label>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-sm font-bold text-slate-700 mb-3 uppercase tracking-wider">Công nghệ</label>
          <div className="p-4 border-2 border-slate-100 rounded-2xl bg-slate-50/50 min-h-[80px]">
            {technologies.length > 0 ? (
              <div className="flex flex-wrap gap-2.5">
                {technologies.map((tech) => {
                  const isSelected = techStacks.includes(tech._id);
                  return (
                    <button
                      key={tech._id}
                      type="button"
                      onClick={() => setTechStacks((prev) => (isSelected ? prev.filter((id) => id !== tech._id) : [...prev, tech._id]))}
                      className={`px-4 py-2 rounded-xl text-sm font-semibold border-2 transition-all ${
                        isSelected ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-400'
                      }`}
                    >
                      {tech.name}
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-slate-400 italic">Chọn chức danh để xem danh sách công nghệ.</p>
            )}
          </div>
        </div>
      </div>

      {error && <div className="p-4 bg-red-50 border border-red-100 rounded-2xl text-red-600 font-medium">{error}</div>}

      <button
        type="button"
        disabled={!canStart}
        onClick={() => void handleStart()}
        className={`w-full px-6 py-4 rounded-2xl text-lg font-bold text-white transition-all ${
          !canStart ? 'bg-slate-400 cursor-not-allowed' : 'bg-indigo-600 hover:bg-indigo-700 shadow-xl shadow-indigo-500/30'
        }`}
      >
        {isStarting ? 'Đang khởi tạo phòng phỏng vấn...' : 'Bắt đầu phỏng vấn'}
      </button>
    </div>
  );
};
