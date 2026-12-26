import { Exam, Question, QuestionType, DifficultyLevel } from '../types/exam';
import { SUBJECTS } from '../data/subjects';

export interface MatrixTopicRow {
  stt: number;
  chapterTitle: string; // Tên chương / chủ đề lớn
  knowledgeUnit: string; // Nội dung / đơn vị kiến thức
  requirements: {
    know: string[]; // Biết
    understand: string[]; // Hiểu
    apply: string[]; // Vận dụng
  };
  // Câu hỏi TNKQ Nhiều lựa chọn (Phần I)
  mcQuestions: {
    know: string[]; // VD: ["MC(1)", "MC(5)"]
    understand: string[];
    apply: string[];
  };
  // Câu hỏi TNKQ Đúng - Sai (Phần II - 4 ý a,b,c,d)
  tfQuestions: {
    know: string[]; // VD: ["Câu 1 (1a)"]
    understand: string[]; // VD: ["Câu 1 (1b, 1c)"]
    apply: string[]; // VD: ["Câu 1 (1d)"]
  };
  // Câu hỏi TNKQ Trả lời ngắn (Phần III)
  saQuestions: {
    know: string[];
    understand: string[];
    apply: string[];
  };
  // Tự luận (nếu có)
  essayQuestions: {
    know: string[];
    understand: string[];
    apply: string[];
  };
  // Tổng số câu / ý theo mức độ
  totalKnow: number;
  totalUnderstand: number;
  totalApply: number;
  totalPoints: number;
}

export interface ExamMatrixData {
  title: string;
  subjectName: string;
  durationMinutes: number;
  examCode: string;
  hasPart3: boolean; // Có phần Trả lời ngắn không (Toán/Lí/Hóa/Sinh/Địa có, Văn/Sử/Tin/GDCD...)
  rows: MatrixTopicRow[];
  totalMC: {
    know: number;
    understand: number;
    apply: number;
    total: number;
    score: number;
  };
  totalTF: {
    know: number;
    understand: number;
    apply: number;
    total: number;
    score: number;
  };
  totalSA: {
    know: number;
    understand: number;
    apply: number;
    total: number;
    score: number;
  };
  summary: {
    totalItems: number; // Tổng số câu và ý
    knowItems: number;
    understandItems: number;
    applyItems: number;
    knowScore: number;
    understandScore: number;
    applyScore: number;
    totalScore: number;
    knowPercent: number; // Tỉ lệ % (VD: 30% hoặc 40%)
    understandPercent: number; // Tỉ lệ % (VD: 40% hoặc 30%)
    applyPercent: number; // Tỉ lệ % (VD: 30%)
  };
}

// Chuẩn hóa tên chương/chủ đề chính cho các môn học
function extractChapterAndUnit(topicRaw: string, subjectId: string): { chapter: string; unit: string } {
  const clean = topicRaw.trim();
  if (clean.includes(':')) {
    const [ch, ...rest] = clean.split(':');
    return { chapter: ch.trim(), unit: rest.join(':').trim() || clean };
  }
  if (clean.includes(' - ')) {
    const [ch, ...rest] = clean.split(' - ');
    return { chapter: ch.trim(), unit: rest.join(' - ').trim() || clean };
  }
  return { chapter: clean, unit: clean };
}

