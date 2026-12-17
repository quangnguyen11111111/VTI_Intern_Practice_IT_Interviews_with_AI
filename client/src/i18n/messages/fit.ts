// Tác dụng: Chữ của báo cáo độ phù hợp CV ↔ JD (trang /fit/:id, khối gợi ý sửa CV, so sánh hai lần đánh giá, câu
//   kết luận do fitSummary dựng, nhãn band / chế độ luyện) và trang "Đối chiếu CV & JD" /fit (key match.*), bản vi + en.
import type { DictionaryModule } from './module';

const vi = {
  'fit.scoreDisclaimer':
    'Điểm ước tính mức CV thể hiện các yêu cầu của JD — không phải đánh giá cuối cùng về năng lực của bạn.',

  'fit.band.STRONG': 'Rất phù hợp',
  'fit.band.MODERATE': 'Khá phù hợp',
  'fit.band.STRETCH': 'Cần cố gắng thêm',
  'fit.band.MISMATCH': 'Chưa phù hợp',

  'fit.mode.TARGET.title': 'Đúng JD',
  'fit.mode.TARGET.description': 'Câu hỏi bám sát yêu cầu của JD bạn vừa nộp — phù hợp khi độ phù hợp đã tốt.',
  'fit.mode.CALIBRATED.title': 'Đúng trình độ hiện tại',
  'fit.mode.CALIBRATED.description':
    'Câu hỏi hiệu chỉnh về đúng trình độ hiện tại của bạn — phù hợp khi JD có vẻ cao hơn năng lực hiện tại.',
  'fit.mode.GAP_FOCUSED.title': 'Tập trung phần còn thiếu',
  'fit.mode.GAP_FOCUSED.description':
    'Câu hỏi xoáy vào đúng những phần bạn đang thiếu so với JD, để luyện bù nhanh nhất.',

  'fit.group.MET': 'Đạt',
  'fit.group.NOT_SHOWN': 'CV chưa thể hiện rõ',
  'fit.group.MISSING': 'Còn thiếu',
  'fit.group.INTERVIEW_CHECK': 'Kiểm tra khi phỏng vấn',

  // Câu kết luận (fitSummary)
  'fit.verdict.allMet': 'CV của bạn đáp ứng các yêu cầu bắt buộc có thể kiểm chứng của JD này.',
  'fit.verdict.metOf': 'CV thể hiện rõ {met}/{total} yêu cầu bắt buộc.',
  'fit.verdict.notShown': '{count} yêu cầu bạn có nhưng CV chưa thể hiện rõ — phần này sửa được ngay.',
  'fit.verdict.missing': '{count} yêu cầu bạn còn thiếu, nên luyện thêm trước khi phỏng vấn.',

  // Trang + khung báo cáo
  'fit.page.breadcrumbHome': 'Trang chủ',
  'fit.page.title': 'Báo cáo độ phù hợp',
  'fit.page.subtitle': 'Bạn đứng ở đâu so với JD, cần sửa gì trong CV và buổi phỏng vấn sẽ hỏi gì.',
  'fit.page.loading': 'Đang tải báo cáo...',
  'fit.page.practice': 'Luyện phỏng vấn',

  // Trang "Đối chiếu CV & JD" (/fit): stepper JD → CV → báo cáo, danh sách CV theo JD đã soạn
  'match.page.home': 'Trang chủ',
  'match.page.title': 'Đối chiếu CV & JD',
  'match.page.subtitle': 'Tải JD và CV → xem bạn đáp ứng bao nhiêu yêu cầu, CV cần sửa gì, rồi tạo bản CV theo đúng JD.',
  'match.form.title': '3 bước, khoảng 2 phút',
  'match.form.subtitle': 'Bạn nhận báo cáo độ phù hợp và có thể tạo bản CV theo JD để tải về.',
  'match.form.opening': 'Đang mở báo cáo độ phù hợp...',
  'match.step.jd': 'Tải JD',
  'match.step.cv': 'Tải CV',
  'match.step.report': 'Báo cáo độ phù hợp',
  'match.tailored.title': 'CV theo JD đã soạn ({count})',
  'match.tailored.meta': 'Độ phù hợp CV gốc {score}/100 · sửa lần cuối {date}',
  'match.tailored.openReport': 'Xem báo cáo',
  'match.tailored.openCv': 'Sửa / tải CV →',
  'fit.error.load': 'Không thể tải báo cáo độ phù hợp.',
  'fit.error.acknowledge': 'Không thể xác nhận báo cáo.',

  'fit.view.defaultContinue': 'Luyện phỏng vấn các điểm này',
  'fit.view.degradedTitle': 'Độ chính xác bị giảm:',
  'fit.view.degradedBody':
    'hệ thống AI tạm thời không khả dụng nên CV hoặc JD được phân tích bằng chế độ dự phòng (trích xuất từ khóa đơn giản). Hãy xem xét kỹ các mục dưới đây và cân nhắc thử lại sau để có kết quả chính xác hơn.',
  'fit.view.conclusion': 'Kết luận',
  'fit.view.overAll': 'Trên tất cả {count} yêu cầu của JD',
  'fit.view.stat.MET': 'CV đã thể hiện rõ',
  'fit.view.stat.NOT_SHOWN': 'Có nhưng CV chưa thể hiện — sửa được ngay',
  'fit.view.stat.MISSING': 'Còn thiếu — nên luyện thêm',
  'fit.view.points': '+{count} điểm',
  'fit.view.preparing': 'Đang chuẩn bị...',
  'fit.view.necessity.MUST': 'Bắt buộc',
  'fit.view.necessity.NICE': 'Nên có',
  'fit.view.necessity.PLUS': 'Điểm cộng',
  'fit.view.interviewFocus': 'Buổi phỏng vấn sẽ xoáy vào',
  'fit.view.suggestedMode': 'Chế độ gợi ý:',
  'fit.view.learnMore': 'Nên học thêm:',
  'fit.view.matched': ' · khớp: {skill}',
  'fit.view.downloadPdf': 'Tải báo cáo (PDF)',
  'fit.view.tailorCv': '✍️ Sửa CV theo JD này',
  'fit.view.fixableCount': '{count} yêu cầu sửa được ngay trong CV, mục đáng sửa nhất tối đa +{gain} điểm.',
  'fit.view.stat.INTERVIEW_CHECK': 'Kỹ năng mềm, kiểm tra khi phỏng vấn',
  'fit.view.filterAll': 'Tất cả',
  'fit.view.filterLabel': 'Lọc theo trạng thái',
  'fit.view.table': 'Đối chiếu từng yêu cầu của JD',
  'fit.view.tableHint': 'Mục cần sửa xếp trước. Bấm các ô số liệu phía trên để lọc.',
  'fit.view.inCv': 'Trong CV:',
  'fit.view.notInCv': 'CV chưa nhắc tới.',
  'fit.view.fixInCv': 'Sửa trong CV →',
  'fit.view.emptyFilter': 'Không có yêu cầu nào ở nhóm này.',
  'fit.view.cvReadability': 'Trình bày CV',
  'fit.view.cvReadabilityHint': 'Không phụ thuộc JD: các lỗi này làm nhà tuyển dụng và hệ thống lọc CV khó đọc CV của bạn.',
  'fit.view.cvReadabilityOk': 'Không thấy lỗi trình bày nào.',
  'fit.view.severity.HIGH': 'Nặng',
  'fit.view.severity.MEDIUM': 'Vừa',
  'fit.view.severity.LOW': 'Nhẹ',

  // Lời giải thích từng loại việc / lý do / vị trí (bảng đối chiếu ở báo cáo, TaskPanel ở trang soạn CV)
  'fit.improve.type.SURFACE.title': 'Thể hiện rõ hơn',
  'fit.improve.type.SURFACE.hint': 'CV chưa cho thấy bạn đã thực sự dùng nó ở đâu. Nêu rõ trong kinh nghiệm/dự án cụ thể.',
  'fit.improve.type.RENAME.title': 'Dùng đúng tên JD',
  'fit.improve.type.RENAME.hint':
    'CV ghi một tên gần đúng. Dùng đúng cách JD gọi để nhà tuyển dụng và hệ thống lọc CV nhận ra ngay.',
  'fit.improve.type.QUANTIFY.title': 'Bổ sung số liệu',
  'fit.improve.type.QUANTIFY.hint': 'Kinh nghiệm này dùng kỹ năng bắt buộc nhưng chưa có kết quả đo được.',
  'fit.improve.type.CONFIRM.title': 'Cần bạn xác nhận',
  'fit.improve.type.CONFIRM.hint':
    'CV chưa cho thấy yêu cầu này. Hệ thống chỉ gợi ý thêm vào CV khi bạn xác nhận mình thực sự có.',
  'fit.improve.type.LEARN.title': 'Cần học thêm',
  'fit.improve.type.LEARN.hint': 'Không thêm vào CV điều bạn chưa có. Đây là phần nên học và luyện phỏng vấn.',
  'fit.improve.reason.YEARS_SHORT':
    'CV ghi số năm ít hơn JD yêu cầu. Nếu thực tế bạn có nhiều hơn, hãy xác nhận để ghi rõ.',
  'fit.improve.reason.RELATED_ONLY': 'CV có kỹ năng/ngành liên quan, nhưng chưa đúng thứ JD yêu cầu.',
  'fit.improve.reason.UNVERIFIABLE_SOFT':
    'Kỹ năng mềm không kiểm chứng được từ CV. Hãy thể hiện qua thành tích hoặc tình huống cụ thể.',
  'fit.improve.reason.UNMAPPED_SKILL': 'Hệ thống chưa nhận diện được yêu cầu này trong CV.',
  'fit.improve.reason.YEARS_UNKNOWN': 'CV chưa ghi rõ tổng số năm kinh nghiệm.',
  'fit.improve.reason.TEXT_MATCH_ONLY': 'CV có nhắc tới nhưng chưa có bằng chứng sử dụng cụ thể.',
  'fit.improve.reason.LISTED_ONLY':
    'Kỹ năng này chỉ được liệt kê ở mục Kỹ năng, chưa thấy dùng trong kinh nghiệm hay dự án nào nên chỉ được tính một phần. Nếu đã dùng thật, hãy ghi rõ bạn dùng nó ở đâu, làm gì.',
  'fit.improve.location.EXPERIENCE': 'Kinh nghiệm',
  'fit.improve.location.PROJECT': 'Dự án',
  'fit.improve.location.SKILL_SECTION': 'Mục Kỹ năng',
  'fit.improve.gainTitle': 'Điểm tối đa nếu yêu cầu này được thể hiện đầy đủ trong CV (tính lại bằng cùng công thức)',
  'fit.improve.changeMind': 'Đổi ý: thực ra tôi có “{subject}”',
  'fit.improve.confirmed': 'Bạn đã xác nhận có “{subject}”.',
  'fit.improve.undo': 'Hoàn tác',
  'fit.improve.sourcePlaceholder': '(Không bắt buộc) Dán câu trong CV bạn muốn sửa để nhận gợi ý sát hơn',

  // So sánh (FitComparisonPanel)
  'fit.compare.title': 'So với lần đánh giá trước',
  'fit.compare.score': 'Điểm',
  'fit.compare.noChange': 'Chưa có yêu cầu nào thay đổi trạng thái.',
} as const;

