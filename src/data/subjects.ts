import type { SubjectId } from '../types/exam.ts';

export interface SubjectInfo {
  id: SubjectId;
  name: string;
  shortName: string;
  icon: string;
  color: string;
  badgeColor: string;
  defaultDuration: number;
  textbookSeries?: string;
  standardStructure: {
    part1Count: number;
    part2Count: number;
    part3Count: number;
  };
  description: string;
  topics: string[];
}

export const SUBJECTS: SubjectInfo[] = [
  {
    id: 'toan',
    name: 'Toán học',
    shortName: 'Toán',
    icon: 'Calculator',
    color: 'from-blue-600 to-indigo-700',
    badgeColor: 'bg-blue-100 text-blue-800 border-blue-200',
    defaultDuration: 90,
    textbookSeries: 'Kết nối tri thức với cuộc sống',
    standardStructure: {
      part1Count: 12,
      part2Count: 4,
      part3Count: 6,
    },
    description:
      'SGK Toán 12 – Kết nối tri thức với cuộc sống: Chương I–VI (Ứng dụng đạo hàm, Vectơ & Oxyz, Mẫu số liệu ghép nhóm, Nguyên hàm – Tích phân, Phương pháp toạ độ không gian, Xác suất có điều kiện).',
    topics: [
      'Ứng dụng đạo hàm để khảo sát và vẽ đồ thị hàm số',
      'Vectơ và hệ toạ độ trong không gian (Oxyz)',
      'Các số đặc trưng đo mức độ phân tán của mẫu số liệu ghép nhóm',
      'Nguyên hàm và Tích phân',
      'Phương pháp toạ độ trong không gian: Mặt phẳng, đường thẳng, mặt cầu',
      'Xác suất có điều kiện và công thức Bayes',
    ],
  },
  {
    id: 'vatly',
    name: 'Vật lí',
    shortName: 'Lí',
    icon: 'Atom',
    color: 'from-violet-600 to-purple-700',
    badgeColor: 'bg-violet-100 text-violet-800 border-violet-200',
    defaultDuration: 50,
    textbookSeries: 'Kết nối tri thức với cuộc sống',
    standardStructure: {
      part1Count: 12,
      part2Count: 4,
      part3Count: 6,
    },
    description:
      'SGK Vật lí 12 – Kết nối tri thức với cuộc sống: Chương I (Vật lí nhiệt), Chương II (Khí lí tưởng), Chương III (Từ trường & Dòng điện xoay chiều), Chương IV (Vật lí hạt nhân) và kiến thức liên thông lớp 11.',
    topics: [
      'Vật lí nhiệt (Nhiệt độ, nhiệt dung, sự chuyển thể)',
      'Khí lí tưởng (Mô hình động học phân tử, phương trình trạng thái)',
      'Từ trường (Cảm ứng từ, lực từ, từ thông, hiện tượng cảm ứng điện từ)',
      'Vật lí hạt nhân (Năng lượng liên kết, phóng xạ, phản ứng hạt nhân)',
      'Dao động và sóng (SGK Vật lí 11 – Kết nối tri thức)',
    ],
  },
  {
    id: 'hoahoc',
    name: 'Hóa học',
    shortName: 'Hóa',
    icon: 'FlaskConical',
    color: 'from-emerald-600 to-teal-700',
    badgeColor: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    defaultDuration: 50,
    textbookSeries: 'Kết nối tri thức với cuộc sống',
    standardStructure: {
      part1Count: 12,
      part2Count: 4,
      part3Count: 6,
    },
    description:
      'SGK Hóa học 12 – Kết nối tri thức với cuộc sống (danh pháp IUPAC): Ester – Lipid, Carbohydrate, Hợp chất chứa nitrogen, Polymer, Pin điện và điện phân, Đại cương kim loại, Nhóm IA–IIA, Kim loại chuyển tiếp và phức chất.',
    topics: [
      'Chương 1: Ester – Lipid (Ester, Lipid, Xà phòng và chất giặt rửa)',
      'Chương 2: Carbohydrate (Glucose, Fructose, Saccharose, Maltose, Tinh bột, Cellulose)',
      'Chương 3: Hợp chất chứa nitrogen (Amine, Amino acid, Peptide, Protein)',
      'Chương 4: Polymer (Đại cương về polymer, Vật liệu polymer)',
      'Chương 5: Pin điện và điện phân',
      'Chương 6: Đại cương về kim loại',
      'Chương 7: Nguyên tố nhóm IA và nhóm IIA',
      'Chương 8: Sơ lược về dãy kim loại chuyển tiếp thứ nhất và phức chất',
    ],
  },
  {
    id: 'sinhhoc',
    name: 'Sinh học',
    shortName: 'Sinh',
    icon: 'Dna',
    color: 'from-green-600 to-emerald-700',
    badgeColor: 'bg-green-100 text-green-800 border-green-200',
    defaultDuration: 50,
    textbookSeries: 'Kết nối tri thức với cuộc sống',
    standardStructure: {
      part1Count: 12,
      part2Count: 4,
      part3Count: 6,
    },
    description:
      'SGK Sinh học 12 – Kết nối tri thức với cuộc sống: Di truyền phân tử (DNA, RNA, Gene), Di truyền NST & Mendel, Di truyền học quần thể và người, Tiến hoá, Môi trường & Quần thể, Quần xã & Hệ sinh thái, Sinh thái học phục hồi và bảo tồn.',
    topics: [
      'Chương 1: Di truyền phân tử (DNA, RNA, Gene, Đột biến gene, Công nghệ gene)',
      'Chương 2: Di truyền nhiễm sắc thể (NST, Đột biến NST, Quy luật di truyền Mendel và mở rộng)',
      'Chương 3: Di truyền học quần thể và di truyền học người',
      'Chương 4: Tiến hoá (Bằng chứng tiến hoá, Học thuyết Darwin, Thuyết tiến hoá tổng hợp hiện đại)',
      'Chương 5: Môi trường và quần thể sinh vật',
      'Chương 6: Quần xã sinh vật và hệ sinh thái',
      'Chương 7: Sinh thái học phục hồi, bảo tồn và phát triển bền vững',
    ],
  },
  {
    id: 'tienganh',
    name: 'Tiếng Anh',
    shortName: 'Anh',
    icon: 'Languages',
    color: 'from-rose-600 to-pink-700',
    badgeColor: 'bg-rose-100 text-rose-800 border-rose-200',
    defaultDuration: 50,
    textbookSeries: 'Global Success – Kết nối tri thức với cuộc sống',
    standardStructure: {
      part1Count: 40,
      part2Count: 0,
      part3Count: 0,
    },
    description:
      'SGK Tiếng Anh 12 – Global Success (Kết nối tri thức với cuộc sống): Units 1–10 (Life stories, Multicultural world, Green living, Urbanisation, World of work, AI, Mass media, Wildlife conservation, Career paths, Lifelong learning).',
    topics: [
      'Unit 1–2: Life stories we admire & A multicultural world',
      'Unit 3–4: Green living & Urbanisation',
      'Unit 5–6: The world of work & Artificial intelligence',
      'Unit 7–8: The world of mass media & Wildlife conservation',
      'Unit 9–10: Career paths & Lifelong learning',
      'Grammar, Vocabulary & Reading Comprehension (Global Success 12)',
    ],
  },
  {
    id: 'lichsu',
    name: 'Lịch sử',
    shortName: 'Sử',
    icon: 'Landmark',
    color: 'from-amber-600 to-orange-700',
    badgeColor: 'bg-amber-100 text-amber-800 border-amber-200',
    defaultDuration: 50,
    textbookSeries: 'Kết nối tri thức với cuộc sống',
    standardStructure: {
      part1Count: 24,
      part2Count: 4,
      part3Count: 0,
    },
    description:
      'SGK Lịch sử 12 – Kết nối tri thức với cuộc sống: 6 Chủ đề (Thế giới trong & sau Chiến tranh lạnh, ASEAN, Cách mạng tháng Tám & kháng chiến bảo vệ Tổ quốc, Công cuộc Đổi mới 1986, Lịch sử đối ngoại Việt Nam, Hồ Chí Minh trong lịch sử Việt Nam).',
    topics: [
      'Chủ đề 1: Thế giới trong và sau Chiến tranh lạnh',
      'Chủ đề 2: ASEAN: Những chặng đường lịch sử',
      'Chủ đề 3: Cách mạng tháng Tám 1945, chiến tranh giải phóng dân tộc và bảo vệ Tổ quốc (1945 – nay)',
      'Chủ đề 4: Công cuộc Đổi mới ở Việt Nam từ năm 1986 đến nay',
      'Chủ đề 5: Lịch sử đối ngoại của Việt Nam thời cận – hiện đại',
      'Chủ đề 6: Hồ Chí Minh trong lịch sử Việt Nam',
    ],
  },
  {
    id: 'diali',
    name: 'Địa lí',
    shortName: 'Địa',
    icon: 'Globe',
    color: 'from-cyan-600 to-sky-700',
    badgeColor: 'bg-cyan-100 text-cyan-800 border-cyan-200',
    defaultDuration: 50,
    textbookSeries: 'Kết nối tri thức với cuộc sống',
    standardStructure: {
      part1Count: 12,
      part2Count: 4,
      part3Count: 6,
    },
    description:
      'SGK Địa lí 12 – Kết nối tri thức với cuộc sống: Địa lí tự nhiên Việt Nam, Địa lí dân cư, Địa lí các ngành kinh tế, Địa lí các vùng kinh tế – xã hội & Biển Đông, Thực hành kĩ năng bản đồ, bảng số liệu và biểu đồ.',
    topics: [
      'Địa lí tự nhiên Việt Nam: Địa hình, khí hậu, sông ngòi, sinh vật',
      'Địa lí dân cư và nguồn lao động, đô thị hoá',
      'Địa lí các ngành kinh tế: Nông nghiệp, Công nghiệp, Dịch vụ',
      'Địa lí các vùng kinh tế – xã hội và phát triển kinh tế biển đảo',
      'Thực hành kĩ năng bản đồ, bảng số liệu và biểu đồ địa lí',
    ],
  },
  {
    id: 'gdktpl',
    name: 'Giáo dục Kinh tế & Pháp luật',
    shortName: 'KTPL',
    icon: 'Scale',
    color: 'from-slate-600 to-zinc-700',
    badgeColor: 'bg-slate-100 text-slate-800 border-slate-200',
    defaultDuration: 50,
    textbookSeries: 'Kết nối tri thức với cuộc sống',
    standardStructure: {
      part1Count: 24,
      part2Count: 4,
      part3Count: 0,
    },
    description:
      'SGK Giáo dục kinh tế và pháp luật 12 – Kết nối tri thức với cuộc sống: Tăng trưởng & phát triển kinh tế, Hội nhập kinh tế quốc tế, Bảo hiểm & an sinh xã hội, Lập kế hoạch kinh doanh, Trách nhiệm xã hội DN, Quản lí thu chi gia đình, Quyền & nghĩa vụ công dân, Pháp luật quốc tế.',
    topics: [
      'Chủ đề 1: Tăng trưởng và phát triển kinh tế',
      'Chủ đề 2: Hội nhập kinh tế quốc tế',
      'Chủ đề 3: Bảo hiểm và an sinh xã hội',
      'Chủ đề 4: Lập kế hoạch kinh doanh',
      'Chủ đề 5: Trách nhiệm xã hội của doanh nghiệp',
      'Chủ đề 6: Quản lí thu, chi trong gia đình',
      'Chủ đề 7–8: Quyền và nghĩa vụ của công dân về kinh tế, văn hoá, xã hội',
      'Chủ đề 9: Một số vấn đề cơ bản của pháp luật quốc tế',
    ],
  },
  {
    id: 'tinhoc',
    name: 'Tin học',
    shortName: 'Tin',
    icon: 'Cpu',
    color: 'from-indigo-600 to-violet-700',
    badgeColor: 'bg-indigo-100 text-indigo-800 border-indigo-200',
    defaultDuration: 50,
    textbookSeries: 'Kết nối tri thức với cuộc sống',
    standardStructure: {
      part1Count: 24,
      part2Count: 4,
      part3Count: 0,
    },
    description:
      'Bám sát SGK Tin học 10, 11, 12 – Kết nối tri thức với cuộc sống: Trí tuệ nhân tạo (AI), Mạng & TCP/IP, Văn hoá số, HTML/CSS, CSDL quan hệ & SQL, Lập trình Python.',
    topics: [
      'Tin học 12: Chủ đề 1. Máy tính và xã hội tri thức (Trí tuệ nhân tạo)',
      'Tin học 12: Chủ đề 2. Mạng máy tính và Internet',
      'Tin học 12: Chủ đề 3. Đạo đức, pháp luật và văn hoá trong môi trường số',
      'Tin học 12: Chủ đề 4. Giải quyết vấn đề với sự trợ giúp của máy tính (HTML & CSS)',
      'Tin học 12: Chủ đề 5. Hướng nghiệp với Tin học',
      'Tin học 12: Chủ đề 6. Mạng máy tính và Internet (Mở rộng)',
      'Tin học 12: Chủ đề 7. Ứng dụng tin học / Học máy & Khoa học dữ liệu',
      'Tin học 11: Chủ đề 4. Giới thiệu các hệ cơ sở dữ liệu (CSDL & SQL)',
      'Tin học 10: Chủ đề 5. Giải quyết vấn đề với sự trợ giúp của máy tính (Python)',
    ],
  },
  {
    id: 'congnghe_cn',
    name: 'Công nghệ (Công nghiệp)',
    shortName: 'CN-CN',
    icon: 'Wrench',
    color: 'from-sky-600 to-blue-700',
    badgeColor: 'bg-sky-100 text-sky-800 border-sky-200',
    defaultDuration: 50,
    textbookSeries: 'Kết nối tri thức với cuộc sống',
    standardStructure: {
      part1Count: 24,
      part2Count: 4,
      part3Count: 0,
    },
    description:
      'Bám sát SGK Công nghệ 12 (Công nghệ Điện – Điện tử) – Kết nối tri thức với cuộc sống: Mạch điện xoay chiều 3 pha, Hệ thống điện quốc gia, Mạng điện hạ áp, Linh kiện & Mạch điện tử tương tự, Điện tử số, Vi điều khiển.',
    topics: [
      'Kĩ thuật điện: Mạch điện xoay chiều ba pha',
      'Kĩ thuật điện: Hệ thống điện quốc gia và sản xuất điện năng',
      'Kĩ thuật điện: Mạng điện hạ áp dùng trong sinh hoạt & an toàn tiết kiệm điện',
      'Kĩ thuật điện tử: Linh kiện điện tử cơ bản (Điện trở, tụ, cuộn cảm, diode, transistor, IC)',
      'Kĩ thuật điện tử: Điện tử tương tự và Khuếch đại thuật toán (Op-Amp)',
      'Kĩ thuật điện tử: Điện tử số (Cổng logic) và Vi điều khiển (Microcontroller)',
    ],
  },
  {
    id: 'congnghe_nn',
    name: 'Công nghệ (Nông nghiệp)',
    shortName: 'CN-NN',
    icon: 'Sprout',
    color: 'from-lime-600 to-green-700',
    badgeColor: 'bg-lime-100 text-lime-800 border-lime-200',
    defaultDuration: 50,
    textbookSeries: 'Kết nối tri thức với cuộc sống',
    standardStructure: {
      part1Count: 24,
      part2Count: 4,
      part3Count: 0,
    },
    description:
      'Bám sát SGK Công nghệ 12 (Lâm nghiệp – Thủy sản) – Kết nối tri thức với cuộc sống: Vai trò của rừng, Trồng – chăm sóc – khai thác & bảo vệ rừng, Môi trường nuôi thủy sản, Công nghệ nuôi thủy sản (RAS, Biofloc), Phòng trị bệnh thủy sản.',
    topics: [
      'Lâm nghiệp: Vai trò, đặc trưng sản xuất và nguyên nhân suy thoái tài nguyên rừng',
      'Lâm nghiệp: Quy luật sinh trưởng, trồng, chăm sóc và khai thác rừng bền vững',
      'Lâm nghiệp: Bảo vệ tài nguyên rừng và phòng chống cháy rừng',
      'Thủy sản: Môi trường nuôi thủy sản và quản lí chất lượng nước',
      'Thủy sản: Công nghệ giống, thức ăn và mô hình nuôi thủy sản công nghệ cao (RAS, Biofloc)',
      'Thủy sản: Phòng, trị bệnh thủy sản và bảo vệ, khai thác nguồn lợi thủy sản',
    ],
  },
];

