// Tác dụng: Danh sách các luật lint CV.
import { CvLintRule } from './types';
import { cvR01MissingSkillsSection } from './cv-r01-missing-skills-section';
import { cvR02SkillNotDemonstrated } from './cv-r02-skill-not-demonstrated';
import { cvR03UnquantifiedBullets } from './cv-r03-unquantified-bullets';
import { cvR04MustSkillMissingInSkillsSection } from './cv-r04-must-skill-missing-in-skills-section';
import { cvR05SkillLabelMismatch } from './cv-r05-skill-label-mismatch';
import { cvR06UnexplainedGap } from './cv-r06-unexplained-gap';
import { cvR07MissingPortfolioLink } from './cv-r07-missing-portfolio-link';
import { cvR08NoTextLayer } from './cv-r08-no-text-layer';
import { cvR09MissingYearsForRequiredSkill } from './cv-r09-missing-years-for-required-skill';
import { cvR10TooLongForExperience } from './cv-r10-too-long-for-experience';
import { cvR11MostlyMissingMustHaves } from './cv-r11-mostly-missing-must-haves';

export const CV_LINT_RULES: Record<string, CvLintRule> = {
  'CV-R01': cvR01MissingSkillsSection,
  'CV-R02': cvR02SkillNotDemonstrated,
  'CV-R03': cvR03UnquantifiedBullets,
  'CV-R04': cvR04MustSkillMissingInSkillsSection,
  'CV-R05': cvR05SkillLabelMismatch,
  'CV-R06': cvR06UnexplainedGap,
  'CV-R07': cvR07MissingPortfolioLink,
  'CV-R08': cvR08NoTextLayer,
  'CV-R09': cvR09MissingYearsForRequiredSkill,
  'CV-R10': cvR10TooLongForExperience,
  'CV-R11': cvR11MostlyMissingMustHaves,
};

export * from './types';
