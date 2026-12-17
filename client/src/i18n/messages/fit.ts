// Tác dụng: Chữ của màn hình đối chiếu CV ↔ JD một trang /fit/:id (key fit.ws.*, MATCH-2), lời giải thích lý do / loại
//   việc, trình bày CV, so sánh hai lần đánh giá, nhãn band / chế độ luyện và trang "Đối chiếu CV & JD" /fit (match.*).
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

  // Màn hình đối chiếu /fit/:id
  'fit.page.loading': 'Đang tải báo cáo...',

  // Trang "Đối chiếu CV & JD" (/fit): stepper JD → CV → màn hình đối chiếu, danh sách CV theo JD đã soạn
  'match.page.home': 'Trang chủ',
  'match.page.title': 'Đối chiếu CV & JD',
  'match.page.subtitle': 'Tải JD và CV → xem bạn đáp ứng bao nhiêu yêu cầu, CV cần sửa gì, rồi tạo bản CV theo đúng JD.',
  'match.form.title': '3 bước, khoảng 2 phút',
  'match.form.subtitle': 'Xem CV khớp JD bao nhiêu, sửa CV ngay trên cùng một màn hình rồi tải về.',
  'match.form.opening': 'Đang mở màn hình đối chiếu...',
  'match.step.jd': 'Tải JD',
  'match.step.cv': 'Tải CV',
  'match.step.report': 'Đối chiếu & sửa CV',
  'match.tailored.title': 'CV theo JD đã soạn ({count})',
  'match.tailored.meta': 'Độ phù hợp CV gốc {score}/100 · sửa lần cuối {date}',
  'match.tailored.openCv': 'Sửa / tải CV →',
  'fit.error.acknowledge': 'Không thể xác nhận báo cáo.',

  'fit.view.degradedTitle': 'Độ chính xác bị giảm:',
  'fit.view.degradedBody':
    'hệ thống AI tạm thời không khả dụng nên CV hoặc JD được phân tích bằng chế độ dự phòng (trích xuất từ khóa đơn giản). Hãy xem xét kỹ các mục dưới đây và cân nhắc thử lại sau để có kết quả chính xác hơn.',
  'fit.view.preparing': 'Đang chuẩn bị...',
  'fit.view.necessity.MUST': 'Bắt buộc',
  'fit.view.necessity.NICE': 'Nên có',
  'fit.view.necessity.PLUS': 'Điểm cộng',
  'fit.view.interviewFocus': 'Buổi phỏng vấn sẽ xoáy vào',
  'fit.view.suggestedMode': 'Chế độ gợi ý:',
  'fit.view.cvReadability': 'Trình bày CV',
  'fit.view.cvReadabilityHint': 'Không phụ thuộc JD: các lỗi này làm nhà tuyển dụng và hệ thống lọc CV khó đọc CV của bạn.',
  'fit.view.cvReadabilityOk': 'Không thấy lỗi trình bày nào.',
  'fit.view.severity.HIGH': 'Nặng',
  'fit.view.severity.MEDIUM': 'Vừa',
  'fit.view.severity.LOW': 'Nhẹ',
  'fit.ws.breadcrumb': 'Đối chiếu & sửa CV',
  'fit.ws.listTitle': 'Yêu cầu của JD',
  'fit.ws.listHint': 'Xanh: CV đã có · Cam: có nhưng CV chưa thể hiện rõ · Đỏ: còn thiếu. Bấm một dòng để sửa ngay.',
  'fit.ws.cvTitle': 'CV của bạn (sửa trực tiếp)',
  'fit.ws.matchLabel': 'Độ khớp với JD',
  'fit.ws.gainSinceEdit': '+{gain} từ khi sửa',
  'fit.ws.scoreAria': 'Độ khớp {score}/100, mục tiêu {target}, CV gốc {base}',
  'fit.ws.target': 'Nên đạt từ {target} trở lên trước khi nộp.',
  'fit.ws.targetReached': '✓ Đã đạt mức nên nộp.',
  'fit.ws.reqProgress': 'CV đã thể hiện {done}/{total} yêu cầu',
  'fit.ws.pendingNotScored': '{count} câu đề xuất chờ bạn bấm Giữ, chưa tính vào điểm.',
  'fit.ws.review': 'Câu đề xuất đã nằm trong CV. Đọc lại, sửa cho đúng việc bạn đã làm rồi bấm Giữ; lúc đó mới tính vào điểm.',
  'fit.ws.practice': '🎯 Luyện phỏng vấn',
  'fit.ws.aiRewrite': '✨ AI viết lại',
  'fit.ws.apply': 'Áp dụng vào CV',
  'fit.ws.confirmedHave': 'Bạn đã xác nhận có kỹ năng này.',
  'fit.ws.askQuestion': 'CV chưa nhắc tới “{skill}”. Bạn đã thực sự dùng chưa?',
  'fit.ws.askHint': 'Chỉ chọn "Có" nếu đúng là bạn đã dùng; khi đó hệ thống gợi ý câu để thêm vào CV.',
  'fit.ws.askYes': 'Có, tôi đã dùng',
  'fit.ws.askNo': 'Chưa',
  'fit.ws.manual': 'Ghi rõ trong kinh nghiệm hoặc dự án bạn đã dùng nó ở đâu, làm gì.',
  'fit.ws.learn': 'Bạn chưa có yêu cầu này. Đừng thêm vào CV; hãy luyện phần này trong buổi phỏng vấn thử.',
  'fit.ws.soft': 'Kỹ năng mềm không kiểm được qua CV; buổi phỏng vấn sẽ hỏi phần này.',
  'fit.ws.done': '✓ CV đã thể hiện yêu cầu này.',
  'fit.ws.extraQuantify': 'Gợi ý thêm: bổ sung số liệu (không đổi điểm, nhưng thuyết phục người đọc hơn)',
  'fit.ws.step.ASK': 'Cần bạn trả lời',
  'fit.ws.step.SUGGEST': 'Có gợi ý sửa',
  'fit.ws.step.FILL': 'Còn chỗ [...] chưa điền',
  'fit.ws.step.REVIEW': 'Chờ bạn bấm Giữ',
  'fit.ws.step.CHECKING': 'Đang tính lại',
  'fit.ws.step.MANUAL': 'Chưa thể hiện rõ',
  'fit.ws.step.LEARN': 'Còn thiếu, nên luyện',
  'fit.ws.step.SOFT': 'Kiểm khi phỏng vấn',
  'fit.ws.step.DONE': 'Đã có trong CV',

  // Lời giải thích lý do / loại việc cho từng dòng yêu cầu (RequirementList)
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
  'fit.improve.changeMind': 'Đổi ý: thực ra tôi có “{subject}”',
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

  'fit.page.loading': 'Loading report...',

  'match.page.home': 'Home',
  'match.page.title': 'CV & JD match',
  'match.page.subtitle': 'Upload a JD and your CV → see how many requirements you meet, what to fix in your CV, then build a JD-tailored CV.',
  'match.form.title': '3 steps, about 2 minutes',
  'match.form.subtitle': 'See how well your CV matches the JD, fix it on the same screen, then download it.',
  'match.form.opening': 'Opening the match screen...',
  'match.step.jd': 'Upload JD',
  'match.step.cv': 'Upload CV',
  'match.step.report': 'Match & edit CV',
  'match.tailored.title': 'Your JD-tailored CVs ({count})',
  'match.tailored.meta': 'Original CV fit {score}/100 · last edited {date}',
  'match.tailored.openCv': 'Edit / download CV →',
  'fit.error.acknowledge': 'Could not confirm the report.',

  'fit.view.degradedTitle': 'Reduced accuracy:',
  'fit.view.degradedBody':
    'the AI service was temporarily unavailable, so the CV or JD was analysed in fallback mode (simple keyword extraction). Review the items below carefully and consider trying again later for more accurate results.',
  'fit.view.preparing': 'Preparing...',
  'fit.view.necessity.MUST': 'Must have',
  'fit.view.necessity.NICE': 'Nice to have',
  'fit.view.necessity.PLUS': 'Bonus',
  'fit.view.interviewFocus': 'The interview will focus on',
  'fit.view.suggestedMode': 'Suggested mode:',
  'fit.view.cvReadability': 'CV presentation',
  'fit.view.cvReadabilityHint': 'Independent of the JD: these issues make your CV harder to read for recruiters and screening systems.',
  'fit.view.cvReadabilityOk': 'No presentation issues found.',
  'fit.view.severity.HIGH': 'High',
  'fit.view.severity.MEDIUM': 'Medium',
  'fit.view.severity.LOW': 'Low',
  'fit.ws.breadcrumb': 'Match & edit CV',
  'fit.ws.listTitle': 'JD requirements',
  'fit.ws.listHint': 'Green: in your CV · Orange: you have it but the CV does not show it · Red: missing. Click a row to fix it.',
  'fit.ws.cvTitle': 'Your CV (edit directly)',
  'fit.ws.matchLabel': 'Match with the JD',
  'fit.ws.gainSinceEdit': '+{gain} since editing',
  'fit.ws.scoreAria': 'Match {score}/100, target {target}, original CV {base}',
  'fit.ws.target': 'Aim for {target} or more before applying.',
  'fit.ws.targetReached': '✓ Ready to apply.',
  'fit.ws.reqProgress': 'Your CV shows {done}/{total} requirements',
  'fit.ws.pendingNotScored': '{count} suggestions waiting for you to Keep; not counted in the score yet.',
  'fit.ws.review': 'The suggested line is in your CV. Check it, edit it to match what you really did, then press Keep; only then does it count.',
  'fit.ws.practice': '🎯 Practise interview',
  'fit.ws.aiRewrite': '✨ AI rewrite',
  'fit.ws.apply': 'Apply to CV',
  'fit.ws.confirmedHave': 'You confirmed you have this skill.',
  'fit.ws.askQuestion': 'Your CV does not mention “{skill}”. Have you really used it?',
  'fit.ws.askHint': 'Only pick "Yes" if you really have; the system then suggests a sentence to add to your CV.',
  'fit.ws.askYes': 'Yes, I have',
  'fit.ws.askNo': 'Not yet',
  'fit.ws.manual': 'Say clearly in an experience or project where you used it and what you did.',
  'fit.ws.learn': 'You do not have this yet. Do not add it to the CV; practise it in a mock interview.',
  'fit.ws.soft': 'Soft skills cannot be checked from a CV; the interview will cover this.',
  'fit.ws.done': '✓ Your CV shows this requirement.',
  'fit.ws.extraQuantify': 'Extra tip: add numbers (does not change the score, but convinces readers)',
  'fit.ws.step.ASK': 'Needs your answer',
  'fit.ws.step.SUGGEST': 'Suggestion ready',
  'fit.ws.step.FILL': '[...] blanks to fill',
  'fit.ws.step.REVIEW': 'Waiting for Keep',
  'fit.ws.step.CHECKING': 'Recalculating',
  'fit.ws.step.MANUAL': 'Not clear yet',
  'fit.ws.step.LEARN': 'Missing, practise it',
  'fit.ws.step.SOFT': 'Checked in interview',
  'fit.ws.step.DONE': 'In your CV',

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
  'fit.improve.changeMind': 'Changed my mind: I do have “{subject}”',
  'fit.improve.undo': 'Undo',
  'fit.improve.sourcePlaceholder': '(Optional) Paste the CV sentence you want to fix for a closer suggestion',

  'fit.compare.title': 'Compared with the previous assessment',
  'fit.compare.score': 'Score',
  'fit.compare.noChange': 'No requirement has changed status yet.',
};

export const fit = { vi, en } satisfies DictionaryModule<typeof vi>;