export const DIFFICULTY_LABELS: Record<string, { label: string; color: string; short: string }> = {
  nhan_biet: {
    label: 'Nhận biết',
    short: 'NB',
    color: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  thong_hieu: {
    label: 'Thông hiểu',
    short: 'TH',
    color: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  van_dung: {
    label: 'Vận dụng',
    short: 'VD',
    color: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  van_dung_cao: {
    label: 'Vận dụng cao',
    short: 'VDC',
    color: 'bg-rose-50 text-rose-700 border-rose-200',
  },
};

export const QUESTION_TYPE_LABELS: Record<string, { label: string; badge: string; desc: string }> = {
  multiple_choice: {
    label: 'Trắc nghiệm 4 lựa chọn (Phần I)',
    badge: 'Phần I',
    desc: 'Chọn 1 phương án đúng nhất trong 4 lựa chọn A, B, C, D',
  },
  true_false: {
    label: 'Trắc nghiệm Đúng / Sai (Phần II)',
    badge: 'Phần II',
    desc: 'Gồm 4 ý a, b, c, d. Thí sinh chọn Đúng hoặc Sai cho từng ý (tối đa 1,0 điểm/câu)',
  },
  short_answer: {
    label: 'Trắc nghiệm Trả lời ngắn (Phần III)',
    badge: 'Phần III',
    desc: 'Điền trực tiếp kết quả tính toán bằng số vào ô đáp án',
  },
  essay: {
    label: 'Tự luận',
    badge: 'Tự luận',
    desc: 'Trình bày chi tiết câu trả lời hoặc viết bài nghị luận',
  },
};

export const TIN_HOC_CURRICULUM_SPEC = `
YÊU CẦU CẦN ĐẠT (YCCĐ) & PHẠM VI KIẾN THỨC CHUẨN SÁCH GIÁO KHOA TIN HỌC 10, 11, 12 (BỘ SÁCH KẾT NỐI TRI THỨC VỚI CUỘC SỐNG):

1. TIN HỌC 12 (Trọng tâm đề thi tốt nghiệp: ~70% nội dung đề):
   - Chủ đề 1: Máy tính và xã hội tri thức (Trí tuệ nhân tạo - AI):
     + Khái niệm AI (hội thảo Dartmouth 1956, Alan Turing & phép thử Turing 1950), đặc trưng cơ bản của AI (học, suy luận, nhận thức, hiểu ngôn ngữ, giải quyết vấn đề).
     + Phân loại AI: Trí tuệ nhân tạo hẹp/yếu (ANI/Narrow AI) vs Trí tuệ nhân tạo tổng quát/mạnh (AGI/General AI).
     + Hệ chuyên gia kinh điển: MYCIN (1972, ~600 luật suy diễn chẩn đoán nhiễm trùng máu), nhận dạng chữ viết tay, trợ lý ảo, xe tự lái, y tế, giáo dục.
     + Cảnh báo nguy cơ & thách thức đạo đức AI: thất nghiệp, xâm phạm quyền riêng tư, lừa đảo deepfake, thiếu minh bạch ("hộp đen" - black box), mất kiểm soát an ninh.
   - Chủ đề 2: Mạng máy tính và Internet:
     + Thiết bị mạng: Hub, Switch (giảm xung đột bằng chuyển tiếp đúng cổng đích), Access Point (WAP - kết nối không dây), Router (định tuyến giữa các mạng), Modem (điều chế/giải điều chế tín hiệu tương tự/quang <-> số), cáp xoắn đôi UTP & đầu nối RJ45.
     + Giao thức mạng & bộ giao thức TCP/IP: Giao thức IP (địa chỉ IPv4 32 bit / 4 byte dạng thập phân có dấu chấm, IPv6 128 bit, địa chỉ MAC vật lý 48 bit cố định trên card mạng), Giao thức TCP (truyền tin cậy, chia gói, đánh số thứ tự, phát lại khi mất gói), hệ thống tên miền DNS, HTTP/HTTPS.
     + Thực hành kết nối mạng LAN, chia sẻ tệp và máy in an toàn trong mạng cục bộ.
   - Chủ đề 3: Đạo đức, pháp luật và văn hoá trong môi trường số:
     + Giữ gìn tính nhân văn trong thế giới ảo (giao tiếp lịch sự, tôn trọng sự khác biệt, đồng cảm, không bắt nạt mạng).
     + Bộ quy tắc ứng xử trên mạng xã hội theo Quyết định số 874/QĐ-BTTTT (4 quy tắc chung: Tôn trọng, tuân thủ pháp luật; Lành mạnh; An toàn, bảo mật thông tin; Trách nhiệm).
     + Phòng chống lừa đảo trực tuyến (3 nguyên tắc: Hãy chậm lại - Kiểm tra ngay - Dừng lại, không gửi!).
   - Chủ đề 4 & 7: Ứng dụng tin học – Thiết kế trang web bằng HTML & CSS:
     + Cấu trúc văn bản HTML5 (<!DOCTYPE html>, <html>, <head>, <title>, <body>).
     + Thẻ định dạng văn bản (<h1>..<h6>, <p>, <strong>, <em>, <br>, <hr>), danh sách (<ul>, <ol>, <li>), bảng (<table>, <tr>, <th>, <td>, thuộc tính rowspan, colspan), liên kết (<a href="...">), đa phương tiện (<img src="..." alt="...">, <audio>, <video>, <iframe>).
     + Biểu mẫu HTML (<form>, <input type="text|password|radio|checkbox|submit">, <label>, <select>, <textarea>).
     + CSS: 3 cách chèn CSS (inline, internal <style>, external <link rel="stylesheet">), cấu trúc quy tắc CSS (selector { property: value; }).
     + Bộ chọn CSS (element, .class, #id, bộ chọn tổ hợp, lớp giả :hover, phần tử giả ::first-line), Box Model (margin, border, padding, content), mức độ ưu tiên CSS (!important > inline > #id > .class > element).
   - Chủ đề 5: Hướng nghiệp với Tin học:
     + Hai nhóm nghề dịch vụ & quản trị trong ngành CNTT: Sửa chữa và bảo trì máy tính; Quản trị mạng và bảo mật an toàn thông tin; Quản trị và bảo trì hệ thống.
     + Ứng dụng tin học trong các ngành nghề khác (y tế, tài chính, truyền thông, thiết kế đồ họa, nông nghiệp thông minh).
   - Chủ đề 4 (Khoa học máy tính): Giải quyết vấn đề với sự trợ giúp của máy tính (tìm kiếm nhị phân O(log n), chia để trị, kiểm thử, mô phỏng).

2. TIN HỌC 11 (Trọng tâm đề thi tốt nghiệp: ~20% nội dung đề – Chủ đề 4 & 6: Cơ sở dữ liệu):
   - Khái niệm CSDL, Hệ quản trị CSDL (DBMS), CSDL quan hệ (Bảng - Table, Bản ghi - Record/Row, Trường - Field/Column).
   - Khóa chính (Primary Key - xác định duy nhất mỗi bản ghi), Khóa ngoài (Foreign Key - tham chiếu khóa chính bảng khác để đảm bảo toàn vẹn tham chiếu), Khóa cấm trùng lặp (UNIQUE).
   - Ngôn ngữ truy vấn SQL chuẩn (thực hành với MySQL / HeidiSQL): DDL (CREATE DATABASE, CREATE TABLE, PRIMARY KEY, FOREIGN KEY), DML (INSERT INTO, UPDATE, DELETE), DQL (SELECT ... FROM ... WHERE ... ORDER BY ... ASC/DESC, INNER JOIN ... ON ...).
   - Bảo mật và an toàn hệ CSDL (phân quyền người dùng, sao lưu định kì, nhật kí hệ thống).

3. TIN HỌC 10 (Trọng tâm đề thi tốt nghiệp: ~10% nội dung đề – Chủ đề 4 & 5: Lập trình Python):
   - Biến, kiểu dữ liệu (int, float, str, bool, list), phép toán số học (// chia lấy phần nguyên, % chia lấy phần dư, ** lũy thừa), input()/print().
   - Cấu trúc rẽ nhánh (if - elif - else), vòng lặp (for i in range(...), while).
   - Kiểu dữ liệu danh sách (list): chỉ số bắt đầu từ 0, len(), append(), insert(), remove(), pop(), duyệt danh sách; xâu kí tự (str): split(), join(), find().
   - Hàm (def), tham số, đối số, giá trị trả về (return), phạm vi biến (cục bộ / toàn cục).
   - Kiểm thử và gỡ lỗi chương trình Python: phân biệt lỗi cú pháp (SyntaxError) và lỗi ngoại lệ khi chạy (IndexError, ValueError, TypeError, ZeroDivisionError, NameError).
`;