// Tạo danh sách Yêu cầu cần đạt chuẩn GDPT 2018 & SGK Kết nối tri thức với cuộc sống theo nội dung kiến thức
function generateRequirementsForUnit(unit: string, subjectId: string): { know: string[]; understand: string[]; apply: string[] } {
  const uLower = unit.toLowerCase();

  // Tin học (SGK Tin học 10, 11, 12 – Kết nối tri thức với cuộc sống)
  if (subjectId === 'tinhoc') {
    if (uLower.includes('trí tuệ nhân tạo') || uLower.includes('xã hội tri thức') || /\bai\b/i.test(uLower)) {
      return {
        know: [
          'Giải thích được sơ lược về khái niệm Trí tuệ nhân tạo (AI) và nêu một số đặc trưng cơ bản (học, suy luận, nhận thức, hiểu ngôn ngữ, giải quyết vấn đề) theo SGK Tin học 12 – KNTT.',
        ],
        understand: [
          'Phân biệt được AI hẹp và AI tổng quát; phân tích được vai trò của dữ liệu, tri thức và ứng dụng AI trong các lĩnh vực đời sống.',
        ],
        apply: [
          'Chỉ ra được một số cảnh báo về nguy cơ, tác động xã hội và vấn đề đạo đức khi phát triển, sử dụng AI.',
        ],
      };
    }
    if (uLower.includes('mạng') || uLower.includes('thiết bị mạng') || uLower.includes('internet') || uLower.includes('giao thức')) {
      return {
        know: [
          'Nêu được chức năng chính của các thiết bị mạng thông dụng (Hub, Switch, WAP, Router, Modem) và nhận biết cáp xoắn UTP, đầu nối RJ45 (SGK Tin học 12 – KNTT).',
        ],
        understand: [
          'Mô tả được sơ lược vai trò của giao thức mạng, giao thức TCP/IP, hệ thống tên miền DNS và phân biệt địa chỉ IP với địa chỉ MAC.',
        ],
        apply: [
          'Kết nối được thiết bị vào mạng LAN/WLAN, chia sẻ tài nguyên tệp tin, máy in an toàn và xử lí được sự cố kết nối cơ bản.',
        ],
      };
    }
    if (uLower.includes('đạo đức') || uLower.includes('pháp luật') || uLower.includes('lừa đảo') || uLower.includes('ứng xử')) {
      return {
        know: [
          'Nêu được các quy tắc trong Bộ quy tắc ứng xử trên mạng xã hội (QĐ 874/QĐ-BTTTT) và các biểu hiện lừa đảo trên không gian mạng (SGK Tin học 12 – KNTT).',
        ],
        understand: [
          'Phân tích được ưu điểm, hạn chế của giao tiếp qua không gian mạng và lí do cần giữ gìn tính nhân văn khi tương tác trực tuyến.',
        ],
        apply: [
          'Vận dụng 3 nguyên tắc phòng tránh lừa đảo mạng và xử lí tình huống bảo vệ an toàn, bảo mật thông tin cá nhân trên môi trường số.',
        ],
      };
    }
    if (uLower.includes('html') || uLower.includes('css') || uLower.includes('web') || uLower.includes('ứng dụng tin học')) {
      return {
        know: [
          'Trình bày được cấu trúc cơ bản của trang HTML và nhận biết các thẻ định dạng văn bản, danh sách, bảng biểu, liên kết, đa phương tiện, biểu mẫu (SGK Tin học 12 – KNTT).',
        ],
        understand: [
          'Giải thích được 3 cách nhúng CSS, mô hình hộp (Box model), các bộ chọn (tag, class, id, tổ hợp, pseudo-class) và thứ tự ưu tiên CSS.',
        ],
        apply: [
          'Thiết kế và định dạng được trang web hoàn chỉnh có bố cục, liên kết điều hướng và biểu mẫu thu thập dữ liệu.',
        ],
      };
    }
    if (uLower.includes('hướng nghiệp') || uLower.includes('nghề')) {
      return {
        know: [
          'Kể tên và nêu được công việc đặc thù của một số nghề thuộc nhóm Dịch vụ và Quản trị trong ngành Công nghệ thông tin (SGK Tin học 12 – KNTT).',
        ],
        understand: [
          'Phân tích được yêu cầu về kiến thức, kĩ năng và nhu cầu nhân lực của nghề sửa chữa bảo trì máy tính, quản trị mạng, bảo mật hệ thống.',
        ],
        apply: [
          'Định hướng và tìm hiểu được ngành học, chứng chỉ phù hợp với sở thích, năng lực bản thân trong lĩnh vực Tin học.',
        ],
      };
    }
    if (uLower.includes('cơ sở dữ liệu') || uLower.includes('csdl') || uLower.includes('sql') || uLower.includes('tin học 11')) {
      return {
        know: [
          'Nêu được khái niệm CSDL quan hệ, bảng, bản ghi, trường, khoá chính, khoá ngoài và chức năng cơ bản của hệ quản trị CSDL (SGK Tin học 11 – KNTT).',
        ],
        understand: [
          'Giải thích được ý nghĩa các câu lệnh SQL (CREATE TABLE, SELECT, WHERE, ORDER BY, INNER JOIN, INSERT, UPDATE, DELETE) và phân biệt hệ điều hành Windows/Linux.',
        ],
        apply: [
          'Viết được câu truy vấn SQL để tìm kiếm, liên kết nhiều bảng và thực hiện sao lưu/phục hồi CSDL trên phần mềm quản trị.',
        ],
      };
    }
    if (uLower.includes('python') || uLower.includes('giải quyết vấn đề') || uLower.includes('biểu diễn thông tin') || uLower.includes('tin học 10')) {
      return {
        know: [
          'Nêu được các đơn vị đo dung lượng thông tin (bit, Byte, KB, MB, GB, TB), biểu diễn nhị phân và cú pháp biến, kiểu dữ liệu, rẽ nhánh, lặp, hàm trong Python (SGK Tin học 10 – KNTT).',
        ],
        understand: [
          'Giải thích được hoạt động của cấu trúc điều khiển, thao tác trên danh sách (list), xâu kí tự (str) và nhận diện các ngoại lệ thường gặp.',
        ],
        apply: [
          'Đọc hiểu, lần vết giá trị biến hoặc viết đoạn chương trình Python giải quyết bài toán tính toán và xử lí dữ liệu thực tế.',
        ],
      };
    }
  }

  // Toán học (SGK Toán 12 – Kết nối tri thức với cuộc sống)
  if (subjectId === 'toan') {
    if (uLower.includes('đạo hàm') || uLower.includes('hàm số') || uLower.includes('đơn điệu') || uLower.includes('cực trị') || uLower.includes('tiệm cận')) {
      return {
        know: ['Nhận biết tính đơn điệu, cực trị, giá trị lớn nhất/nhỏ nhất của hàm số dựa vào bảng biến thiên hoặc đồ thị (SGK Toán 12 – KNTT, Chương I).'],
        understand: ['Xác định được đường tiệm cận đứng, tiệm cận ngang, tiệm cận xiên và nhận dạng đồ thị hàm bậc ba, phân thức bậc 1/bậc 1, bậc 2/bậc 1.'],
        apply: ['Vận dụng đạo hàm giải quyết các bài toán tối ưu hoá thực tiễn (kinh tế, vật lí, hình học) và mô hình hoá bằng hàm số.'],
      };
    }
    if (uLower.includes('vectơ') && !uLower.includes('mặt phẳng') && !uLower.includes('đường thẳng') && !uLower.includes('mặt cầu')) {
      return {
        know: ['Nhận biết khái niệm vectơ trong không gian, các phép toán tổng/hiệu/tích vô hướng và hệ trục toạ độ Oxyz (SGK Toán 12 – KNTT, Chương II).'],
        understand: ['Tính được biểu thức toạ độ của các phép toán vectơ, độ dài vectơ và góc giữa hai vectơ trong không gian Oxyz.'],
        apply: ['Vận dụng toạ độ vectơ trong không gian Oxyz để giải quyết bài toán hình học và xác định vị trí, lực trong thực tế.'],
      };
    }
    if (uLower.includes('mẫu số liệu') || uLower.includes('phân tán') || uLower.includes('tứ phân vị') || uLower.includes('phương sai')) {
      return {
        know: ['Nhận biết ý nghĩa của khoảng biến thiên, khoảng tứ phân vị, phương sai và độ lệch chuẩn của mẫu số liệu ghép nhóm (SGK Toán 12 – KNTT, Chương III).'],
        understand: ['Tính được khoảng biến thiên, tứ phân vị Q1, Q3, phương sai và độ lệch chuẩn từ bảng tần số ghép nhóm.'],
        apply: ['Sử dụng các số đặc trưng đo mức độ phân tán để so sánh, đánh giá độ ổn định hoặc rủi ro của hai mẫu số liệu thực tiễn.'],
      };
    }
    if (uLower.includes('tích phân') || uLower.includes('nguyên hàm')) {
      return {
        know: ['Nhận biết định nghĩa, tính chất và bảng nguyên hàm của một số hàm số sơ cấp; định nghĩa tích phân (SGK Toán 12 – KNTT, Chương IV).'],
        understand: ['Tính được nguyên hàm, tích phân và thiết lập công thức tính diện tích hình phẳng, thể tích vật thể tròn xoay.'],
        apply: ['Vận dụng tích phân giải quyết các bài toán thực tiễn về chuyển động, diện tích thiết kế và thể tích vật thể.'],
      };
    }
    if (uLower.includes('tọa độ') || uLower.includes('toạ độ') || uLower.includes('oxyz') || uLower.includes('mặt phẳng') || uLower.includes('đường thẳng') || uLower.includes('mặt cầu')) {
      return {
        know: ['Nhận biết vectơ pháp tuyến của mặt phẳng, vectơ chỉ phương của đường thẳng, tâm và bán kính mặt cầu trong Oxyz (SGK Toán 12 – KNTT, Chương V).'],
        understand: ['Viết được phương trình mặt phẳng, phương trình đường thẳng (tham số, chính tắc) và phương trình mặt cầu; xét vị trí tương đối.'],
        apply: ['Tính được góc, khoảng cách trong không gian Oxyz và mô hình hoá các bài toán kiến trúc, kĩ thuật, định vị thực tế.'],
      };
    }
    if (uLower.includes('xác suất') || uLower.includes('bayes')) {
      return {
        know: ['Nhận biết khái niệm xác suất có điều kiện P(A|B) và đọc hiểu sơ đồ hình cây xác suất (SGK Toán 12 – KNTT, Chương VI).'],
        understand: ['Tính được xác suất có điều kiện bằng công thức định nghĩa, công thức nhân xác suất và công thức xác suất toàn phần.'],
        apply: ['Vận dụng công thức Bayes để giải quyết các bài toán dự báo, xét nghiệm y khoa và kiểm tra chất lượng sản phẩm trong thực tiễn.'],
      };
    }
  }

  // Vật lí (SGK Vật lí 12 – Kết nối tri thức với cuộc sống)
  if (subjectId === 'vatly') {
    if (uLower.includes('nhiệt')) {
      return {
        know: ['Nêu được mô hình động học phân tử, các quá trình chuyển thể, thang nhiệt độ Kelvin–Celsius và Định luật 1 nhiệt động lực học ΔU = A + Q (SGK Vật lí 12 – KNTT, Chương I).'],
        understand: ['Giải thích được ý nghĩa vật lí và công thức xác định nhiệt dung riêng, nhiệt nóng chảy riêng, nhiệt hoá hơi riêng.'],
        apply: ['Tính nhiệt lượng, nội năng, hiệu suất trao đổi nhiệt và phân tích đồ thị quá trình chuyển thể trong thí nghiệm thực tế.'],
      };
    }
    if (uLower.includes('khí lí tưởng') || uLower.includes('boyle') || uLower.includes('charles')) {
      return {
        know: ['Phát biểu được mô hình khí lí tưởng, định luật Boyle, định luật Charles và phương trình trạng thái pV/T = const (SGK Vật lí 12 – KNTT, Chương II).'],
        understand: ['Phân tích được đồ thị đẳng nhiệt, đẳng áp và mối liên hệ giữa áp suất chất khí với động năng trung bình của phân tử.'],
        apply: ['Vận dụng phương trình trạng thái và phương trình Clapeyron pV = nRT giải bài toán biến đổi trạng thái khí trong đời sống.'],
      };
    }
    if (uLower.includes('từ trường') || uLower.includes('cảm ứng điện từ') || uLower.includes('xoay chiều')) {
      return {
        know: ['Nêu được khái niệm từ trường, cảm ứng từ B, từ thông Φ, định luật Faraday và nguyên tắc tạo dòng điện xoay chiều (SGK Vật lí 12 – KNTT, Chương III).'],
        understand: ['Xác định được chiều và độ lớn lực từ F = BILsinα, chiều dòng điện cảm ứng theo định luật Lenz và các giá trị hiệu dụng xoay chiều.'],
        apply: ['Vận dụng hiện tượng cảm ứng điện từ giải thích hoạt động máy phát điện, máy biến áp, truyền tải điện năng và sóng điện từ.'],
      };
    }
    if (uLower.includes('hạt nhân') || uLower.includes('phóng xạ') || uLower.includes('phân hạch')) {
      return {
        know: ['Nêu được cấu trúc hạt nhân, độ hụt khối Δm, năng lượng liên kết riêng, hiện tượng phóng xạ, phân hạch và nhiệt hạch (SGK Vật lí 12 – KNTT, Chương IV).'],
        understand: ['Viết được phương trình phản ứng hạt nhân, so sánh độ bền vững hạt nhân và giải thích quy luật phân rã theo chu kì bán rã T.'],
        apply: ['Tính năng lượng toả/thu của phản ứng hạt nhân, tuổi mẫu cổ vật bằng phóng xạ và đánh giá quy tắc an toàn phóng xạ.'],
      };
    }
    if (uLower.includes('dao động') || uLower.includes('sóng')) {
      return {
        know: ['Nêu được các đại lượng đặc trưng của dao động điều hoà và sóng cơ, sóng điện từ (SGK Vật lí 11 – KNTT).'],
        understand: ['Phân tích được đồ thị dao động điều hoà, sự biến đổi động năng – thế năng và điều kiện giao thoa, sóng dừng.'],
        apply: ['Vận dụng phương trình dao động và truyền sóng để xác định li độ, vận tốc, gia tốc và bước sóng trong thực tiễn.'],
      };
    }
  }

  // Hóa học (SGK Hóa học 12 – Kết nối tri thức với cuộc sống)
  if (subjectId === 'hoahoc') {
    if (uLower.includes('ester') || uLower.includes('lipid')) {
      return {
        know: ['Nêu được khái niệm, công thức chung, danh pháp IUPAC của ester, chất béo, xà phòng và chất giặt rửa (SGK Hóa học 12 – KNTT, Chương 1).'],
        understand: ['Trình bày được tính chất hoá học đặc trưng (phản ứng thuỷ phân, xà phòng hoá) và cơ chế giặt rửa.'],
        apply: ['Tính toán hiệu suất, khối lượng sản phẩm phản ứng ester hoá / xà phòng hoá và giải thích ứng dụng thực tiễn.'],
      };
    }
    if (uLower.includes('carbohydrate') || uLower.includes('glucose') || uLower.includes('cellulose')) {
      return {
        know: ['Phân loại được monosaccharide (glucose, fructose), disaccharide (saccharose, maltose) và polysaccharide (tinh bột, cellulose) (SGK Hóa học 12 – KNTT, Chương 2).'],
        understand: ['Giải thích được tính chất hoá học của nhóm –OH polyalcohol, nhóm aldehyde với thuốc thử Tollens, Cu(OH)2 và phản ứng màu với iodine.'],
        apply: ['Giải bài tập lên men, thuỷ phân carbohydrate và giải thích vai trò dinh dưỡng – công nghiệp thực tiễn.'],
      };
    }
    if (uLower.includes('nitrogen') || uLower.includes('amine') || uLower.includes('amino acid') || uLower.includes('protein')) {
      return {
        know: ['Gọi được tên theo danh pháp IUPAC của amine, amino acid và nêu cấu tạo liên kết peptide, protein, enzyme (SGK Hóa học 12 – KNTT, Chương 3).'],
        understand: ['Giải thích được tính base của amine, tính lưỡng tính và điểm đẳng điện của amino acid, phản ứng màu biuret và sự đông tụ protein.'],
        apply: ['Vận dụng tính chất amine, amino acid, peptide để giải bài tập định lượng và liên hệ sinh học – đời sống.'],
      };
    }
    if (uLower.includes('polymer')) {
      return {
        know: ['Nêu được khái niệm polymer, mắt xích, hệ số polymer hoá và phân loại chất dẻo, vật liệu composite, tơ, cao su, keo dán (SGK Hóa học 12 – KNTT, Chương 4).'],
        understand: ['Phân biệt được phản ứng trùng hợp và phản ứng trùng ngưng; giải thích tính chất vật lí của các vật liệu polymer thông dụng.'],
        apply: ['Viết được phương trình điều chế polymer tiêu biểu và đề xuất giải pháp sử dụng, tái chế chất dẻo bảo vệ môi trường.'],
      };
    }
    if (uLower.includes('pin điện') || uLower.includes('điện phân')) {
      return {
        know: ['Nêu được khái niệm cặp oxi hoá – khử, thế điện cực chuẩn E° và cấu tạo pin Galvani (SGK Hóa học 12 – KNTT, Chương 5).'],
        understand: ['Viết được bán phản ứng tại anode, cathode trong pin điện và quá trình điện phân dung dịch/nóng chảy.'],
        apply: ['Tính sức điện động chuẩn E°pin = E°cathode - E°anode và giải bài toán điện phân ứng dụng trong luyện kim, mạ điện.'],
      };
    }
    if (uLower.includes('đại cương') || uLower.includes('hợp kim') || uLower.includes('ăn mòn')) {
      return {
        know: ['Nêu được đặc điểm cấu tạo tinh thể kim loại, tính chất vật lí chung và khái niệm hợp kim, ăn mòn kim loại (SGK Hóa học 12 – KNTT, Chương 6).'],
        understand: ['Giải thích được nguyên tắc tách kim loại (thuỷ luyện, nhiệt luyện, điện phân) và phân biệt ăn mòn hoá học với ăn mòn điện hoá.'],
        apply: ['Giải bài tập khử oxide kim loại, phản ứng kim loại – dung dịch muối và đề xuất phương pháp chống ăn mòn điện hoá thực tế.'],
      };
    }
    if (uLower.includes('nhóm ia') || uLower.includes('nhóm iia') || uLower.includes('nước cứng')) {
      return {
        know: ['Nêu được vị trí, tính chất vật lí/hoá học đặc trưng của kim loại nhóm IA, nhóm IIA và khái niệm nước cứng (SGK Hóa học 12 – KNTT, Chương 7).'],
        understand: ['Phân biệt được nước cứng tạm thời, vĩnh cửu, toàn phần và giải thích phương pháp làm mềm nước cứng, ứng dụng muối carbonate/sulfate.'],
        apply: ['Giải bài tập định lượng hỗn hợp kim loại kiềm, kiềm thổ tác dụng với nước/acid và xử lí tình huống làm mềm nước trong sinh hoạt.'],
      };
    }
    if (uLower.includes('chuyển tiếp') || uLower.includes('phức chất')) {
      return {
        know: ['Nêu được cấu hình electron, số oxi hoá đặc trưng của kim loại chuyển tiếp dãy thứ nhất (Cr, Mn, Fe, Cu) và cấu tạo phức chất (SGK Hóa học 12 – KNTT, Chương 8).'],
        understand: ['Xác định được nguyên tử trung tâm, phối tử, số phối trí, dạng hình học cơ bản (tứ diện, vuông phẳng, bát diện) và màu sắc phức chất aqua.'],
        apply: ['Giải thích được sự thay thế phối tử của phức chất trong dung dịch và ứng dụng chuẩn độ muối Fe(II) bằng dung dịch KMnO4.'],
      };
    }
  }

  // Sinh học (SGK Sinh học 12 – Kết nối tri thức với cuộc sống)
  if (subjectId === 'sinhhoc') {
    if (uLower.includes('di truyền phân tử') || uLower.includes('dna') || uLower.includes('gene')) {
      return {
        know: ['Trình bày được cấu trúc DNA, RNA, cơ chế tái bản DNA, phiên mã, dịch mã và khái niệm đột biến gene (SGK Sinh học 12 – KNTT, Chương 1).'],
        understand: ['Giải thích được cơ chế điều hoà biểu hiện gene (Operon lac) và nguyên lí công nghệ DNA tái tổ hợp.'],
        apply: ['Tính số nucleotide theo nguyên tắc bổ sung và đánh giá ứng dụng, đạo đức sinh học của công nghệ gene.'],
      };
    }
    if (uLower.includes('nhiễm sắc thể') || uLower.includes('mendel')) {
      return {
        know: ['Nêu được nội dung các quy luật di truyền Mendel, di truyền liên kết gene, hoán vị gene và các dạng đột biến NST (SGK Sinh học 12 – KNTT, Chương 2).'],
        understand: ['Phân tích được cơ sở tế bào học của sự phân li độc lập, mở rộng học thuyết Mendel, di truyền ngoài nhân và liên kết giới tính.'],
        apply: ['Giải bài tập phép lai phân tích, xác định tần số hoán vị gene, tỉ lệ kiểu gene/kiểu hình và số NST ở thể đột biến.'],
      };
    }
    if (uLower.includes('quần thể') && (uLower.includes('di truyền') || uLower.includes('hardy') || uLower.includes('người'))) {
      return {
        know: ['Nêu được các đặc trưng di truyền của quần thể (tần số allele, tần số kiểu gene) và khái niệm di truyền học người (SGK Sinh học 12 – KNTT, Chương 3).'],
        understand: ['Phân tích được trạng thái cân bằng di truyền Hardy–Weinberg (p² + 2pq + q² = 1) và vai trò của tư vấn di truyền y học.'],
        apply: ['Tính được tần số allele, tần số kiểu gene và dự đoán nguy cơ mắc bệnh di truyền thông qua phân tích phả hệ.'],
      };
    }
    if (uLower.includes('tiến hoá') || uLower.includes('tiến hóa') || uLower.includes('darwin')) {
      return {
        know: ['Nêu được các bằng chứng tiến hoá, quan niệm Darwin và các nhân tố tiến hoá theo thuyết tiến hoá tổng hợp hiện đại (SGK Sinh học 12 – KNTT, Chương 4).'],
        understand: ['Phân biệt được vai trò của đột biến, dòng gene, chọn lọc tự nhiên, phiêu bạt di truyền và các cơ chế cách li hình thành loài.'],
        apply: ['Giải thích được sự hình thành đặc điểm thích nghi (ví dụ kháng thuốc kháng sinh ở vi khuẩn) và quá trình phát sinh loài người.'],
      };
    }
    if (uLower.includes('môi trường') || uLower.includes('nhân tố sinh thái') || uLower.includes('quần thể sinh vật')) {
      return {
        know: ['Nêu được khái niệm môi trường, quy luật giới hạn sinh thái và các đặc trưng cơ bản của quần thể sinh vật (SGK Sinh học 12 – KNTT, Chương 5).'],
        understand: ['Phân tích được ảnh hưởng của nhân tố vô sinh/hữu sinh, kiểu phân bố cá thể và hai kiểu đường cong tăng trưởng quần thể.'],
        apply: ['Vận dụng hiểu biết về mật độ, kích thước và biến động số lượng quần thể vào khai thác hợp lí tài nguyên sinh vật và phòng trừ sâu hại.'],
      };
    }
    if (uLower.includes('quần xã') || uLower.includes('hệ sinh thái')) {
      return {
        know: ['Nêu được các đặc trưng của quần xã sinh vật, diễn thế sinh thái và thành phần cấu trúc của hệ sinh thái (SGK Sinh học 12 – KNTT, Chương 6).'],
        understand: ['Phân tích được chuỗi thức ăn, lưới thức ăn, tháp sinh thái, dòng năng lượng qua các bậc dinh dưỡng và chu trình sinh–địa–hoá.'],
        apply: ['Tính được hiệu suất sinh thái giữa các bậc dinh dưỡng và đề xuất biện pháp giữ cân bằng hệ sinh thái tự nhiên/nhân tạo.'],
      };
    }
    if (uLower.includes('sinh quyển') || uLower.includes('phục hồi') || uLower.includes('bảo tồn') || uLower.includes('bền vững')) {
      return {
        know: ['Nêu được khái niệm sinh quyển, khu sinh học (biome), sinh thái học phục hồi và phát triển bền vững (SGK Sinh học 12 – KNTT, Chương 7).'],
        understand: ['Giải thích được nguyên nhân suy giảm đa dạng sinh học và các biện pháp phục hồi hệ sinh thái bị suy thoái.'],
        apply: ['Đề xuất được giải pháp hành động cụ thể bảo vệ đa dạng sinh học, giảm rác thải nhựa và phát triển bền vững tại địa phương.'],
      };
    }
  }

  // Địa lí (SGK Địa lí 12 – Kết nối tri thức với cuộc sống, KHÔNG dùng Atlat theo quy chế GDPT 2018)
  if (subjectId === 'diali') {
    if (
      uLower.includes('tự nhiên') ||
      uLower.includes('vị trí') ||
      uLower.includes('thiên nhiên') ||
      uLower.includes('môi trường') ||
      uLower.includes('địa hình') ||
      uLower.includes('khí hậu') ||
      uLower.includes('sông ngòi') ||
      uLower.includes('sinh vật')
    ) {
      return {
        know: ['Trình bày được đặc điểm vị trí địa lí, phạm vi lãnh thổ và biểu hiện thiên nhiên nhiệt đới ẩm gió mùa của Việt Nam (SGK Địa lí 12 – KNTT, Chương 1).'],
        understand: ['Giải thích được nguyên nhân và biểu hiện sự phân hoá đa dạng của thiên nhiên theo Bắc–Nam, Đông–Tây và độ cao.'],
        apply: ['Đánh giá được ảnh hưởng của thiên nhiên phân hoá và đề xuất biện pháp sử dụng hợp lí tài nguyên, bảo vệ môi trường, phòng chống thiên tai.'],
      };
    }
    if (uLower.includes('dân cư') || uLower.includes('lao động') || uLower.includes('đô thị')) {
      return {
        know: ['Trình bày được đặc điểm quy mô, cơ cấu dân số, phân bố dân cư, nguồn lao động và quá trình đô thị hoá ở Việt Nam (SGK Địa lí 12 – KNTT, Chương 2).'],
        understand: ['Phân tích được nguyên nhân chuyển dịch cơ cấu lao động, tỉ lệ thất nghiệp/thiếu việc làm và ảnh hưởng của đô thị hoá tới kinh tế–xã hội.'],
        apply: ['Nhận xét bảng số liệu, biểu đồ dân số/lao động và đề xuất giải pháp giải quyết việc làm, phát triển đô thị bền vững.'],
      };
    }
    if (uLower.includes('ngành kinh tế') || uLower.includes('nông nghiệp') || uLower.includes('công nghiệp') || uLower.includes('dịch vụ')) {
      return {
        know: ['Trình bày được sự chuyển dịch cơ cấu kinh tế và tình hình phát triển các ngành nông–lâm–thuỷ sản, công nghiệp, dịch vụ (SGK Địa lí 12 – KNTT, Chương 3).'],
        understand: ['Giải thích được thế mạnh phát triển, xu hướng chuyển dịch xanh/công nghệ cao trong từng ngành kinh tế trọng điểm.'],
        apply: ['Phân tích số liệu cơ cấu GDP, sản lượng các ngành và giải thích sự phân bố các trung tâm công nghiệp, tuyến giao thông, du lịch.'],
      };
    }
    if (uLower.includes('vùng') || uLower.includes('biển đảo') || uLower.includes('kinh tế – xã hội')) {
      return {
        know: ['Trình bày được thế mạnh, hạn chế và phương hướng phát triển của 6 vùng kinh tế–xã hội và kinh tế biển đảo Việt Nam (SGK Địa lí 12 – KNTT, Chương 4).'],
        understand: ['Giải thích được mối liên hệ giữa điều kiện tự nhiên/tài nguyên với chuyên môn hoá sản xuất của mỗi vùng và an ninh quốc phòng Biển Đông.'],
        apply: ['Phân tích và so sánh chỉ tiêu phát triển giữa các vùng kinh tế thông qua bảng số liệu và biểu đồ địa lí.'],
      };
    }
    if (uLower.includes('bản đồ') || uLower.includes('bảng số liệu') || uLower.includes('biểu đồ') || uLower.includes('kĩ năng')) {
      return {
        know: ['Nhận biết được các dạng biểu đồ địa lí chuẩn (tròn, cột, kết hợp, đường, miền) và cách tính các chỉ tiêu cơ bản (mật độ, bình quân, tốc độ tăng trưởng) (SGK Địa lí 12 – KNTT).'],
        understand: ['Lựa chọn được dạng biểu đồ thích hợp nhất với bảng số liệu và đọc hiểu nhận xét từ lược đồ, biểu đồ cho sẵn (không dùng Atlat).'],
        apply: ['Tính toán chính xác số liệu địa lí, xử lí tỉ trọng/tốc độ tăng trưởng và rút ra nhận xét tổng hợp từ bảng số liệu thực tiễn.'],
      };
    }
  }

  // Lịch sử (SGK Lịch sử 12 – Kết nối tri thức với cuộc sống)
  if (subjectId === 'lichsu') {
    return {
      know: [`Trình bày được các sự kiện, mốc thời gian và nhân vật lịch sử cốt lõi thuộc ${unit} (SGK Lịch sử 12 – Kết nối tri thức).`],
      understand: [`Phân tích được nguyên nhân, diễn biến chính, kết quả và ý nghĩa lịch sử của các sự kiện trong ${unit}.`],
      apply: [`Khai thác tư liệu lịch sử, đánh giá vai trò và rút ra bài học kinh nghiệm liên hệ với công cuộc xây dựng, bảo vệ Tổ quốc hiện nay.`],
    };
  }

  // Giáo dục Kinh tế & Pháp luật (SGK GDKT&PL 12 – Kết nối tri thức với cuộc sống)
  if (subjectId === 'gdktpl') {
    return {
      know: [`Nêu được các khái niệm, chỉ tiêu kinh tế hoặc quy định pháp luật cơ bản về ${unit} (SGK GDKT&PL 12 – Kết nối tri thức).`],
      understand: [`Giải thích được ý nghĩa, vai trò và phân biệt được các hình thức, hành vi đúng/sai trong ${unit}.`],
      apply: [`Vận dụng kiến thức kinh tế và pháp luật để đánh giá, xử lí các tình huống thực tiễn của công dân và doanh nghiệp.`],
    };
  }

  // Tiếng Anh (SGK Tiếng Anh 12 – Global Success / Kết nối tri thức với cuộc sống)
  if (subjectId === 'tienganh') {
    return {
      know: [`Nhận diện được từ vựng, cụm từ cố định và cấu trúc ngữ pháp trọng tâm thuộc ${unit} (SGK Tiếng Anh 12 – Global Success).`],
      understand: [`Hiểu và chọn đúng dạng từ, thì, mệnh đề hoặc liên kết câu phù hợp ngữ cảnh giao tiếp.`],
      apply: [`Vận dụng kĩ năng đọc hiểu, sắp xếp đoạn hội thoại/văn bản và suy luận ý chính theo chuẩn đề thi Tốt nghiệp THPT.`],
    };
  }

  // Công nghệ – Định hướng Công nghiệp (SGK Công nghệ 12 Điện – Điện tử – Kết nối tri thức với cuộc sống)
  if (subjectId === 'congnghe_cn') {
    if (uLower.includes('hệ thống điện') || uLower.includes('sản xuất điện')) {
      return {
        know: ['Nêu được khái niệm, vai trò của hệ thống điện quốc gia, các cấp điện áp (500 kV, 220 kV, 110 kV...), tần số 50 Hz và các phương pháp sản xuất điện năng (SGK Công nghệ 12 Điện–Điện tử – KNTT).'],
        understand: ['Giải thích được nguyên lí làm việc của nhà máy thuỷ điện, nhiệt điện, điện mặt trời, điện gió và vai trò của Trung tâm điều độ hệ thống điện.'],
        apply: ['Tính toán tỉ số biến áp và phân tích sơ đồ truyền tải, phân phối điện năng từ nhà máy đến hộ tiêu thụ.'],
      };
    }
    if (uLower.includes('ba pha') || uLower.includes('mạch điện xoay chiều')) {
      return {
        know: ['Trình bày được cấu tạo máy phát điện ba pha, cách nối hình sao (Y) và tam giác (Δ), cấu tạo động cơ không đồng bộ ba pha (SGK Công nghệ 12 Điện–Điện tử – KNTT).'],
        understand: ['Phân biệt được quan hệ đại lượng dây và pha khi nối sao (Ud = √3 Up, Id = Ip) và nối tam giác (Ud = Up, Id = √3 Ip).'],
        apply: ['Tính toán được dòng điện, điện áp, tốc độ từ trường quay n1 = 60f/p, hệ số trượt s và chọn cách đấu dây động cơ phù hợp lưới điện.'],
      };
    }
    if (uLower.includes('mạng điện hạ áp') || uLower.includes('sinh hoạt') || uLower.includes('an toàn')) {
      return {
        know: ['Nhận biết được các thiết bị đóng cắt, bảo vệ trong mạng điện gia đình (công tắc, cầu dao, aptomat MCB, thiết bị chống rò ELCB/RCCB) và quy ước màu dây (SGK Công nghệ 12 Điện–Điện tử – KNTT).'],
        understand: ['Giải thích được nguyên lí bảo vệ quá tải/ngắn mạch/chống giật và sơ đồ nguyên lí, sơ đồ lắp đặt mạch điện sinh hoạt.'],
        apply: ['Tính toán phụ tải tổng, lựa chọn aptomat, tiết diện dây dẫn phù hợp và đề xuất biện pháp sử dụng điện an toàn, tiết kiệm.'],
      };
    }
    if (uLower.includes('linh kiện')) {
      return {
        know: ['Nhận biết được kí hiệu, thông số kĩ thuật và chức năng của điện trở, tụ điện, cuộn cảm, diode bán dẫn, transistor lưỡng cực BJT và IC (SGK Công nghệ 12 Điện–Điện tử – KNTT).'],
        understand: ['Giải thích được tính dẫn điện một chiều của diode (chỉnh lưu AC–DC) và nguyên lí khuếch đại/khoá chuyển mạch của transistor BJT.'],
        apply: ['Đọc được trị số linh kiện và lựa chọn linh kiện phù hợp khi lắp ráp, kiểm tra mạch điện tử cơ bản.'],
      };
    }
    if (uLower.includes('tương tự') || uLower.includes('op-amp')) {
      return {
        know: ['Nêu được đặc điểm và kí hiệu các đầu vào đảo (V-), không đảo (V+) của khuếch đại thuật toán Op-Amp (SGK Công nghệ 12 Điện–Điện tử – KNTT).'],
        understand: ['Phân biệt được nguyên lí mạch khuếch đại đảo, khuếch đại không đảo, mạch cộng và mạch so sánh điện áp dùng Op-Amp.'],
        apply: ['Tính được hệ số khuếch đại điện áp hoặc trạng thái đầu ra của mạch ứng dụng Op-Amp trong cảm biến tự động.'],
      };
    }
    if (uLower.includes('điện tử số') || uLower.includes('logic') || uLower.includes('vi điều khiển')) {
      return {
        know: ['Nêu được bảng chân lí các cổng logic cơ bản (AND, OR, NOT, NAND, NOR, XOR) và cấu trúc khối của vi điều khiển (CPU, ROM/RAM, I/O) (SGK Công nghệ 12 Điện–Điện tử – KNTT).'],
        understand: ['Phân tích được biểu thức logic tổ hợp từ mạch cổng logic và nguyên lí phối ghép cảm biến (LDR, nhiệt) với vi điều khiển qua rơ le/triac.'],
        apply: ['Thiết kế được hàm logic điều khiển đơn giản hoặc mô tả lưu đồ hoạt động hệ thống tự động sử dụng vi điều khiển.'],
      };
    }
  }

  // Công nghệ – Định hướng Nông nghiệp (SGK Công nghệ 12 Lâm nghiệp – Thủy sản – Kết nối tri thức với cuộc sống)
  if (subjectId === 'congnghe_nn') {
    if (uLower.includes('vai trò') || uLower.includes('suy thoái')) {
      return {
        know: ['Trình bày được vai trò kinh tế, sinh thái của rừng, phân loại 3 loại rừng (đặc dụng, phòng hộ, sản xuất) và thực trạng suy thoái rừng (SGK Công nghệ 12 Lâm nghiệp–Thủy sản – KNTT).'],
        understand: ['Phân tích được nguyên nhân suy thoái tài nguyên rừng và ý nghĩa của việc hấp thụ CO2, tham gia thị trường tín chỉ carbon rừng.'],
        apply: ['Đề xuất được biện pháp phù hợp để quản lí, phát triển và khai thác bền vững từng loại rừng tại địa phương.'],
      };
    }
    if (uLower.includes('sinh trưởng') || uLower.includes('trồng') || uLower.includes('chăm sóc')) {
      return {
        know: ['Nêu được các quy luật sinh trưởng cây rừng, phương pháp nhân giống hữu tính/vô tính và thành phần hỗn hợp ruột bầu đất (SGK Công nghệ 12 Lâm nghiệp–Thủy sản – KNTT).'],
        understand: ['Giải thích được quy trình đào hố, bón lót, thao tác rạch bầu nilon khi trồng và mục đích chăm sóc (làm cỏ, xới đất, tỉa thưa).'],
        apply: ['Lựa chọn thời vụ, mật độ và lập quy trình trồng, nuôi dưỡng rừng kinh tế phù hợp điều kiện sinh thái.'],
      };
    }
    if (uLower.includes('bảo vệ') && uLower.includes('cháy rừng')) {
      return {
        know: ['Nêu được 5 cấp dự báo cháy rừng (I–V), khái niệm đường băng cản lửa và phương châm phòng cháy chữa cháy rừng (SGK Công nghệ 12 Lâm nghiệp–Thủy sản – KNTT).'],
        understand: ['Phân biệt được nguyên nhân sâu bệnh hại rừng, các loại rừng có nguy cơ cháy cao (thông, tràm, khộp) và biện pháp phòng trừ tổng hợp.'],
        apply: ['Vận dụng kiến thức PCCCR để đề xuất phương án tuần tra, làm đường băng cản lửa và xử lí tình huống cháy rừng kịp thời.'],
      };
    }
    if (uLower.includes('môi trường') || uLower.includes('chất lượng nước')) {
      return {
        know: ['Nêu được các chỉ tiêu lí–hoá–sinh của môi trường nước nuôi thuỷ sản (nhiệt độ, pH 7.0–8.5, độ mặn, DO ≥ 4–5 mg/L, NH3, màu nước chuẩn) (SGK Công nghệ 12 Lâm nghiệp–Thủy sản – KNTT).'],
        understand: ['Giải thích được nguyên nhân cá nổi đầu lúc rạng sáng, vai trò của tảo có lợi và tác dụng của bón vôi cải tạo ao, chạy quạt nước.'],
        apply: ['Đánh giá được các thông số quan trắc nước ao nuôi thực tế và đề xuất giải pháp xử lí khi môi trường nước biến động bất lợi.'],
      };
    }
    if (uLower.includes('giống') || uLower.includes('ras') || uLower.includes('biofloc')) {
      return {
        know: ['Nêu được các đối tượng thuỷ sản nuôi chủ lực, nguyên lí hệ thống nuôi tuần hoàn RAS và công nghệ Biofloc (SGK Công nghệ 12 Lâm nghiệp–Thủy sản – KNTT).'],
        understand: ['Phân tích được ưu điểm của công nghệ RAS (tiết kiệm nước, an toàn sinh học) và cơ chế bổ sung nguồn carbon (C:N) trong Biofloc.'],
        apply: ['Lựa chọn quy trình ương nuôi, khẩu phần thức ăn và mô hình nuôi công nghệ cao phù hợp điều kiện sản xuất thực tế.'],
      };
    }
    if (uLower.includes('bệnh') || uLower.includes('nguồn lợi')) {
      return {
        know: ['Nêu được nguyên tắc "phòng bệnh là chính", tác nhân gây bệnh đốm trắng (WSSV), gan tụy cấp và các hành vi bị cấm theo Luật Thuỷ sản (SGK Công nghệ 12 Lâm nghiệp–Thủy sản – KNTT).'],
        understand: ['Giải thích được vai trò của chế phẩm vi sinh (probiotic), vaccine, con giống kiểm dịch và tác hại của kháng sinh cấm, khai thác IUU.'],
        apply: ['Đề xuất biện pháp phòng trị bệnh theo hướng an toàn sinh học VietGAP và giải pháp bảo vệ, tái tạo nguồn lợi thuỷ sản bền vững.'],
      };
    }
  }

  // Mặc định chung cho các nội dung mở rộng theo chuẩn SGK Kết nối tri thức với cuộc sống
  return {
    know: [
      `Nhận biết, nêu được các định nghĩa, quy tắc và khái niệm cơ bản về ${unit} theo SGK Kết nối tri thức với cuộc sống.`,
      'Ghi nhớ các thuật ngữ, công thức và dữ kiện cốt lõi theo chuẩn chương trình GDPT 2018.',
    ],
    understand: [
      `Giải thích, phân biệt và làm rõ được bản chất của các hiện tượng, nội dung liên quan đến ${unit}.`,
      'Liên hệ và giải thích được các mối quan hệ nguyên nhân – kết quả trong bài học SGK Kết nối tri thức.',
    ],
    apply: [
      `Vận dụng các kiến thức về ${unit} để giải quyết bài tập, tình huống thực tế và các vấn đề liên môn.`,
    ],
  };
}