const en: Record<keyof typeof vi, string> = {
  'fit.scoreDisclaimer':
    'This score estimates how well your CV shows the JD requirements. It is not a final judgement of your ability.',

  'fit.band.STRONG': 'Strong fit',
  'fit.band.MODERATE': 'Good fit',
  'fit.band.STRETCH': 'Stretch',
  'fit.band.MISMATCH': 'Not a fit yet',

  'fit.mode.TARGET.title': 'Match the JD',
  'fit.mode.TARGET.description': 'Questions follow the JD you uploaded closely — best when your fit is already good.',
  'fit.mode.CALIBRATED.title': 'Match your current level',
  'fit.mode.CALIBRATED.description':
    'Questions are calibrated to your current level — best when the JD seems above your current ability.',
  'fit.mode.GAP_FOCUSED.title': 'Focus on gaps',
  'fit.mode.GAP_FOCUSED.description': 'Questions target exactly what you are missing for the JD, to close gaps fastest.',

  'fit.group.MET': 'Met',
  'fit.group.NOT_SHOWN': 'Not clear in CV',
  'fit.group.MISSING': 'Missing',
  'fit.group.INTERVIEW_CHECK': 'Checked in interview',

  'fit.verdict.allMet': 'Your CV meets the verifiable must-have requirements of this JD.',
  'fit.verdict.metOf': 'Your CV clearly shows {met}/{total} must-have requirements.',
  'fit.verdict.notShown': '{count} requirement(s) you have but your CV does not show clearly — you can fix these now.',
  'fit.verdict.missing': '{count} requirement(s) you are missing — practise them before the interview.',

  'fit.page.breadcrumbHome': 'Home',
  'fit.page.title': 'Fit report',
  'fit.page.subtitle': 'Where you stand against the JD, what to fix in your CV, and what the interview will ask.',
  'fit.page.loading': 'Loading report...',
  'fit.page.practice': 'Practise an interview',

  'match.page.home': 'Home',
  'match.page.title': 'CV & JD match',
  'match.page.subtitle': 'Upload a JD and your CV → see how many requirements you meet, what to fix in your CV, then build a JD-tailored CV.',
  'match.form.title': '3 steps, about 2 minutes',
  'match.form.subtitle': 'You get a fit report and can build a JD-tailored CV to download.',
  'match.form.opening': 'Opening the fit report...',
  'match.step.jd': 'Upload JD',
  'match.step.cv': 'Upload CV',
  'match.step.report': 'Fit report',
  'match.tailored.title': 'Your JD-tailored CVs ({count})',
  'match.tailored.meta': 'Original CV fit {score}/100 · last edited {date}',
  'match.tailored.openReport': 'View report',
  'match.tailored.openCv': 'Edit / download CV →',
  'fit.error.load': 'Could not load the fit report.',
  'fit.error.acknowledge': 'Could not confirm the report.',

  'fit.view.defaultContinue': 'Practise these points',
  'fit.view.degradedTitle': 'Reduced accuracy:',
  'fit.view.degradedBody':
    'the AI service was temporarily unavailable, so the CV or JD was analysed in fallback mode (simple keyword extraction). Review the items below carefully and consider trying again later for more accurate results.',
  'fit.view.conclusion': 'Conclusion',
  'fit.view.overAll': 'Across all {count} JD requirements',
  'fit.view.stat.MET': 'Clearly shown in CV',
  'fit.view.stat.NOT_SHOWN': 'You have it but the CV does not show it — fix now',
  'fit.view.stat.MISSING': 'Missing — practise more',
  'fit.view.points': '+{count} points',
  'fit.view.preparing': 'Preparing...',
  'fit.view.necessity.MUST': 'Must have',
  'fit.view.necessity.NICE': 'Nice to have',
  'fit.view.necessity.PLUS': 'Bonus',
  'fit.view.interviewFocus': 'The interview will focus on',
  'fit.view.suggestedMode': 'Suggested mode:',
  'fit.view.learnMore': 'Worth learning:',
  'fit.view.matched': ' · matched: {skill}',
  'fit.view.downloadPdf': 'Download report (PDF)',
  'fit.view.tailorCv': '✍️ Edit my CV for this JD',
  'fit.view.fixableCount': '{count} requirement(s) can be fixed in your CV right now, the top one is worth up to +{gain} points.',
  'fit.view.stat.INTERVIEW_CHECK': 'Soft skills, checked in the interview',
  'fit.view.filterAll': 'All',
  'fit.view.filterLabel': 'Filter by status',
  'fit.view.table': 'JD requirements, one by one',
  'fit.view.tableHint': 'Items to fix come first. Click the numbers above to filter.',
  'fit.view.inCv': 'In your CV:',
  'fit.view.notInCv': 'Not mentioned in your CV.',
  'fit.view.fixInCv': 'Fix in CV →',
  'fit.view.emptyFilter': 'No requirement in this group.',
  'fit.view.cvReadability': 'CV presentation',
  'fit.view.cvReadabilityHint': 'Independent of the JD: these issues make your CV harder to read for recruiters and screening systems.',
  'fit.view.cvReadabilityOk': 'No presentation issues found.',
  'fit.view.severity.HIGH': 'High',
  'fit.view.severity.MEDIUM': 'Medium',
  'fit.view.severity.LOW': 'Low',

  'fit.improve.type.SURFACE.title': 'Show it more clearly',
  'fit.improve.type.SURFACE.hint':
    'Your CV does not show where you actually used it. State it in a specific experience or project.',
  'fit.improve.type.RENAME.title': 'Use the JD name',
  'fit.improve.type.RENAME.hint':
    'Your CV uses a close name. Use the exact name from the JD so recruiters and CV filters recognise it at once.',
  'fit.improve.type.QUANTIFY.title': 'Add numbers',
  'fit.improve.type.QUANTIFY.hint': 'This experience uses a must-have skill but has no measurable result.',
  'fit.improve.type.CONFIRM.title': 'Needs your confirmation',
  'fit.improve.type.CONFIRM.hint':
    'Your CV does not show this requirement. We only suggest adding it once you confirm you really have it.',
  'fit.improve.type.LEARN.title': 'Needs more learning',
  'fit.improve.type.LEARN.hint': "Don't add what you don't have. This is something to learn and practise for the interview.",
  'fit.improve.reason.YEARS_SHORT':
    'Your CV shows fewer years than the JD asks for. If you actually have more, confirm it and state it clearly.',
  'fit.improve.reason.RELATED_ONLY': 'Your CV has a related skill/field, but not exactly what the JD asks for.',
  'fit.improve.reason.UNVERIFIABLE_SOFT':
    'Soft skills cannot be verified from a CV. Show them through achievements or concrete situations.',
  'fit.improve.reason.UNMAPPED_SKILL': 'This requirement was not recognised in your CV.',
  'fit.improve.reason.YEARS_UNKNOWN': 'Your CV does not state your total years of experience.',
  'fit.improve.reason.TEXT_MATCH_ONLY': 'Your CV mentions it but has no concrete evidence of use.',
  'fit.improve.reason.LISTED_ONLY':
    'This skill is only listed in the Skills section and not used in any experience or project, so it counts partly. If you really used it, say where and what you did.',
  'fit.improve.location.EXPERIENCE': 'Experience',
  'fit.improve.location.PROJECT': 'Project',
  'fit.improve.location.SKILL_SECTION': 'Skills section',
  'fit.improve.gainTitle': 'Maximum gain if this requirement is fully shown in the CV (recalculated with the same formula)',
  'fit.improve.changeMind': 'Changed my mind: I do have “{subject}”',
  'fit.improve.confirmed': 'You confirmed you have “{subject}”.',
  'fit.improve.undo': 'Undo',
  'fit.improve.sourcePlaceholder': '(Optional) Paste the CV sentence you want to fix for a closer suggestion',

  'fit.compare.title': 'Compared with the previous assessment',
  'fit.compare.score': 'Score',
  'fit.compare.noChange': 'No requirement has changed status yet.',
};

export const fit = { vi, en } satisfies DictionaryModule<typeof vi>;
