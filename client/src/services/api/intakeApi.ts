// Tác dụng: Các hàm gọi API backend cho tải / xem / sửa / xoá JD và CV.
import { authenticatedFetch, request } from '../../auth/apiClient';
import { skillRefId } from '../../types/intake';
import { getLanguage } from '../../i18n/languageStore';
import { localizeError } from '../../i18n/errorMessages';
import type { CandidateProfile, IJobRequirement, ICandidateSkill, JobRequirementProfile } from '../../types/intake';

const toFormData = (file: File, fieldName: string, label?: string): FormData => {
  const formData = new FormData();
  formData.append(fieldName, file);
  if (label) formData.append('label', label);
  return formData;
};

async function postMultipartOrJson<T>(
  path: string,
  fieldName: 'jdFile' | 'cvFile',
  input: { file?: File; label?: string; text?: string }
): Promise<T> {
  const response = await authenticatedFetch(path, {
    method: 'POST',
    body: input.file
      ? toFormData(input.file, fieldName, input.label)
      : JSON.stringify({ text: input.text, label: input.label }),
    headers: input.file ? undefined : { 'Content-Type': 'application/json' },
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    // F-13: dich theo code; giu code + serverMessage de man hinh khac dich lai neu can.
    throw Object.assign(new Error(localizeError(errorData.code, errorData.message, getLanguage())), {
      status: response.status,
      code: errorData.code,
      serverMessage: errorData.message,
    });
  }

  const body = await response.json();
  return body.data as T;
}

const sanitizeSkillForUpdate = (skill: ICandidateSkill) => ({
  skillId: skillRefId(skill.skillId),
  evidence: skill.evidence,
  source: skill.source,
  yearsUsed: skill.yearsUsed,
  lastUsedYear: skill.lastUsedYear,
  strength: skill.strength,
  mentions: skill.mentions,
});

export const intakeApi = {
  createJobProfile: (input: { file?: File; label?: string; text?: string }) =>
    postMultipartOrJson<JobRequirementProfile>('intake/jd', 'jdFile', input),

  createCandidateProfile: (input: { file?: File; label?: string; text?: string }) =>
    postMultipartOrJson<CandidateProfile>('intake/cv', 'cvFile', input),

  listJobProfiles: () => request<JobRequirementProfile[]>('intake/job-profiles'),

  listCandidateProfiles: () => request<CandidateProfile[]>('intake/candidate-profiles'),

  updateJobProfile: (
    id: string,
    patch: Partial<Pick<JobRequirementProfile, 'label' | 'roleId' | 'levelId' | 'domain' | 'employmentType' | 'location'>> & {
      requirements?: IJobRequirement[];
    }
  ) =>
    request<JobRequirementProfile>(`intake/job-profiles/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  updateCandidateProfile: (
    id: string,
    patch: Partial<Pick<CandidateProfile, 'label' | 'totalYears' | 'hasPortfolioLink'>> & { skills?: ICandidateSkill[] }
  ) =>
    request<CandidateProfile>(`intake/candidate-profiles/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        ...patch,
        skills: patch.skills?.map(sanitizeSkillForUpdate),
      }),
    }),

  deleteJobProfile: (id: string) => request<null>(`intake/job-profiles/${id}`, { method: 'DELETE' }),

  deleteCandidateProfile: (id: string) => request<null>(`intake/candidate-profiles/${id}`, { method: 'DELETE' }),
};