/**
 * Phân tích đề thi thực tế và trích xuất Khung Ma trận + Bản đặc tả chuẩn CV 7991/BGDĐT-GDTrH
 */
export function generateExamMatrixAndSpecification(exam: Exam): ExamMatrixData {
  const subjectId = exam.subjectId || 'tinhoc';
  const subjectInfo = SUBJECTS.find((s) => s.id === subjectId);
  const subjectName = subjectInfo?.name || subjectId.toUpperCase();
  const durationMinutes = exam.durationMinutes || (subjectId === 'toan' ? 90 : 50);
  const examCode = exam.code || '101';

  const hasPart3 = exam.questions.some((q) => q.type === 'short_answer');

  // Gom nhóm câu hỏi theo chủ đề (topic)
  const topicMap = new Map<string, Question[]>();
  exam.questions.forEach((q) => {
    const rawTopic = (q.topic || 'Tổng hợp kiến thức').trim();
    if (!topicMap.has(rawTopic)) {
      topicMap.set(rawTopic, []);
    }
    topicMap.get(rawTopic)!.push(q);
  });

  // Đếm thứ tự cho từng phần để hiển thị MC(1), Câu 1 YN (1a)...
  let mcCounter = 0;
  let tfCounter = 0;
  let saCounter = 0;

  // Lập bản đồ câu hỏi và mã số hiển thị
  const qCodeMap = new Map<string, { label: string; subLabels?: Record<string, string> }>();

  exam.questions.forEach((q, idx) => {
    if (q.type === 'multiple_choice') {
      mcCounter++;
      qCodeMap.set(q.id || `q_${idx}`, { label: `MC(${mcCounter})` });
    } else if (q.type === 'true_false') {
      tfCounter++;
      const subMap: Record<string, string> = {};
      const subKeys = ['a', 'b', 'c', 'd'];
      subKeys.forEach((k) => {
        subMap[k] = `Câu ${tfCounter} (${tfCounter}${k})`;
      });
      qCodeMap.set(q.id || `q_${idx}`, {
        label: `Câu ${tfCounter}`,
        subLabels: subMap,
      });
    } else if (q.type === 'short_answer') {
      saCounter++;
      qCodeMap.set(q.id || `q_${idx}`, { label: `TLN(${saCounter})` });
    }
  });

  const rows: MatrixTopicRow[] = [];
  let stt = 0;

  let totalMCKnow = 0;
  let totalMCUnderstand = 0;
  let totalMCApply = 0;

  let totalTFKnow = 0;
  let totalTFUnderstand = 0;
  let totalTFApply = 0;

  let totalSAKnow = 0;
  let totalSAUnderstand = 0;
  let totalSAApply = 0;

  topicMap.forEach((questionsInTopic, topicKey) => {
    stt++;
    const { chapter, unit } = extractChapterAndUnit(topicKey, subjectId);
    const requirements = generateRequirementsForUnit(unit, subjectId);

    const row: MatrixTopicRow = {
      stt,
      chapterTitle: chapter,
      knowledgeUnit: unit,
      requirements,
      mcQuestions: { know: [], understand: [], apply: [] },
      tfQuestions: { know: [], understand: [], apply: [] },
      saQuestions: { know: [], understand: [], apply: [] },
      essayQuestions: { know: [], understand: [], apply: [] },
      totalKnow: 0,
      totalUnderstand: 0,
      totalApply: 0,
      totalPoints: 0,
    };

    questionsInTopic.forEach((q, qIndex) => {
      const codeInfo = qCodeMap.get(q.id || `q_${qIndex}`) || { label: `C${qIndex + 1}` };
      const diff = q.difficulty || 'thong_hieu';

      if (q.type === 'multiple_choice') {
        if (diff === 'nhan_biet') {
          row.mcQuestions.know.push(codeInfo.label);
          row.totalKnow++;
          totalMCKnow++;
        } else if (diff === 'thong_hieu') {
          row.mcQuestions.understand.push(codeInfo.label);
          row.totalUnderstand++;
          totalMCUnderstand++;
        } else {
          row.mcQuestions.apply.push(codeInfo.label);
          row.totalApply++;
          totalMCApply++;
        }
        row.totalPoints += 0.25;
      } else if (q.type === 'true_false') {
        // Mỗi câu đúng sai gồm 4 ý a, b, c, d
        // Phân bổ các ý: ý a (Biết), ý b, c (Hiểu), ý d (Vận dụng) theo đúng mẫu chuẩn của Bộ GD&ĐT trong CV 7991
        const subLabels = codeInfo.subLabels || {
          a: `${codeInfo.label} (a)`,
          b: `${codeInfo.label} (b)`,
          c: `${codeInfo.label} (c)`,
          d: `${codeInfo.label} (d)`,
        };

        if (diff === 'nhan_biet') {
          row.tfQuestions.know.push(subLabels.a, subLabels.b);
          row.tfQuestions.understand.push(subLabels.c);
          row.tfQuestions.apply.push(subLabels.d);
          row.totalKnow += 2;
          row.totalUnderstand += 1;
          row.totalApply += 1;
          totalTFKnow += 2;
          totalTFUnderstand += 1;
          totalTFApply += 1;
        } else if (diff === 'van_dung' || diff === 'van_dung_cao') {
          row.tfQuestions.know.push(subLabels.a);
          row.tfQuestions.understand.push(subLabels.b);
          row.tfQuestions.apply.push(subLabels.c, subLabels.d);
          row.totalKnow += 1;
          row.totalUnderstand += 1;
          row.totalApply += 2;
          totalTFKnow += 1;
          totalTFUnderstand += 1;
          totalTFApply += 2;
        } else {
          // thong_hieu (chuẩn Bộ GD&ĐT: 1 ý biết, 2 ý hiểu, 1 ý vận dụng)
          row.tfQuestions.know.push(subLabels.a);
          row.tfQuestions.understand.push(`${subLabels.b}, ${subLabels.c}`);
          row.tfQuestions.apply.push(subLabels.d);
          row.totalKnow += 1;
          row.totalUnderstand += 2;
          row.totalApply += 1;
          totalTFKnow += 1;
          totalTFUnderstand += 2;
          totalTFApply += 1;
        }
        row.totalPoints += 1.0;
      } else if (q.type === 'short_answer') {
        if (diff === 'nhan_biet') {
          row.saQuestions.know.push(codeInfo.label);
          row.totalKnow++;
          totalSAKnow++;
        } else if (diff === 'thong_hieu') {
          row.saQuestions.understand.push(codeInfo.label);
          row.totalUnderstand++;
          totalSAUnderstand++;
        } else {
          row.saQuestions.apply.push(codeInfo.label);
          row.totalApply++;
          totalSAApply++;
        }
        row.totalPoints += 0.5;
      }
    });

    rows.push(row);
  });

  const totalMCEverything = totalMCKnow + totalMCUnderstand + totalMCApply;
  const totalMCScore = totalMCEverything * 0.25;

  const totalTFItems = totalTFKnow + totalTFUnderstand + totalTFApply;
  const totalTFExamsCount = Math.round(totalTFItems / 4);
  const totalTFScore = totalTFExamsCount * 1.0;

  const totalSAEverything = totalSAKnow + totalSAUnderstand + totalSAApply;
  const totalSAScore = totalSAEverything * 0.5;

  const totalItems = totalMCEverything + totalTFItems + totalSAEverything;
  const knowItems = totalMCKnow + totalTFKnow + totalSAKnow;
  const understandItems = totalMCUnderstand + totalTFUnderstand + totalSAUnderstand;
  const applyItems = totalMCApply + totalTFApply + totalSAApply;

  // Tính điểm theo mức độ tư duy chuẩn
  // Phần I: 0.25đ / câu; Phần II: 0.25đ / ý bình quân; Phần III: 0.5đ / câu
  const knowScore = Number((totalMCKnow * 0.25 + totalTFKnow * 0.25 + totalSAKnow * 0.5).toFixed(2));
  const understandScore = Number((totalMCUnderstand * 0.25 + totalTFUnderstand * 0.25 + totalSAUnderstand * 0.5).toFixed(2));
  const applyScore = Number((totalMCApply * 0.25 + totalTFApply * 0.25 + totalSAApply * 0.5).toFixed(2));
  const totalScore = Number((knowScore + understandScore + applyScore).toFixed(1));

  // Tỉ lệ % điểm (chuẩn 30% - 40% - 30% hoặc 40% - 30% - 30%)
  const knowPercent = Math.round((knowScore / (totalScore || 10)) * 100);
  const understandPercent = Math.round((understandScore / (totalScore || 10)) * 100);
  const applyPercent = Math.max(0, 100 - knowPercent - understandPercent);

  return {
    title: exam.title || `ĐỀ THI TỐT NGHIỆP THPT MÔN ${subjectName.toUpperCase()}`,
    subjectName,
    durationMinutes,
    examCode,
    hasPart3,
    rows,
    totalMC: {
      know: totalMCKnow,
      understand: totalMCUnderstand,
      apply: totalMCApply,
      total: totalMCEverything,
      score: totalMCScore,
    },
    totalTF: {
      know: totalTFKnow,
      understand: totalTFUnderstand,
      apply: totalTFApply,
      total: totalTFItems,
      score: totalTFScore,
    },
    totalSA: {
      know: totalSAKnow,
      understand: totalSAUnderstand,
      apply: totalSAApply,
      total: totalSAEverything,
      score: totalSAScore,
    },
    summary: {
      totalItems,
      knowItems,
      understandItems,
      applyItems,
      knowScore,
      understandScore,
      applyScore,
      totalScore: totalScore || 10.0,
      knowPercent,
      understandPercent,
      applyPercent,
    },
  };
}
